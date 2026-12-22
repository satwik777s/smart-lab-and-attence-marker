import { AlertTriangle, ShieldAlert, TrendingDown, XCircle } from 'lucide-react';
import { LOW_MARK_THRESHOLD } from '../utils/labUtils';

export default function AlertStrip({
  alertSummary,
  showFlaggedOnly,
  onToggleFlaggedOnly,
}) {
  const { flaggedCount, absentCount, lowMarksCount } = alertSummary;

  if (flaggedCount === 0) {
    return null;
  }

  return (
    <section className="liquid-tint-amber flex flex-col gap-2.5 rounded-[22px] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex items-center gap-2.5 text-xs font-semibold text-amber-100">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-400/20 ring-1 ring-amber-300/40">
            <ShieldAlert className="h-4 w-4 text-amber-200" />
          </span>
          <span>
            Live Health Alerts:{' '}
            <span className="font-mono text-sm font-bold text-white tabular-nums">
              {flaggedCount}
            </span>{' '}
            flagged {flaggedCount === 1 ? 'student' : 'students'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
          {absentCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-rose-300/35 bg-rose-500/20 px-2.5 py-0.5 text-rose-100 tabular-nums">
              <XCircle className="h-3 w-3 text-rose-200" />
              {absentCount} Absent
            </span>
          )}
          {lowMarksCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/35 bg-amber-500/20 px-2.5 py-0.5 text-amber-100 tabular-nums">
              <TrendingDown className="h-3 w-3 text-amber-200" />
              {lowMarksCount} Low Marks (&lt;{LOW_MARK_THRESHOLD})
            </span>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={onToggleFlaggedOnly}
        className={`liquid-btn inline-flex shrink-0 items-center justify-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold ${
          showFlaggedOnly
            ? 'border-amber-200/60 bg-amber-400/30 text-white'
            : 'border-amber-300/35 bg-white/10 text-amber-100'
        }`}
      >
        <AlertTriangle className="h-3.5 w-3.5" />
        {showFlaggedOnly ? 'Showing Flagged Only' : 'Highlight Flagged'}
      </button>
    </section>
  );
}
