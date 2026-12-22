import { Award, BarChart3, PieChart, Trophy } from 'lucide-react';
import { getAttendanceBreakdown, getTopPerformers } from '../utils/labUtils';

const RANK_STYLES = [
  {
    badge: 'bg-amber-300/25 text-amber-100 ring-amber-200/50',
    row: 'border-amber-300/30 bg-amber-400/[0.12]',
    label: '#1',
  },
  {
    badge: 'bg-white/20 text-white ring-white/40',
    row: 'border-white/18 bg-white/[0.07]',
    label: '#2',
  },
  {
    badge: 'bg-orange-400/20 text-orange-100 ring-orange-300/40',
    row: 'border-orange-300/25 bg-orange-400/[0.09]',
    label: '#3',
  },
];

export default function AnalyticsPanel({ students, summary }) {
  const avgObs = Number(summary?.averageObservationMarks ?? 0);
  const avgViva = Number(summary?.averageVivaMarks ?? 0);
  const avgTotal = Number(summary?.averageTotalMarks ?? 0);

  const topPerformers = getTopPerformers(students, 3);
  const attendance = getAttendanceBreakdown(students, summary);

  return (
    <section aria-label="Marks Analytics" className="grid grid-cols-1 gap-3.5 lg:grid-cols-3">
      {/* Card 1: Class Average */}
      <div className="liquid-glass rounded-[22px] p-4 sm:p-5">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-cyan-400/20 ring-1 ring-cyan-300/40">
              <BarChart3 className="h-4 w-4 text-cyan-200" />
            </span>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white/90">
              Class Average
            </h3>
          </div>
          <span className="liquid-pill px-2.5 py-0.5 font-mono text-xs font-bold text-emerald-200 tabular-nums">
            {avgTotal.toFixed(2).replace(/\.00$/, '')}/20
          </span>
        </div>

        <div className="space-y-3.5">
          <ScoreBar
            label="Observation"
            value={avgObs}
            max={10}
            color="from-cyan-400 to-sky-300"
            valueClass="text-cyan-200"
          />
          <ScoreBar
            label="Viva"
            value={avgViva}
            max={10}
            color="from-violet-400 to-fuchsia-300"
            valueClass="text-violet-200"
          />
          <ScoreBar
            label="Total Combined"
            value={avgTotal}
            max={20}
            color="from-emerald-400 to-teal-300"
            valueClass="text-emerald-200"
          />
        </div>
      </div>

      {/* Card 2: Top 3 Performers */}
      <div className="liquid-glass rounded-[22px] p-4 sm:p-5">
        <div className="mb-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-400/20 ring-1 ring-amber-300/40">
              <Trophy className="h-4 w-4 text-amber-200" />
            </span>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white/90">
              Top 3 Performers
            </h3>
          </div>
          <Award className="h-4 w-4 text-white/40" />
        </div>

        {topPerformers.length === 0 ? (
          <div className="liquid-glass-recessed flex h-[116px] items-center justify-center rounded-[16px] px-4 text-center text-xs text-white/55">
            Assign students and record marks to rank top performers.
          </div>
        ) : (
          <div className="space-y-2">
            {topPerformers.map((student, idx) => {
              const rank = RANK_STYLES[idx] || RANK_STYLES[2];
              return (
                <div
                  key={student._id || student.rollNo}
                  className={`flex items-center justify-between gap-2.5 rounded-[14px] border px-3 py-2 transition-all duration-300 ease-spring hover:-translate-y-0.5 ${rank.row}`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className={`inline-flex h-6 w-7 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold ring-1 tabular-nums ${rank.badge}`}
                    >
                      {rank.label}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-white">
                        {student.studentName}
                      </div>
                      <div className="font-mono text-[10px] font-medium text-cyan-200 tabular-nums">
                        {student.rollNo}
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 text-right font-mono tabular-nums">
                    <span className="text-sm font-bold text-white">{student.total}</span>
                    <span className="text-[10px] text-white/50">/20</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Card 3: Attendance % Breakdown */}
      <div className="liquid-glass rounded-[22px] p-4 sm:p-5">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-400/20 ring-1 ring-emerald-300/40">
              <PieChart className="h-4 w-4 text-emerald-200" />
            </span>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white/90">
              Attendance Breakdown
            </h3>
          </div>
          <span className="font-mono text-xs text-white/65 tabular-nums">
            {attendance.total} {attendance.total === 1 ? 'student' : 'students'}
          </span>
        </div>

        {/* Stacked Glass Progress Track */}
        <div className="liquid-glass-recessed flex h-3.5 w-full overflow-hidden rounded-full">
          {attendance.total > 0 ? (
            <>
              <div
                style={{ width: `${attendance.presentPct}%` }}
                className="bg-gradient-to-r from-emerald-400 to-teal-300 transition-all duration-500 ease-spring"
                title={`Present: ${attendance.presentPct}%`}
              />
              <div
                style={{ width: `${attendance.latePct}%` }}
                className="bg-gradient-to-r from-amber-400 to-yellow-300 transition-all duration-500 ease-spring"
                title={`Late: ${attendance.latePct}%`}
              />
              <div
                style={{ width: `${attendance.absentPct}%` }}
                className="bg-gradient-to-r from-rose-500 to-pink-400 transition-all duration-500 ease-spring"
                title={`Absent: ${attendance.absentPct}%`}
              />
            </>
          ) : (
            <div className="h-full w-full bg-transparent" />
          )}
        </div>

        <div className="mt-4 space-y-2.5">
          <BreakdownRow
            label="Present"
            dot="bg-emerald-300 shadow-[0_0_8px_rgba(52,211,153,0.8)]"
            count={attendance.present}
            pct={attendance.presentPct}
            textColor="text-emerald-200"
          />
          <BreakdownRow
            label="Late"
            dot="bg-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.8)]"
            count={attendance.late}
            pct={attendance.latePct}
            textColor="text-amber-200"
          />
          <BreakdownRow
            label="Absent"
            dot="bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.8)]"
            count={attendance.absent}
            pct={attendance.absentPct}
            textColor="text-rose-200"
          />
        </div>
      </div>
    </section>
  );
}

function ScoreBar({ label, value, max, color, valueClass }) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));
  const formatted = Number.isInteger(value) ? String(value) : value.toFixed(1);

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className="font-medium text-white/75">{label}</span>
        <span className={`font-mono font-bold tabular-nums ${valueClass}`}>
          {formatted}
          <span className="font-normal text-white/45">/{max}</span>
        </span>
      </div>
      <div className="liquid-glass-recessed h-2 w-full overflow-hidden rounded-full">
        <div
          style={{ width: `${pct}%` }}
          className={`h-full rounded-full bg-gradient-to-r transition-all duration-500 ease-spring ${color}`}
        />
      </div>
    </div>
  );
}

function BreakdownRow({ label, dot, count, pct, textColor }) {
  return (
    <div className="flex items-center justify-between text-xs">
      <div className="flex items-center gap-2">
        <span className={`h-2.5 w-2.5 rounded-full ${dot}`} />
        <span className="font-medium text-white/80">{label}</span>
      </div>
      <div className="flex items-center gap-2.5 font-mono tabular-nums">
        <span className="text-white/60">{count}</span>
        <span className={`w-12 text-right font-bold ${textColor}`}>{pct.toFixed(1)}%</span>
      </div>
    </div>
  );
}
