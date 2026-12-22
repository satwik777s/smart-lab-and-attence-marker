import { AlertTriangle, ClipboardCheck, Mic, Monitor, Plus } from 'lucide-react';
import { formatPcLabel } from '../api/labApi';
import { getStudentAlertFlags } from '../utils/labUtils';

const CARD_THEMES = {
  Present: {
    glass: 'liquid-tint-emerald',
    badge: 'bg-emerald-400/22 text-emerald-100 border border-emerald-200/40',
    dot: 'bg-emerald-300 shadow-[0_0_9px_rgba(110,231,183,0.95)]',
    monitor: 'text-emerald-200',
  },
  Absent: {
    glass: 'liquid-tint-rose',
    badge: 'bg-rose-400/22 text-rose-100 border border-rose-200/40',
    dot: 'bg-rose-300 shadow-[0_0_9px_rgba(253,164,175,0.95)]',
    monitor: 'text-rose-200',
  },
  Late: {
    glass: 'liquid-tint-amber',
    badge: 'bg-amber-400/22 text-amber-100 border border-amber-200/40',
    dot: 'bg-amber-300 shadow-[0_0_9px_rgba(252,211,77,0.95)]',
    monitor: 'text-amber-200',
  },
  Available: {
    glass: 'liquid-tint-crystal',
    badge: 'bg-white/10 text-white/70 border border-white/20',
    dot: 'bg-white/40',
    monitor: 'text-white/45 group-hover:text-cyan-200',
  },
};

export default function PcCard({ pcNumber, record, dimmed, onClick }) {
  const status = record ? record.status : 'Available';
  const theme = CARD_THEMES[status] || CARD_THEMES.Available;
  const pcLabel = formatPcLabel(pcNumber);
  const obs = record ? Number(record.observationMarks) || 0 : 0;
  const viva = record ? Number(record.vivaMarks) || 0 : 0;
  const total = obs + viva;
  const alerts = getStudentAlertFlags(record);

  return (
    <button
      type="button"
      onClick={() => onClick(pcNumber, record)}
      className={`group relative flex min-h-[168px] w-full flex-col justify-between overflow-hidden rounded-[18px] p-3.5 text-left transition-all duration-300 ease-spring hover:-translate-y-1 active:scale-[0.98] focus:outline-none focus:ring-2 focus:ring-cyan-300/70 ${
        theme.glass
      } ${dimmed ? 'opacity-25 grayscale-[35%]' : 'opacity-100'}`}
    >
      {/* Header: PC Number + Capsule Status Pill */}
      <div className="flex w-full items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Monitor className={`h-3.5 w-3.5 transition-colors duration-200 ${theme.monitor}`} />
          <span className="font-mono text-xs font-bold tracking-wide text-white tabular-nums">
            {pcLabel}
          </span>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-semibold backdrop-blur-md ${theme.badge}`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${theme.dot}`} />
          {record ? record.status : 'Free'}
        </span>
      </div>

      {/* Body: Student Details or Empty Station CTA */}
      {record ? (
        <div className="my-2 flex-1">
          <div className="flex items-center justify-between gap-1.5">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-white/80 tabular-nums">
              {record.rollNo}
            </span>
            {alerts.isFlagged && (
              <span
                title={
                  alerts.isAbsent && alerts.hasLowMarks
                    ? 'Absent & Low Marks (< 5)'
                    : alerts.isAbsent
                    ? 'Absent Alert'
                    : 'Low Marks Alert (< 5)'
                }
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide ${
                  alerts.isAbsent
                    ? 'border-rose-200/45 bg-rose-500/30 text-white'
                    : 'border-amber-200/45 bg-amber-500/30 text-white'
                }`}
              >
                <AlertTriangle className="h-2.5 w-2.5" />
                {alerts.isAbsent ? 'Alert' : 'Low'}
              </span>
            )}
          </div>
          <div
            className="mt-1 line-clamp-2 text-sm font-semibold leading-snug text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]"
            title={record.studentName}
          >
            {record.studentName}
          </div>
        </div>
      ) : (
        <div className="my-3 flex flex-1 flex-col items-center justify-center rounded-[14px] border border-dashed border-white/20 bg-white/[0.03] py-3 text-white/50 transition-all duration-300 ease-spring group-hover:border-cyan-300/45 group-hover:bg-cyan-400/[0.06] group-hover:text-cyan-100">
          <Plus className="h-4 w-4" />
          <span className="mt-1 text-[11px] font-medium">Assign Student</span>
        </div>
      )}

      {/* Footer: Quick Marks Capsules */}
      {record ? (
        <div className="flex w-full items-center justify-between gap-1.5 border-t border-white/15 pt-2.5">
          <div className="flex items-center gap-1.5">
            <span
              title={`Observation Marks: ${obs}/10${alerts.hasLowObs ? ' (Low < 5)' : ''}`}
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold backdrop-blur-md tabular-nums ${
                alerts.hasLowObs
                  ? 'border-amber-200/50 bg-amber-500/25 text-amber-100'
                  : 'border-white/20 bg-black/25 text-white/95'
              }`}
            >
              <ClipboardCheck
                className={`h-2.5 w-2.5 ${alerts.hasLowObs ? 'text-amber-200' : 'text-cyan-200'}`}
              />
              Obs {obs}
            </span>
            <span
              title={`Viva Marks: ${viva}/10${alerts.hasLowViva ? ' (Low < 5)' : ''}`}
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold backdrop-blur-md tabular-nums ${
                alerts.hasLowViva
                  ? 'border-amber-200/50 bg-amber-500/25 text-amber-100'
                  : 'border-white/20 bg-black/25 text-white/95'
              }`}
            >
              <Mic
                className={`h-2.5 w-2.5 ${alerts.hasLowViva ? 'text-amber-200' : 'text-violet-200'}`}
              />
              Viva {viva}
            </span>
          </div>
          <span
            title={`Total: ${total}/20`}
            className="font-mono text-[11px] font-bold text-white/95 tabular-nums"
          >
            {total}/20
          </span>
        </div>
      ) : (
        <div className="flex items-center justify-between text-[10px] font-medium text-white/45">
          <span>Crystal ready</span>
          <span className="font-mono tabular-nums">Obs - · Viva -</span>
        </div>
      )}
    </button>
  );
}
