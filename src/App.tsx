import {useRef, useState} from 'react';
import {AlertCircle, RotateCcw} from 'lucide-react';
import {InningsCard} from './components/InningsCard.tsx';
import {RawJsonBlock} from './components/RawJsonBlock.tsx';
import {WarningsPanel} from './components/WarningsPanel.tsx';
import {SAMPLE_COMMENTARY} from './data/sampleCommentary.ts';
import type {ScoreApiResponse} from './types/scorecard.ts';

function getWinningTeamIndex(response: ScoreApiResponse): number | null {
  const {innings} = response.scorecard;
  if (innings.length < 2) return null;
  if (innings[1].runs > innings[0].runs) return 1;
  if (innings[0].runs > innings[1].runs) return 0;
  return null;
}

export default function App() {
  const [commentary, setCommentary] = useState('');
  const [result, setResult] = useState<ScoreApiResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [inputNotice, setInputNotice] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const outputRef = useRef<HTMLDivElement | null>(null);

  const handleScoreIt = async () => {
    setApiError(null);
    const trimmed = commentary.trim();

    if (!trimmed) {
      setInputNotice(
        'Paste your ball-by-ball commentary above first, or tap "Load sample" to see how a match gets scored.',
      );
      return;
    }

    setInputNotice(null);
    setIsLoading(true);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 60_000);

    try {
      const response = await fetch('/api/score', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({commentary: trimmed}),
        signal: controller.signal,
      });

      const payload = (await response.json()) as ScoreApiResponse & {
        error?: string;
      };

      if (!response.ok) {
        setApiError(
          payload.error || 'Could not score that commentary right now. Please try again.',
        );
        return;
      }

      setResult(payload);
      window.setTimeout(() => {
        outputRef.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
      }, 60);
    } catch (err: unknown) {
      if (
        controller.signal.aborted ||
        (err instanceof Error && err.name === 'AbortError')
      ) {
        setApiError('The scorer took too long and timed out. Press Try again.');
      } else {
        setApiError(
          'Network error while scoring commentary. Please check your connection and try again.',
        );
      }
    } finally {
      window.clearTimeout(timeoutId);
      setIsLoading(false);
    }
  };

  const handleLoadSample = () => {
    setCommentary(SAMPLE_COMMENTARY);
    setInputNotice(null);
    setApiError(null);
  };

  const handleClear = () => {
    setCommentary('');
    setResult(null);
    setInputNotice(null);
    setApiError(null);
  };

  const winnerIndex = result ? getWinningTeamIndex(result) : null;

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      {/* Clean 3-zone Top Bar (non-sticky for generous mobile viewport height) */}
      <header className="border-b border-line bg-surface">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg sm:text-xl font-bold tracking-tight text-ink whitespace-nowrap shrink-0"
          >
            Gully Scorecard
          </a>

          <nav
            className="hidden md:flex items-center gap-6 text-sm font-medium text-ink-secondary"
            aria-label="Page sections"
          >
            <a
              href="#commentary"
              className="hover:text-ink transition-colors whitespace-nowrap shrink-0"
            >
              Commentary
            </a>
            <a
              href="#scorecard"
              className="hover:text-ink transition-colors whitespace-nowrap shrink-0"
            >
              Scorecard
            </a>
            {result && (
              <>
                <a
                  href="#warnings"
                  className="hover:text-ink transition-colors whitespace-nowrap shrink-0"
                >
                  Warnings
                </a>
                <a
                  href="#raw-json"
                  className="hover:text-ink transition-colors whitespace-nowrap shrink-0"
                >
                  Raw JSON
                </a>
              </>
            )}
            <a
              href="#rules"
              className="hover:text-ink transition-colors whitespace-nowrap shrink-0"
            >
              Rules
            </a>
          </nav>

          <button
            type="button"
            onClick={handleLoadSample}
            className="min-h-[40px] px-4 py-2 text-xs sm:text-sm font-medium text-pitch bg-canvas border border-line rounded-lg hover:bg-[#EBEEEB] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pitch"
          >
            Load sample
          </button>
        </div>
      </header>

      <main
        id="top"
        className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-7 sm:py-10 space-y-8 sm:space-y-10"
      >
        {/* Intro & Commentary input */}
        <section id="commentary" aria-labelledby="page-heading">
          <div className="max-w-2xl">
            <h1
              id="page-heading"
              className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink leading-tight"
              style={{textWrap: 'balance'}}
            >
              Turn street commentary into a clean match scorecard.
            </h1>
            <p className="mt-2.5 text-sm sm:text-base text-ink-secondary leading-relaxed">
              Paste your ball-by-ball notes below. Contradictory lines are flagged
              under warnings and left out of the totals.
            </p>
          </div>

          <div className="mt-6 bg-surface border border-line rounded-xl p-4 sm:p-5">
            <div className="flex items-baseline justify-between gap-4 mb-2.5">
              <label
                htmlFor="commentary-input"
                className="text-sm font-semibold text-ink"
              >
                Ball-by-ball commentary
              </label>
              <span className="text-xs text-ink-muted tabular-nums">
                {commentary.trim().length > 0
                  ? `${commentary.split('\n').filter((line) => line.trim()).length} lines`
                  : '2 wickets all out Â· 6 legal balls/over'}
              </span>
            </div>

            <textarea
              id="commentary-input"
              value={commentary}
              onChange={(e) => {
                setCommentary(e.target.value);
                if (inputNotice) setInputNotice(null);
              }}
              placeholder={`Innings 1 - Park Boys batting\nOver 1 - Vikram\n0.1 Vikram to Arjun: 4 runs through cover\n0.2 Vikram to Arjun: Wide ball\n0.3 Vikram to Arjun: OUT! Bowled!\n...`}
              rows={10}
              className="w-full min-h-[220px] sm:min-h-[250px] resize-y rounded-lg border border-line bg-canvas px-4 py-3.5 text-sm text-ink placeholder:text-ink-muted/80 font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-pitch focus:border-pitch transition-shadow"
            />

            {inputNotice && (
              <div
                role="status"
                className="mt-3 flex items-start gap-2.5 rounded-lg bg-[#F2F5F2] border border-line px-3.5 py-2.5 text-sm text-ink-secondary"
              >
                <AlertCircle
                  className="w-4 h-4 text-pitch shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{inputNotice}</span>
              </div>
            )}

            {apiError && (
              <div
                role="alert"
                className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] px-3.5 py-2.5 text-sm text-[#991B1B]"
              >
                <div className="flex items-start gap-2.5">
                  <AlertCircle
                    className="w-4 h-4 text-[#991B1B] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{apiError}</span>
                </div>
                <button
                  type="button"
                  onClick={handleScoreIt}
                  disabled={isLoading}
                  className="self-start sm:self-center min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-[#991B1B] bg-white border border-[#FECACA] rounded-md hover:bg-[#FEE2E2] disabled:opacity-60 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#991B1B]"
                >
                  Try again
                </button>
              </div>
            )}

            <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleScoreIt}
                  disabled={isLoading}
                  className="min-h-[46px] px-7 py-2.5 bg-pitch hover:bg-pitch-hover disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-lg active:scale-[0.98] transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-pitch"
                >
                  {isLoading ? 'Scoring...' : 'Score it'}
                </button>

                <button
                  type="button"
                  onClick={handleClear}
                  disabled={isLoading && !commentary}
                  className="min-h-[46px] px-4 py-2.5 inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink border border-line bg-surface hover:bg-canvas rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pitch"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>Clear</span>
                </button>
              </div>

              <p className="text-xs text-ink-muted">
                Include team names, over bowlers, and dismissals for best results.
              </p>
            </div>
          </div>
        </section>

        {/* Loading skeleton */}
        {isLoading && (
          <section
            aria-label="Generating scorecard"
            className="space-y-5 animate-pulse"
          >
            <div className="h-14 rounded-xl bg-surface border border-line" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-stretch">
              <div className="h-64 rounded-xl bg-surface border border-line" />
              <div className="h-64 rounded-xl bg-surface border border-line" />
            </div>
            <div className="h-24 rounded-xl bg-surface border border-line" />
          </section>
        )}

        {/* Result, Scorecards, Warnings & Raw JSON */}
        {!isLoading && result && (
          <div ref={outputRef} id="scorecard" className="space-y-6 scroll-mt-6">
            {/* Result headline */}
            <section
              className="bg-surface border border-line rounded-xl px-5 py-4 sm:px-6 sm:py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
              aria-label="Match result"
            >
              <div>
                <div className="text-xs font-medium text-ink-muted">
                  Match result
                </div>
                <h2 className="mt-0.5 font-display text-xl sm:text-2xl font-bold tracking-tight text-pitch">
                  {result.scorecard.result}
                </h2>
              </div>

              <div className="text-xs text-ink-muted font-mono tabular-nums">
                {result.scorecard.innings.length} innings Â·{' '}
                {result.scorecard.warnings.length} warning
                {result.scorecard.warnings.length === 1 ? '' : 's'}
              </div>
            </section>

            {/* Innings scorecards */}
            {result.scorecard.innings.length > 0 ? (
              <div
                className={`grid grid-cols-1 gap-5 items-stretch ${
                  result.scorecard.innings.length > 1 ? 'md:grid-cols-2' : ''
                }`}
              >
                {result.scorecard.innings.map((innings, idx) => (
                  <InningsCard
                    key={`${innings.team}-${idx}`}
                    innings={innings}
                    breakdown={result.breakdowns[idx]}
                    index={idx}
                    isWinner={winnerIndex === idx}
                  />
                ))}
              </div>
            ) : (
              <div className="bg-surface border border-line rounded-xl p-6 text-sm text-ink-secondary">
                No valid innings could be parsed from that text. Try including a
                team name and ball-by-ball lines, or load the sample match.
              </div>
            )}

            {/* Warnings panel */}
            <WarningsPanel
              warnings={result.scorecard.warnings}
              multipleInnings={result.scorecard.innings.length > 1}
            />

            {/* Copyable raw JSON */}
            <RawJsonBlock data={result.scorecard} />
          </div>
        )}

        {/* Empty state anchor before first score */}
        {!isLoading && !result && (
          <section
            id="scorecard"
            className="bg-surface border border-dashed border-line rounded-xl px-5 py-8 sm:py-10 text-center"
            aria-label="Scorecard preview"
          >
            <h2 className="font-display text-lg font-bold text-ink">
              Ready to keep score
            </h2>
            <p className="mt-1.5 text-sm text-ink-secondary max-w-md mx-auto">
              Your innings cards, extras breakdown, warnings list, and copyable
              JSON will appear here once you press Score it.
            </p>
            <button
              type="button"
              onClick={handleLoadSample}
              className="mt-4 min-h-[42px] px-4 py-2 text-sm font-medium text-pitch hover:text-pitch-hover underline underline-offset-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pitch rounded-md"
            >
              Try with sample commentary
            </button>
          </section>
        )}

        {/* Compact counting rules reference */}
        <section
          id="rules"
          className="pt-4 border-t border-line"
          aria-labelledby="rules-heading"
        >
          <h2
            id="rules-heading"
            className="font-display text-lg font-bold tracking-tight text-ink"
          >
            Scoring rules
          </h2>
          <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-4 text-sm">
            <div>
              <dt className="font-semibold text-ink">Wides</dt>
              <dd className="text-ink-secondary mt-0.5 leading-relaxed">
                Adds 1 extra run and does not count as a legal ball.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-ink">No balls</dt>
              <dd className="text-ink-secondary mt-0.5 leading-relaxed">
                Adds 1 extra run plus runs off the bat. Not a legal ball.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-ink">Byes & leg byes</dt>
              <dd className="text-ink-secondary mt-0.5 leading-relaxed">
                Legal balls that count for the team total, not the batter.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-ink">Overs & wickets</dt>
              <dd className="text-ink-secondary mt-0.5 leading-relaxed">
                Six legal balls make an over. Two wickets end the innings.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-ink">Credited wickets</dt>
              <dd className="text-ink-secondary mt-0.5 leading-relaxed">
                Bowled, caught, lbw, and stumped go to the bowler. Run outs do not.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-ink">Leaders & warnings</dt>
              <dd className="text-ink-secondary mt-0.5 leading-relaxed">
                Top scorer breaks ties by fewer balls; best bowler by fewer runs.
                Invalid balls are skipped and listed in warnings.
              </dd>
            </div>
          </dl>
        </section>
      </main>

      <footer className="border-t border-line bg-surface mt-8">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 text-xs text-ink-muted flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
          <span>Gully Scorecard</span>
          <span>Two-wicket street cricket scoring & rule verification</span>
        </div>
      </footer>
    </div>
  );
}
