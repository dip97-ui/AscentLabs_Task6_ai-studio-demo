import type {
  BatterLine,
  BestBowler,
  BowlerLine,
  DeliveryEvent,
  DismissalType,
  ExtraType,
  GeminiExtractionResponse,
  InningsBreakdown,
  InningsScorecard,
  ScoreApiResponse,
  TopScorer,
  WarningItem,
} from '../src/types/scorecard.ts';

function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

function cleanDisplayName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

function formatOvers(legalBalls: number): string {
  const completed = Math.floor(legalBalls / 6);
  const remainder = legalBalls % 6;
  return `${completed}.${remainder}`;
}

function formatDismissal(type: DismissalType): string {
  if (type === 'run_out') return 'run out';
  if (type === 'lbw') return 'lbw';
  return type;
}

function formatExtraLabel(type: ExtraType): string {
  if (type === 'no_ball') return 'no ball';
  if (type === 'leg_bye') return 'leg bye';
  return type;
}

function computeTopScorer(batters: Map<string, BatterLine>): TopScorer | null {
  const list = Array.from(batters.values());
  if (list.length === 0) return null;

  list.sort((a, b) => {
    if (b.runs !== a.runs) return b.runs - a.runs;
    if (a.balls !== b.balls) return a.balls - b.balls;
    return a.name.localeCompare(b.name);
  });

  const best = list[0];
  return {
    name: best.name,
    runs: best.runs,
    balls: best.balls,
  };
}

function computeBestBowler(
  bowlers: Map<string, {name: string; wickets: number; runs_conceded: number; legal_balls: number}>,
): BestBowler | null {
  const list = Array.from(bowlers.values());
  if (list.length === 0) return null;

  list.sort((a, b) => {
    if (b.wickets !== a.wickets) return b.wickets - a.wickets;
    if (a.runs_conceded !== b.runs_conceded) return a.runs_conceded - b.runs_conceded;
    return a.name.localeCompare(b.name);
  });

  const best = list[0];
  return {
    name: best.name,
    wickets: best.wickets,
    runs_conceded: best.runs_conceded,
  };
}

function validateDelivery(
  delivery: DeliveryEvent,
  inningsWickets: number,
  dismissedBatters: Set<string>,
): string | null {
  const ballContradiction = (delivery.contradiction_reason || '').trim();
  const bowlerName = cleanDisplayName(delivery.bowler || '');
  const batterName = cleanDisplayName(delivery.batter || '');
  const outBatterName = cleanDisplayName(delivery.out_batter || '');
  const runsOffBat = Number.isFinite(delivery.runs_off_bat)
    ? Math.max(0, Math.round(delivery.runs_off_bat))
    : 0;
  const extraType: ExtraType =
    delivery.extra_type === 'wide' ||
    delivery.extra_type === 'no_ball' ||
    delivery.extra_type === 'bye' ||
    delivery.extra_type === 'leg_bye'
      ? delivery.extra_type
      : 'none';
  const dismissalType: DismissalType =
    delivery.dismissal_type === 'bowled' ||
    delivery.dismissal_type === 'caught' ||
    delivery.dismissal_type === 'lbw' ||
    delivery.dismissal_type === 'stumped' ||
    delivery.dismissal_type === 'run_out'
      ? delivery.dismissal_type
      : 'none';

  // Priority checks for hard rule contradictions
  if (inningsWickets >= 2) {
    return 'Innings already ended after 2 wickets';
  }

  if (!bowlerName) {
    return 'No bowler named for this over';
  }

  if (batterName && dismissedBatters.has(normalizeName(batterName))) {
    return `${batterName} is already out`;
  }

  if (delivery.is_wicket && outBatterName && dismissedBatters.has(normalizeName(outBatterName))) {
    return `${outBatterName} is already out`;
  }

  if (extraType === 'wide' && runsOffBat > 0) {
    return 'Runs off the bat cannot be scored on a wide';
  }

  if (
    delivery.is_wicket &&
    (extraType === 'wide' || extraType === 'no_ball') &&
    dismissalType !== 'run_out' &&
    dismissalType !== 'none'
  ) {
    return `Cannot be ${formatDismissal(dismissalType)} off a ${formatExtraLabel(extraType)}`;
  }

  if (delivery.is_wicket && dismissalType === 'none') {
    return 'Wicket recorded without a valid dismissal type';
  }

  if (ballContradiction) {
    return ballContradiction;
  }

  return null;
}

function computeResultLine(inningsList: InningsScorecard[]): string {
  if (inningsList.length === 0) {
    return 'No valid innings found in the commentary';
  }

  if (inningsList.length === 1) {
    const first = inningsList[0];
    return `First innings complete: ${first.team} ${first.runs}/${first.wickets} (${first.overs} ov)`;
  }

  const first = inningsList[0];
  const second = inningsList[1];

  if (second.runs > first.runs) {
    const wicketsInHand = Math.max(0, 2 - second.wickets);
    return `${second.team} won by ${wicketsInHand} wicket${wicketsInHand === 1 ? '' : 's'}`;
  }

  if (first.runs > second.runs) {
    const margin = first.runs - second.runs;
    return `${first.team} won by ${margin} run${margin === 1 ? '' : 's'}`;
  }

  return `Match tied (${first.runs} all)`;
}

export function buildVerifiedScorecard(
  extraction: GeminiExtractionResponse,
): ScoreApiResponse {
  const inningsScorecards: InningsScorecard[] = [];
  const breakdowns: InningsBreakdown[] = [];
  const warnings: WarningItem[] = [];
  const seenWarnings = new Set<string>();

  const pushWarning = (item: WarningItem) => {
    const ballKey = (item.ball || 'Unknown').trim();
    const key = `${item.innings}::${ballKey.toLowerCase()}`;
    if (seenWarnings.has(key)) return;
    seenWarnings.add(key);
    warnings.push({
      ball: ballKey,
      innings: item.innings,
      reason: item.reason.trim(),
    });
  };

  const rawInnings = Array.isArray(extraction.innings) ? extraction.innings : [];

  rawInnings.forEach((inn, idx) => {
    const inningsNumber = idx + 1;
    const teamName = cleanDisplayName(inn.team || `Team ${inningsNumber}`);
    const deliveries = Array.isArray(inn.deliveries) ? inn.deliveries : [];

    let runs = 0;
    let wickets = 0;
    let legalBalls = 0;
    let wides = 0;
    let noBalls = 0;
    let byes = 0;
    let legByes = 0;
    let validBallsCount = 0;
    let skippedBallsCount = 0;

    const dismissedBatters = new Set<string>();
    const batters = new Map<string, BatterLine>();
    const bowlers = new Map<
      string,
      {name: string; wickets: number; runs_conceded: number; legal_balls: number}
    >();

    const getBatter = (rawName: string): BatterLine | null => {
      const display = cleanDisplayName(rawName);
      if (!display) return null;
      const key = normalizeName(display);
      let entry = batters.get(key);
      if (!entry) {
        entry = {
          name: display,
          runs: 0,
          balls: 0,
          out: false,
          dismissal: 'not out',
        };
        batters.set(key, entry);
      }
      return entry;
    };

    const getBowler = (rawName: string) => {
      const display = cleanDisplayName(rawName);
      const key = normalizeName(display);
      let entry = bowlers.get(key);
      if (!entry) {
        entry = {
          name: display,
          wickets: 0,
          runs_conceded: 0,
          legal_balls: 0,
        };
        bowlers.set(key, entry);
      }
      return entry;
    };

    deliveries.forEach((delivery, dIdx) => {
      const ballLabel = (delivery.ball || `Ball ${dIdx + 1}`).trim();
      const violation = validateDelivery(delivery, wickets, dismissedBatters);

      if (violation) {
        skippedBallsCount += 1;
        pushWarning({
          ball: ballLabel,
          innings: inningsNumber,
          reason: violation,
        });
        return;
      }

      validBallsCount += 1;
      const runsOffBat = Number.isFinite(delivery.runs_off_bat)
        ? Math.max(0, Math.round(delivery.runs_off_bat))
        : 0;
      const rawExtraRuns = Number.isFinite(delivery.extra_runs)
        ? Math.max(0, Math.round(delivery.extra_runs))
        : 0;
      const extraType: ExtraType =
        delivery.extra_type === 'wide' ||
        delivery.extra_type === 'no_ball' ||
        delivery.extra_type === 'bye' ||
        delivery.extra_type === 'leg_bye'
          ? delivery.extra_type
          : 'none';
      const dismissalType: DismissalType =
        delivery.dismissal_type === 'bowled' ||
        delivery.dismissal_type === 'caught' ||
        delivery.dismissal_type === 'lbw' ||
        delivery.dismissal_type === 'stumped' ||
        delivery.dismissal_type === 'run_out'
          ? delivery.dismissal_type
          : 'none';

      const bowler = getBowler(delivery.bowler);
      const batter = getBatter(delivery.batter);

      if (extraType === 'wide') {
        const wideRuns = rawExtraRuns > 0 ? rawExtraRuns : 1;
        runs += wideRuns;
        wides += wideRuns;
        bowler.runs_conceded += wideRuns;
      } else if (extraType === 'no_ball') {
        const nbExtra = rawExtraRuns > 0 ? rawExtraRuns : 1;
        runs += nbExtra + runsOffBat;
        noBalls += nbExtra;
        bowler.runs_conceded += nbExtra + runsOffBat;
        if (batter && runsOffBat > 0) {
          batter.runs += runsOffBat;
        }
      } else if (extraType === 'bye') {
        const byeRuns = rawExtraRuns > 0 ? rawExtraRuns : runsOffBat;
        runs += byeRuns;
        byes += byeRuns;
        legalBalls += 1;
        bowler.legal_balls += 1;
        if (batter) {
          batter.balls += 1;
        }
      } else if (extraType === 'leg_bye') {
        const lbRuns = rawExtraRuns > 0 ? rawExtraRuns : runsOffBat;
        runs += lbRuns;
        legByes += lbRuns;
        legalBalls += 1;
        bowler.legal_balls += 1;
        if (batter) {
          batter.balls += 1;
        }
      } else {
        runs += runsOffBat;
        legalBalls += 1;
        bowler.legal_balls += 1;
        bowler.runs_conceded += runsOffBat;
        if (batter) {
          batter.runs += runsOffBat;
          batter.balls += 1;
        }
      }

      if (delivery.is_wicket && dismissalType !== 'none') {
        wickets += 1;
        const targetName = cleanDisplayName(delivery.out_batter || delivery.batter || '');
        if (targetName) {
          dismissedBatters.add(normalizeName(targetName));
          const dismissedEntry = getBatter(targetName);
          if (dismissedEntry) {
            dismissedEntry.out = true;
            dismissedEntry.dismissal =
              dismissalType === 'run_out'
                ? 'run out'
                : `${formatDismissal(dismissalType)} b ${bowler.name}`;
          }
        }

        if (
          dismissalType === 'bowled' ||
          dismissalType === 'caught' ||
          dismissalType === 'lbw' ||
          dismissalType === 'stumped'
        ) {
          bowler.wickets += 1;
        }
      }
    });

    const totalExtras = wides + noBalls + byes + legByes;
    const scorecard: InningsScorecard = {
      team: teamName,
      runs,
      wickets,
      overs: formatOvers(legalBalls),
      extras: {
        wides,
        no_balls: noBalls,
        byes,
        leg_byes: legByes,
        total: totalExtras,
      },
      top_scorer: computeTopScorer(batters),
      best_bowler: computeBestBowler(bowlers),
    };

    const bowlerLines: BowlerLine[] = Array.from(bowlers.values()).map((b) => ({
      name: b.name,
      overs: formatOvers(b.legal_balls),
      runs_conceded: b.runs_conceded,
      wickets: b.wickets,
    }));

    inningsScorecards.push(scorecard);
    breakdowns.push({
      team: teamName,
      batters: Array.from(batters.values()),
      bowlers: bowlerLines,
      valid_balls_count: validBallsCount,
      skipped_balls_count: skippedBallsCount,
    });
  });

  // Preserve any additional warnings flagged directly by Gemini (deduped)
  if (Array.isArray(extraction.warnings)) {
    for (const w of extraction.warnings) {
      if (!w || !w.reason || !w.reason.trim()) continue;
      pushWarning({
        ball: (w.ball || 'Note').trim(),
        innings: Number.isInteger(w.innings) && w.innings > 0 ? w.innings : 1,
        reason: w.reason.trim(),
      });
    }
  }

  return {
    scorecard: {
      innings: inningsScorecards,
      result: computeResultLine(inningsScorecards),
      warnings,
    },
    breakdowns,
  };
}
