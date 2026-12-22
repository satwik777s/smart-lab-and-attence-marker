import { useEffect, useState } from 'react';
import {
  Calendar,
  CheckCheck,
  CheckCircle2,
  Clock,
  CopyPlus,
  Cpu,
  FlaskConical,
  LogOut,
  Monitor,
  QrCode,
  RefreshCw,
  Shuffle,
  XCircle,
} from 'lucide-react';
import { BATCH_OPTIONS, MAX_PCS, MIN_PCS } from '../api/labApi';

export default function HeaderBar({
  facultyName,
  onLogout,
  labName,
  onLabNameChange,
  batch,
  onBatchChange,
  totalPcs,
  onApplyTotalPcs,
  date,
  onDateChange,
  summary,
  isOnline,
  isRefreshing,
  isShuffling,
  isMarkingAll,
  isCopyingPrevious,
  canShuffle,
  onOpenQrCheckin,
  onMarkAllPresent,
  onCopyPreviousLab,
  onShuffleSeats,
  onRefresh,
}) {
  const [pcDraft, setPcDraft] = useState(String(totalPcs));

  useEffect(() => {
    setPcDraft(String(totalPcs));
  }, [totalPcs, batch]);

  const handlePcSubmit = (e) => {
    e.preventDefault();
    const parsed = Number(pcDraft);
    if (!Number.isInteger(parsed) || parsed < MIN_PCS || parsed > MAX_PCS) {
      setPcDraft(String(totalPcs));
      onApplyTotalPcs(null);
      return;
    }
    onApplyTotalPcs(parsed);
  };

  const present = summary?.totalPresent ?? 0;
  const absent = summary?.totalAbsent ?? 0;
  const late = summary?.totalLate ?? 0;
  const unassignedPcs = summary?.unassignedPcCount ?? totalPcs;
  const batchIndex = Math.max(0, BATCH_OPTIONS.indexOf(batch));

  return (
    <div className="sticky top-3 z-30 mx-3 sm:mx-5 lg:mx-auto lg:max-w-[1440px] lg:px-6">
      <header className="liquid-glass-strong rounded-[26px] px-4 py-3.5 sm:px-5 sm:py-4">
        {/* Top Row: Brand + Controls */}
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex shrink-0 items-center justify-between gap-3">
            <div className="flex shrink-0 items-center gap-3">
              <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] border border-white/25 bg-gradient-to-br from-cyan-400/30 via-indigo-400/20 to-emerald-400/25 shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),0_8px_24px_-6px_rgba(34,211,238,0.4)]">
                <Monitor className="h-5 w-5 text-white drop-shadow-[0_0_8px_rgba(34,211,238,0.65)]" />
              </div>
              <div className="whitespace-nowrap">
                <h1 className="font-display text-base font-bold tracking-[-0.02em] text-white sm:text-[17px]">
                  Smart Lab Tracker
                </h1>
                <div className="flex items-center gap-1.5 text-[11px] text-white/70">
                  <span>Lab Command Grid</span>
                  <span className="text-white/30">•</span>
                  <span
                    className={`inline-flex items-center gap-1.5 font-semibold ${
                      isOnline === true
                        ? 'text-emerald-300'
                        : isOnline === false
                        ? 'text-rose-300'
                        : 'text-white/60'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        isOnline === true
                          ? 'bg-emerald-300 shadow-[0_0_10px_rgba(52,211,153,0.95)]'
                          : isOnline === false
                          ? 'bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.85)]'
                          : 'bg-white/40'
                      }`}
                    />
                    {isOnline === true ? 'API Live' : isOnline === false ? 'API Offline' : 'Checking'}
                  </span>
                </div>
              </div>
            </div>

            {/* Mobile Quick Icons */}
            <div className="flex shrink-0 items-center gap-1.5 xl:hidden">
              <button
                type="button"
                onClick={onShuffleSeats}
                disabled={isShuffling || isRefreshing || !canShuffle}
                title="Randomly shuffle assigned PC seats"
                className="liquid-btn inline-flex h-9 w-9 shrink-0 items-center justify-center text-cyan-200 disabled:opacity-40"
              >
                <Shuffle className={`h-4 w-4 ${isShuffling ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={onRefresh}
                disabled={isRefreshing || isShuffling}
                title="Refresh lab data"
                className="liquid-btn inline-flex h-9 w-9 shrink-0 items-center justify-center text-white/85 disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin text-cyan-300' : ''}`} />
              </button>
              <button
                type="button"
                onClick={onLogout}
                title={`Logout (${facultyName || 'Faculty'})`}
                aria-label="Logout"
                className="liquid-btn-danger inline-flex h-9 w-9 shrink-0 items-center justify-center"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 xl:flex-nowrap xl:justify-end">
            {/* Optional Lab Name Capsule Input */}
            <label
              title="Optional Lab Name used in Excel report exports (defaults to Computer Lab)"
              className="liquid-input inline-flex h-[38px] shrink-0 items-center rounded-full px-3 text-sm"
            >
              <FlaskConical className="mr-1.5 h-3.5 w-3.5 shrink-0 text-cyan-300" />
              <input
                type="text"
                value={labName}
                onChange={(e) => onLabNameChange(e.target.value)}
                placeholder="Lab Name"
                aria-label="Lab Name"
                className="w-28 bg-transparent text-xs font-medium text-white placeholder:text-white/45 outline-none sm:w-32"
              />
            </label>

            {/* Sliding Capsule Segmented Control: Batch 1 / Batch 2 */}
            <div
              className="liquid-segment-track h-[38px] shrink-0 grid-cols-2"
              role="group"
              aria-label="Select Lab Batch"
            >
              <span
                className="liquid-segment-thumb"
                style={{
                  width: 'calc(50% - 4px)',
                  transform: `translateX(${batchIndex * 100}%)`,
                }}
              />
              {BATCH_OPTIONS.map((option) => {
                const active = batch === option;
                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => onBatchChange(option)}
                    className={`relative z-10 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold transition-colors duration-200 ${
                      active ? 'text-white' : 'text-white/60 hover:text-white/90'
                    }`}
                  >
                    {option}
                  </button>
                );
              })}
            </div>

            {/* Custom Total PCs Number Input Pill */}
            <form
              onSubmit={handlePcSubmit}
              title={`Set custom PC count for ${batch} (1–120). Press Enter or click Set.`}
              className="liquid-glass-recessed inline-flex h-[38px] shrink-0 items-center gap-1 rounded-full pl-3 pr-1.5 whitespace-nowrap"
            >
              <span className="text-[11px] font-semibold uppercase tracking-wide text-white/65">
                PCs:
              </span>
              <input
                type="number"
                min={MIN_PCS}
                max={MAX_PCS}
                step="1"
                value={pcDraft}
                onChange={(e) => setPcDraft(e.target.value)}
                aria-label={`Total PCs for ${batch}`}
                className="w-10 bg-transparent text-center font-mono text-xs font-semibold text-white outline-none tabular-nums"
              />
              <button
                type="submit"
                className="shrink-0 whitespace-nowrap rounded-full border border-cyan-300/40 bg-cyan-400/20 px-2.5 py-1 text-[11px] font-bold text-cyan-100 transition-all duration-200 ease-spring hover:border-cyan-200/60 hover:bg-cyan-400/30 hover:text-white active:scale-95"
              >
                Set
              </button>
            </form>

            {/* Date Picker Capsule */}
            <label className="liquid-input inline-flex h-[38px] shrink-0 items-center rounded-full px-3 text-sm whitespace-nowrap">
              <Calendar className="mr-1.5 h-3.5 w-3.5 shrink-0 text-white/70" />
              <input
                type="date"
                value={date}
                onChange={(e) => e.target.value && onDateChange(e.target.value)}
                aria-label="Lab session date"
                className="bg-transparent font-mono text-xs font-semibold text-white outline-none tabular-nums"
              />
            </label>

            {/* Anti-Proxy Shuffle Seats */}
            <button
              type="button"
              onClick={onShuffleSeats}
              disabled={isShuffling || isRefreshing || !canShuffle}
              title={
                canShuffle
                  ? `Randomly reassign seated students across PC-01 to PC-${String(totalPcs).padStart(2, '0')}`
                  : 'Assign at least one student to a PC before shuffling'
              }
              className="liquid-btn hidden h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap border-cyan-300/35 bg-cyan-400/15 px-3 text-xs font-semibold text-cyan-100 hover:bg-cyan-400/25 disabled:cursor-not-allowed disabled:opacity-40 xl:inline-flex"
            >
              <Shuffle className={`h-3.5 w-3.5 shrink-0 ${isShuffling ? 'animate-spin' : ''}`} />
              {isShuffling ? 'Shuffling...' : 'Shuffle Seats'}
            </button>

            {/* Desktop Refresh */}
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing || isShuffling}
              className="liquid-btn hidden h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap px-3 text-xs font-semibold text-white/90 disabled:opacity-50 xl:inline-flex"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 shrink-0 ${isRefreshing ? 'animate-spin text-cyan-300' : ''}`}
              />
              Sync
            </button>

            {/* Desktop Logout (Far Right End) */}
            <button
              type="button"
              onClick={onLogout}
              title={`Signed in as ${facultyName || 'Faculty'} — Click to logout`}
              className="liquid-btn-danger hidden h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap px-3.5 text-xs font-semibold xl:inline-flex"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" />
              Logout
            </button>
          </div>
        </div>

        {/* Smart Attendance Actions Row */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenQrCheckin}
              className="liquid-btn inline-flex items-center gap-1.5 border-emerald-300/40 bg-emerald-400/15 px-3.5 py-1.5 text-xs font-semibold text-emerald-100 hover:bg-emerald-400/25"
            >
              <QrCode className="h-3.5 w-3.5 text-emerald-300" />
              QR Check-in
            </button>

            <button
              type="button"
              onClick={onMarkAllPresent}
              disabled={isMarkingAll || isRefreshing || !canShuffle}
              title={
                canShuffle
                  ? 'Mark all currently assigned students in this batch as Present'
                  : 'Assign or check in students first'
              }
              className="liquid-btn inline-flex items-center gap-1.5 border-cyan-300/35 bg-cyan-400/12 px-3.5 py-1.5 text-xs font-semibold text-cyan-100 hover:bg-cyan-400/22 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <CheckCheck className="h-3.5 w-3.5 text-cyan-300" />
              {isMarkingAll ? 'Updating...' : 'Mark All Present'}
            </button>

            <button
              type="button"
              onClick={onCopyPreviousLab}
              disabled={isCopyingPrevious || isRefreshing}
              title="Clone roster (Roll No, Name, PC) from the latest previous lab date for this batch"
              className="liquid-btn inline-flex items-center gap-1.5 border-violet-300/35 bg-violet-400/15 px-3.5 py-1.5 text-xs font-semibold text-violet-100 hover:bg-violet-400/25 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <CopyPlus className="h-3.5 w-3.5 text-violet-300" />
              {isCopyingPrevious ? 'Copying...' : 'Copy Previous Lab'}
            </button>
          </div>

          <span className="liquid-pill hidden px-3 py-1 text-[11px] font-medium text-white/75 sm:inline-flex">
            Faculty: <span className="ml-1 font-semibold text-white">{facultyName}</span>
          </span>
        </div>

        {/* Live Summary Counter Pills */}
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <CounterPill icon={CheckCircle2} label="Present" value={present} tone="emerald" />
          <CounterPill icon={XCircle} label="Absent" value={absent} tone="rose" />
          <CounterPill icon={Clock} label="Late" value={late} tone="amber" />
          <CounterPill
            icon={Cpu}
            label="Unassigned PCs"
            value={unassignedPcs}
            suffix={`/${totalPcs}`}
            tone="crystal"
          />
        </div>
      </header>
    </div>
  );
}

const TONE_STYLES = {
  emerald: {
    container:
      'bg-gradient-to-br from-emerald-400/20 to-emerald-900/10 border-emerald-300/30 shadow-[inset_0_1px_1px_rgba(255,255,255,0.28)]',
    iconWrap: 'bg-emerald-400/20 text-emerald-200 ring-1 ring-emerald-300/35',
    value: 'text-emerald-200',
  },
  rose: {
    container:
      'bg-gradient-to-br from-rose-400/20 to-rose-900/10 border-rose-300/30 shadow-[inset_0_1px_1px_rgba(255,255,255,0.28)]',
    iconWrap: 'bg-rose-400/20 text-rose-200 ring-1 ring-rose-300/35',
    value: 'text-rose-200',
  },
  amber: {
    container:
      'bg-gradient-to-br from-amber-400/20 to-amber-900/10 border-amber-300/30 shadow-[inset_0_1px_1px_rgba(255,255,255,0.28)]',
    iconWrap: 'bg-amber-400/20 text-amber-200 ring-1 ring-amber-300/35',
    value: 'text-amber-200',
  },
  crystal: {
    container:
      'bg-gradient-to-br from-white/12 to-white/[0.03] border-white/20 shadow-[inset_0_1px_1px_rgba(255,255,255,0.28)]',
    iconWrap: 'bg-white/12 text-white/90 ring-1 ring-white/20',
    value: 'text-white',
  },
};

function CounterPill({ icon: Icon, label, value, suffix = '', tone }) {
  const styles = TONE_STYLES[tone];
  return (
    <div
      className={`flex items-center justify-between rounded-full border px-3.5 py-2 transition-all duration-300 ease-spring hover:-translate-y-0.5 ${styles.container}`}
    >
      <div className="flex items-center gap-2.5">
        <span className={`flex h-7 w-7 items-center justify-center rounded-full ${styles.iconWrap}`}>
          <Icon className="h-3.5 w-3.5" />
        </span>
        <span className="text-xs font-semibold text-white/80">{label}</span>
      </div>
      <div className="tabular-nums text-right">
        <span className={`font-mono text-lg font-bold leading-none ${styles.value}`}>{value}</span>
        {suffix && <span className="ml-0.5 font-mono text-xs text-white/45">{suffix}</span>}
      </div>
    </div>
  );
}
