import {AlertTriangle, CheckCircle2} from 'lucide-react';
import type {WarningItem} from '../types/scorecard.ts';

interface WarningsPanelProps {
  warnings: WarningItem[];
  multipleInnings: boolean;
}

export function WarningsPanel({warnings, multipleInnings}: WarningsPanelProps) {
  if (warnings.length === 0) {
    return (
      <section
        id="warnings"
        className="bg-surface border border-line rounded-xl px-5 py-4 flex items-center gap-3"
        aria-label="Rule warnings"
      >
        <CheckCircle2
          className="w-5 h-5 text-pitch shrink-0"
          aria-hidden="true"
        />
        <div className="text-sm text-ink-secondary">
          <span className="font-semibold text-ink">Warnings: None.</span> Every
          ball followed the gully cricket rules and was counted in the scorecard.
        </div>
      </section>
    );
  }

  return (
    <section
      id="warnings"
      className="bg-[#FFFBEB] border border-[#F2D58C] rounded-xl p-5 sm:p-6"
      aria-label="Rule warnings"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <AlertTriangle
            className="w-5 h-5 text-[#B45309] shrink-0"
            aria-hidden="true"
          />
          <h2 className="font-display text-lg font-bold tracking-tight text-[#78350F]">
            Warnings
          </h2>
          <span className="text-xs font-medium text-[#92400E] tabular-nums">
            Â· {warnings.length} ball{warnings.length === 1 ? '' : 's'} not counted
          </span>
        </div>
        <p className="text-xs text-[#92400E]">
          Runs, wickets, and extras from flagged balls are excluded above.
        </p>
      </div>

      <ul className="mt-4 divide-y divide-[#F5E1B0]">
        {warnings.map((warning, idx) => (
          <li
            key={`${warning.innings}-${warning.ball}-${idx}`}
            className="py-3 first:pt-1 last:pb-0 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-4 text-sm"
          >
            <div className="font-mono text-xs font-medium text-[#92400E] tabular-nums shrink-0 sm:w-32">
              {multipleInnings ? `Inn ${warning.innings} Â· ` : ''}Ball{' '}
              {warning.ball}
            </div>
            <div className="text-[#451A03] leading-snug">{warning.reason}</div>
          </li>
        ))}
      </ul>
    </section>
  );
}
