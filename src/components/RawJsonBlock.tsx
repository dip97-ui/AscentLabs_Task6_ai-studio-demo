import {useState} from 'react';
import {Check, Copy} from 'lucide-react';
import type {ScorecardOutput} from '../types/scorecard.ts';

interface RawJsonBlockProps {
  data: ScorecardOutput;
}

export function RawJsonBlock({data}: RawJsonBlockProps) {
  const [copied, setCopied] = useState(false);
  const formattedJson = JSON.stringify(data, null, 2);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formattedJson);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for restricted clipboard contexts inside embedded iframes
      const textarea = document.createElement('textarea');
      textarea.value = formattedJson;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <section
      id="raw-json"
      className="bg-surface border border-line rounded-xl overflow-hidden"
      aria-label="Raw JSON output"
    >
      <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-line-subtle">
        <div>
          <h2 className="font-display text-base font-bold tracking-tight text-ink">
            Raw JSON
          </h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Structured scorecard data with warnings separated
          </p>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="min-h-[40px] px-3.5 py-2 inline-flex items-center gap-2 text-xs font-medium text-ink bg-canvas border border-line rounded-lg hover:bg-[#EBEEEB] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pitch"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-pitch" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Copy JSON</span>
            </>
          )}
        </button>
      </div>

      <div className="bg-[#F2F4F1] p-4 sm:p-5 overflow-x-auto">
        <pre className="m-0 font-mono text-xs leading-relaxed text-[#1F2A23] tabular-nums">
          <code>{formattedJson}</code>
        </pre>
      </div>
    </section>
  );
}
