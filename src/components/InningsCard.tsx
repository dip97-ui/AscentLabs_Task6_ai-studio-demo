import {useState} from 'react';
import {ChevronDown, ChevronUp} from 'lucide-react';
import type {InningsBreakdown, InningsScorecard} from '../types/scorecard.ts';

interface InningsCardProps {
  innings: InningsScorecard;
  breakdown?: InningsBreakdown;
  index: number;
  isWinner: boolean;
}

export function InningsCard({
  innings,
  breakdown,
  index,
  isWinner,
}: InningsCardProps) {
  const [showDetails, setShowDetails] = useState(false);

  const hasBreakdown =
    breakdown && (breakdown.batters.length > 0 || breakdown.bowlers.length > 0);

  return (
    <article
      className="flex flex-col bg-surface border border-line rounded-xl p-5 sm:p-6"
      aria-label={`Innings ${index + 1} scorecard for ${innings.team}`}
    >
      {/* Team header & total score */}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-ink-muted font-medium">
            <span>Innings {index + 1}</span>
            {isWinner && (
              <>
                <span aria-hidden="true">Â·</span>
                <span className="text-pitch font-semibold">Winner</span>
              </>
            )}
          </div>
          <h3 className="mt-1 font-display text-xl sm:text-2xl font-bold tracking-tight text-ink truncate">
            {innings.team}
          </h3>
        </div>

        <div className="text-right shrink-0">
          <div className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-ink tabular-nums leading-none">
            {innings.runs}/{innings.wickets}
          </div>
          <div className="mt-1.5 font-mono text-xs text-ink-muted tabular-nums">
            {innings.overs} ov
          </div>
        </div>
      </div>

      {/* Extras breakdown */}
      <div className="mt-5 pt-4 border-t border-line-subtle">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs font-medium text-ink-muted">Extras</span>
          <span className="font-mono text-sm font-medium text-ink tabular-nums">
            {innings.extras.total}
          </span>
        </div>
        <div className="mt-2 grid grid-cols-4 gap-2 text-center">
          <div className="py-2 bg-canvas rounded-lg">
            <div className="font-mono text-sm font-medium text-ink tabular-nums">
              {innings.extras.wides}
            </div>
            <div className="text-[11px] text-ink-muted mt-0.5">Wides</div>
          </div>
          <div className="py-2 bg-canvas rounded-lg">
            <div className="font-mono text-sm font-medium text-ink tabular-nums">
              {innings.extras.no_balls}
            </div>
            <div className="text-[11px] text-ink-muted mt-0.5">No balls</div>
          </div>
          <div className="py-2 bg-canvas rounded-lg">
            <div className="font-mono text-sm font-medium text-ink tabular-nums">
              {innings.extras.byes}
            </div>
            <div className="text-[11px] text-ink-muted mt-0.5">Byes</div>
          </div>
          <div className="py-2 bg-canvas rounded-lg">
            <div className="font-mono text-sm font-medium text-ink tabular-nums">
              {innings.extras.leg_byes}
            </div>
            <div className="text-[11px] text-ink-muted mt-0.5">Leg byes</div>
          </div>
        </div>
      </div>

      {/* Top scorer & best bowler */}
      <div className="mt-5 pt-4 border-t border-line-subtle grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <div className="text-xs font-medium text-ink-muted">Top scorer</div>
          {innings.top_scorer ? (
            <div className="mt-1">
              <div className="text-sm font-semibold text-ink truncate">
                {innings.top_scorer.name}
              </div>
              <div className="font-mono text-xs text-ink-secondary tabular-nums mt-0.5">
                {innings.top_scorer.runs} run{innings.top_scorer.runs === 1 ? '' : 's'} ({innings.top_scorer.balls}{' '}
                ball{innings.top_scorer.balls === 1 ? '' : 's'})
              </div>
            </div>
          ) : (
            <div className="mt-1 text-sm text-ink-muted">No batting figures</div>
          )}
        </div>

        <div className="sm:border-l sm:border-line-subtle sm:pl-4">
          <div className="text-xs font-medium text-ink-muted">Best bowler</div>
          {innings.best_bowler ? (
            <div className="mt-1">
              <div className="text-sm font-semibold text-ink truncate">
                {innings.best_bowler.name}
              </div>
              <div className="font-mono text-xs text-ink-secondary tabular-nums mt-0.5">
                {innings.best_bowler.wickets} wkt{innings.best_bowler.wickets === 1 ? '' : 's'} Â·{' '}
                {innings.best_bowler.runs_conceded} conceded
              </div>
            </div>
          ) : (
            <div className="mt-1 text-sm text-ink-muted">No bowling figures</div>
          )}
        </div>
      </div>

      {/* Optional compact player breakdown */}
      {hasBreakdown && (
        <div className="mt-5 pt-3 border-t border-line-subtle">
          <button
            type="button"
            onClick={() => setShowDetails((prev) => !prev)}
            className="w-full min-h-[40px] flex items-center justify-between text-xs font-medium text-ink-secondary hover:text-ink transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pitch rounded-md px-1"
            aria-expanded={showDetails}
          >
            <span>
              {showDetails ? 'Hide player figures' : 'Show player figures'}
              {breakdown.skipped_balls_count > 0 && (
                <span className="text-ink-muted font-normal">
                  {' '}
                  Â· {breakdown.skipped_balls_count} skipped
                </span>
              )}
            </span>
            {showDetails ? (
              <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
          </button>

          {showDetails && (
            <div className="mt-3 space-y-4">
              {breakdown.batters.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-line text-ink-muted">
                        <th className="py-1.5 pr-2 font-medium">Batter</th>
                        <th className="py-1.5 px-2 font-medium text-right">R</th>
                        <th className="py-1.5 pl-2 font-medium text-right">B</th>
                      </tr>
                    </thead>
                    <tbody>
                      {breakdown.batters.map((batter) => (
                        <tr
                          key={batter.name}
                          className="border-b border-line-subtle last:border-b-0"
                        >
                          <td className="py-2 pr-2">
                            <span className="font-medium text-ink">
                              {batter.name}
                            </span>
                            <span className="text-ink-muted ml-2">
                              {batter.dismissal}
                            </span>
                          </td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums text-ink">
                            {batter.runs}
                          </td>
                          <td className="py-2 pl-2 text-right font-mono tabular-nums text-ink-secondary">
                            {batter.balls}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {breakdown.bowlers.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-line text-ink-muted">
                        <th className="py-1.5 pr-2 font-medium">Bowler</th>
                        <th className="py-1.5 px-2 font-medium text-right">O</th>
                        <th className="py-1.5 px-2 font-medium text-right">R</th>
                        <th className="py-1.5 pl-2 font-medium text-right">W</th>
                      </tr>
                    </thead>
                    <tbody>
                      {breakdown.bowlers.map((bowler) => (
                        <tr
                          key={bowler.name}
                          className="border-b border-line-subtle last:border-b-0"
                        >
                          <td className="py-2 pr-2 font-medium text-ink">
                            {bowler.name}
                          </td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums text-ink-secondary">
                            {bowler.overs}
                          </td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums text-ink-secondary">
                            {bowler.runs_conceded}
                          </td>
                          <td className="py-2 pl-2 text-right font-mono tabular-nums text-ink font-medium">
                            {bowler.wickets}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </article>
  );
}
