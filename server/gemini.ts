import {GoogleGenAI} from '@google/genai';
import type {GeminiExtractionResponse} from '../src/types/scorecard.ts';

const GEMINI_MODEL = 'gemini-3.8-flash';

const SCORECARD_EXTRACTION_SCHEMA = {
  type: 'object',
  properties: {
    innings: {
      type: 'array',
      description: 'Ordered list of innings found in the commentary (usually 1 or 2).',
      items: {
        type: 'object',
        properties: {
          team: {
            type: 'string',
            description: 'Batting team name (use Team 1 / Team 2 if unnamed).',
          },
          deliveries: {
            type: 'array',
            description: 'Every ball-by-ball line in exact chronological order.',
            items: {
              type: 'object',
              properties: {
                ball: {
                  type: 'string',
                  description:
                    'Exact ball number label from the commentary (e.g. "0.1", "1.3", "Ball 5").',
                },
                over_number: {
                  type: 'integer',
                  description:
                    '1-based over number for this ball (0.1 to 0.6 = 1, 1.1 to 1.6 = 2).',
                },
                batter: {
                  type: 'string',
                  description: 'Batter facing the ball (empty string if not mentioned).',
                },
                bowler: {
                  type: 'string',
                  description:
                    'Bowler bowling this over. Leave as empty string "" if no bowler was named for this over. NEVER copy a bowler from a previous over number.',
                },
                runs_off_bat: {
                  type: 'integer',
                  description:
                    'Runs scored strictly off the bat. Must be 0 for byes and leg byes. Keep any stated bat runs on wides so the validator can flag it.',
                },
                extra_type: {
                  type: 'string',
                  enum: ['none', 'wide', 'no_ball', 'bye', 'leg_bye'],
                },
                extra_runs: {
                  type: 'integer',
                  description:
                    'Extra runs: 1 for a wide (unless stated otherwise), 1 for a no ball (plus any runs_off_bat separately), run count for bye/leg_bye, 0 for none.',
                },
                is_wicket: {type: 'boolean'},
                dismissal_type: {
                  type: 'string',
                  enum: ['none', 'bowled', 'caught', 'lbw', 'stumped', 'run_out'],
                },
                out_batter: {
                  type: 'string',
                  description: 'Name of dismissed batter (empty string if no wicket).',
                },
                contradiction_reason: {
                  type: 'string',
                  description:
                    'If this line contradicts gully cricket rules (e.g. batter already out, no bowler named for this over, delivery after 2 wickets, runs off bat on a wide, bowled/caught/lbw/stumped off a wide or no ball, impossible event), write a short plain-English reason. Otherwise empty string "".',
                },
              },
              required: [
                'ball',
                'over_number',
                'batter',
                'bowler',
                'runs_off_bat',
                'extra_type',
                'extra_runs',
                'is_wicket',
                'dismissal_type',
                'out_batter',
                'contradiction_reason',
              ],
            },
          },
        },
        required: ['team', 'deliveries'],
      },
    },
    warnings: {
      type: 'array',
      description:
        'List of rule contradictions found in the commentary (ball number, 1-based innings number, short reason). Leave empty if none.',
      items: {
        type: 'object',
        properties: {
          ball: {type: 'string'},
          innings: {type: 'integer'},
          reason: {type: 'string'},
        },
        required: ['ball', 'innings', 'reason'],
      },
    },
    result: {
      type: 'string',
      description:
        'Match result following gully cricket rules (excluding warned balls): second side wins by wickets in hand (2 - wickets) if it passes first innings total, otherwise first side wins by run difference, equal totals are a tie.',
    },
  },
  required: ['innings', 'warnings', 'result'],
};

const SYSTEM_INSTRUCTION = `You are a strict gully cricket scorer and rule parser.
Your job is to read ball-by-ball commentary and output structured JSON ONLY matching the provided schema.

Strict gully cricket counting rules:
1. Wide: adds 1 extra run (extra_type: "wide", extra_runs: 1, runs_off_bat: 0 unless the commentary explicitly claims bat runs on a wide, which is a contradiction). A wide is NOT a legal ball.
2. No ball: adds 1 extra run (extra_type: "no_ball", extra_runs: 1) PLUS any runs off the bat in runs_off_bat. A no ball is NOT a legal ball.
3. Byes and leg byes: extra_type "bye" or "leg_bye", runs in extra_runs, runs_off_bat MUST be 0. These are legal balls and count for the team, not the batter.
4. Normal ball (dot, 1, 2, 3, 4, 6): extra_type "none", extra_runs 0, runs in runs_off_bat. Legal ball.
5. Six legal balls make an over.
6. Two wickets end the innings. Any commentary ball appearing after 2 valid wickets have already fallen MUST still be extracted in deliveries with contradiction_reason "Innings already ended after 2 wickets" and also listed in warnings.
7. Dismissals: bowled, caught, lbw, and stumped are credited to the bowler; run_out is NOT credited to the bowler.
8. Top scorer is most runs off the bat (fewer balls faced breaks a tie).
9. Best bowler is most wickets credited to bowler (fewer runs conceded breaks a tie).
10. Result: if batting second passes first innings total, batting second wins by (2 - wickets_second) wickets in hand; otherwise batting first wins by run difference; equal totals are a tie.

Strict bowler & contradiction detection rules (CRITICAL):
- Within a single over (same over_number), if a bowler was named in the over header (e.g. "Over 1 - Vikram") or earlier in that same over, apply that bowler to all deliveries in THAT over only.
- NEVER carry a bowler name forward into a NEW over number! If an over header says no bowler / omits the bowler name (e.g. "Over 2:" or "1.1 Rahul hits 4" with no bowler named anywhere for Over 2), leave bowler as "" (empty string) for those deliveries, set contradiction_reason to "No bowler named for this over", and add them to warnings.
- Track batters dismissed within each innings. If a batter who is already out bats again or is dismissed again later in the same innings, keep them in deliveries with contradiction_reason "<Name> is already out" and add a warning with their ball number.
- If a line claims runs off the bat on a wide, keep extra_type "wide" and the claimed runs_off_bat, and set contradiction_reason "Runs off the bat cannot be scored on a wide".
- If a line claims bowled, caught, lbw, or stumped off a wide or no ball, set contradiction_reason explaining the illegal dismissal on an extra.
- Always preserve the exact ball number/label from the commentary (e.g. "0.4", "1.2", "Ball 7"). Do NOT renumber balls after invalid deliveries or extras.
- Exclude warned/contradictory balls when writing the result line.`;

function createClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'Missing GEMINI_API_KEY on the server. Please check Settings > Secrets.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
  });
}

export async function extractScorecardWithGemini(
  commentary: string,
): Promise<GeminiExtractionResponse> {
  const ai = createClient();

  const interaction = await ai.interactions.create({
    model: GEMINI_MODEL,
    system_instruction: SYSTEM_INSTRUCTION,
    input: `Parse and score the following gully cricket commentary strictly according to the rules:\n\n${commentary}`,
    store: false,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: SCORECARD_EXTRACTION_SCHEMA,
    },
  });

  const rawText = interaction.output_text?.trim();
  if (!rawText) {
    throw new Error('The scoring model returned an empty response. Please try again.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('The scoring model returned invalid JSON. Please try again.');
  }

  return parsed as GeminiExtractionResponse;
}
