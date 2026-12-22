import { CalendarDays, Flame } from 'lucide-react';
import { TOTAL_PCS, formatPcLabel } from '../api/labApi';

function getTileStyle(record) {
  if (!record) {
    return 'bg-white/[0.06] border-white/15 text-white/45 hover:border-white/35 hover:text-white';
  }

  if (record.status === 'Absent') {
    return 'bg-rose-500/75 border-rose-200/50 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3)] hover:bg-rose-400';
  }

  if (record.status === 'Late') {
    return 'bg-amber-400/80 border-amber-200/60 text-slate-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)] hover:bg-amber-300';
  }

  const total = (Number(record.observationMarks) || 0) + (Number(record.vivaMarks) || 0);
  if (total >= 15) {
    return 'bg-emerald-400 border-emerald-200/70 text-slate-950 shadow-[inset_0_1px_0_rgba(255,255,255,0.55),0_0_12px_rgba(52,211,153,0.45)] hover:bg-emerald-300';
  }
  if (total >= 10) {
    return 'bg-emerald-500/65 border-emerald-300/50 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.3)] hover:bg-emerald-400';
  }
  return 'bg-emerald-500/32 border-emerald-300/35 text-emerald-100 hover:bg-emerald-500/50';
}

export default function LabProgressHeatmap({
  students,
  totalPcs = TOTAL_PCS,
  recentSessions,
  activeDate,
  onSelectDate,
  onSelectPc,
}) {
  const recordByPc = new Map();
  for (const student of students) {
    if (student.pcNumber >= 1 && student.pcNumber <= totalPcs) {
      recordByPc.set(student.pcNumber, student);
    }
  }

  const occupiedCount = recordByPc.size;
  const utilizationPct = totalPcs > 0 ? Math.round((occupiedCount / totalPcs) * 100) : 0;

  return (
    <section className="liquid-glass rounded-[22px] p-4 sm:p-5">
      {/* Header Row */}
      <div className="mb-3.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-400/20 ring-1 ring-emerald-300/40">
            <Flame className="h-3.5 w-3.5 text-emerald-200" />
          </span>
          <h3 className="text-xs font-bold uppercase tracking-wider text-white/90">
            Lab Progress &amp; PC Utilization Heatmap
          </h3>
          <span className="liquid-pill px-2.5 py-0.5 font-mono text-[10px] font-bold text-cyan-200 tabular-nums">
            {occupiedCount}/{totalPcs} Active ({utilizationPct}%)
          </span>
        </div>

        {/* Heat Scale Legend */}
        <div className="flex flex-wrap items-center gap-2.5 text-[10px] font-medium text-white/65">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-[4px] bg-white/10 ring-1 ring-white/20" />
            Free
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-[4px] bg-rose-500/80" />
            Absent
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-[4px] bg-amber-400/85" />
            Late
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-[4px] bg-emerald-500/35 ring-1 ring-emerald-300/40" />
            0–9
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-[4px] bg-emerald-500/70" />
            10–14
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-[4px] bg-emerald-400" />
            15–20
          </span>
        </div>
      </div>

      {/* Dynamic PC Compact Heatmap Strip */}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(34px,1fr))] gap-1.5">
        {Array.from({ length: totalPcs }, (_, idx) => {
          const pcNumber = idx + 1;
          const record = recordByPc.get(pcNumber) || null;
          const total = record
            ? (Number(record.observationMarks) || 0) + (Number(record.vivaMarks) || 0)
            : 0;
          const tooltip = record
            ? `${formatPcLabel(pcNumber)} • ${record.rollNo} (${record.studentName}) • ${record.status} • ${total}/20`
            : `${formatPcLabel(pcNumber)} • Available`;

          return (
            <button
              key={pcNumber}
              type="button"
              onClick={() => onSelectPc(pcNumber, record)}
              title={tooltip}
              aria-label={tooltip}
              className={`flex h-7 items-center justify-center rounded-[8px] border font-mono text-[10px] font-bold tabular-nums transition-all duration-200 ease-spring hover:-translate-y-0.5 hover:scale-110 focus:outline-none focus:ring-2 focus:ring-cyan-300/70 ${getTileStyle(
                record
              )}`}
            >
              {String(pcNumber).padStart(2, '0')}
            </button>
          );
        })}
      </div>

      {/* Recent Lab Sessions Date Strip */}
      {recentSessions.length > 0 && (
        <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-white/65">
            <CalendarDays className="h-3.5 w-3.5 text-cyan-300" />
            Recent Sessions:
          </span>
          {recentSessions.slice(0, 8).map((session) => {
            const key = session.dateKey || String(session.date).slice(0, 10);
            const active = key === activeDate;
            return (
              <button
                key={session._id || key}
                type="button"
                onClick={() => onSelectDate(key)}
                title={session.topic ? `Topic: ${session.topic}` : `Switch to ${key}`}
                className={`rounded-full border px-3 py-1 font-mono text-[11px] font-semibold tabular-nums transition-all duration-200 ease-spring hover:-translate-y-0.5 ${
                  active
                    ? 'border-cyan-300/55 bg-cyan-400/22 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35)]'
                    : 'border-white/15 bg-white/[0.06] text-white/70 hover:border-white/30 hover:text-white'
                }`}
              >
                {key}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
