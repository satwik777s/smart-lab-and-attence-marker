import { Award, ClipboardCheck, Mic, Percent, Search, Users, X } from 'lucide-react';

const FILTER_KEYS = [
  { key: 'All', label: (totalPcs) => `All (${totalPcs})` },
  { key: 'Present', label: () => 'Present' },
  { key: 'Absent', label: () => 'Absent' },
  { key: 'Late', label: () => 'Late' },
  { key: 'Available', label: () => 'Available' },
];

export default function StatsStrip({
  summary,
  totalPcs = 30,
  statusFilter,
  onStatusFilterChange,
  searchQuery,
  onSearchChange,
  studentsCount,
}) {
  const avgObs = summary?.averageObservationMarks ?? 0;
  const avgViva = summary?.averageVivaMarks ?? 0;
  const avgTotal = summary?.averageTotalMarks ?? 0;
  const attendanceRate = summary?.attendanceRate ?? 0;
  const activeFilterIndex = Math.max(
    0,
    FILTER_KEYS.findIndex((o) => o.key === statusFilter)
  );

  return (
    <section className="liquid-glass flex flex-col gap-3 rounded-[22px] p-3.5 sm:p-4 xl:flex-row xl:items-center xl:justify-between">
      {/* KPI Metrics */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-1 text-xs">
        <MetricItem icon={Users} label="Roster" value={`${studentsCount}`} />
        <MetricItem icon={Percent} label="Attendance" value={`${attendanceRate}%`} />
        <MetricItem icon={ClipboardCheck} label="Avg Obs" value={`${avgObs}/10`} accent="cyan" />
        <MetricItem icon={Mic} label="Avg Viva" value={`${avgViva}/10`} accent="violet" />
        <MetricItem icon={Award} label="Avg Total" value={`${avgTotal}/20`} accent="emerald" />
      </div>

      {/* Sliding Capsule Filter Segmented Control + Capsule Search */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="overflow-x-auto pb-0.5 sm:pb-0">
          <div
            className="liquid-segment-track min-w-max grid-cols-5"
            role="group"
            aria-label="Filter PC Stations"
          >
            <span
              className="liquid-segment-thumb"
              style={{
                width: 'calc(20% - 1.6px)',
                transform: `translateX(${activeFilterIndex * 100}%)`,
              }}
            />
            {FILTER_KEYS.map((option) => {
              const active = statusFilter === option.key;
              return (
                <button
                  key={option.key}
                  type="button"
                  onClick={() => onStatusFilterChange(option.key)}
                  className={`relative z-10 whitespace-nowrap rounded-full px-3 py-1.5 text-[11px] font-semibold transition-colors duration-200 ${
                    active ? 'text-white' : 'text-white/60 hover:text-white/90'
                  }`}
                >
                  {option.label(totalPcs)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="relative sm:w-56">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-white/50" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search PC, Roll, Name..."
            className="liquid-input w-full rounded-full py-2 pl-9 pr-8 text-xs font-medium"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-white/55 transition hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

function MetricItem({ icon: Icon, label, value, accent = 'white' }) {
  const accentMap = {
    white: 'text-white',
    cyan: 'text-cyan-200',
    violet: 'text-violet-200',
    emerald: 'text-emerald-200',
  };

  return (
    <div className="flex items-center gap-1.5">
      <Icon className="h-3.5 w-3.5 text-white/55" />
      <span className="font-medium text-white/65">{label}</span>
      <span className={`font-mono font-bold tabular-nums ${accentMap[accent]}`}>{value}</span>
    </div>
  );
}
