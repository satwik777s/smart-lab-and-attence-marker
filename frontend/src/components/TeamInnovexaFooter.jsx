const TEAM_MEMBERS = [
  { name: 'Satwik', rollNo: '246M1A0520' },
  { name: 'Nandagopal', rollNo: '246M1A0537' },
  { name: 'Subburamanyam', rollNo: '246M1A0540' },
  { name: 'Udaykumar', rollNo: '246M1A0511' },
];

export default function TeamInnovexaFooter({ apiUrl = null, compact = false }) {
  return (
    <footer className={`w-full ${compact ? 'max-w-3xl' : ''}`}>
      <div className="liquid-glass mx-auto rounded-[24px] px-6 py-5 text-center shadow-[inset_0_1px_1px_rgba(255,255,255,0.28),0_12px_40px_rgba(0,0,0,0.42)]">
        {/* Heading Block */}
        <div className="mb-4 flex flex-col items-center gap-1">
          <span className="text-[10px] font-semibold uppercase tracking-[0.24em] text-white/50">
            Built By
          </span>
          <h3 className="font-display bg-gradient-to-r from-cyan-300 via-sky-200 to-indigo-300 bg-clip-text text-lg font-bold tracking-[-0.02em] text-transparent drop-shadow-[0_0_16px_rgba(34,211,238,0.25)] sm:text-xl">
            Team Innovexa
          </h3>
        </div>

        {/* Balanced 4-Column Member Grid */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {TEAM_MEMBERS.map((member) => (
            <div
              key={member.rollNo}
              className="group flex h-full flex-col items-center justify-center gap-1.5 rounded-[18px] border border-cyan-400/30 bg-gradient-to-br from-cyan-400/[0.09] via-indigo-400/[0.05] to-transparent px-4 py-3 shadow-[0_0_20px_rgba(34,211,238,0.10),inset_0_1px_0_rgba(255,255,255,0.26)] backdrop-blur-xl transition-all duration-300 ease-spring hover:-translate-y-0.5 hover:border-cyan-300/55 hover:shadow-[0_0_26px_rgba(34,211,238,0.20),inset_0_1px_0_rgba(255,255,255,0.38)]"
            >
              <div className="flex items-center justify-center gap-2">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.9)]"
                />
                <span className="font-display text-sm font-semibold tracking-[-0.01em] text-white">
                  {member.name}
                </span>
              </div>
              <span className="rounded-full border border-cyan-300/30 bg-cyan-400/12 px-2.5 py-0.5 font-mono text-[11px] font-medium text-cyan-100 tabular-nums">
                {member.rollNo}
              </span>
            </div>
          ))}
        </div>

        {/* Subtle Bottom Meta Line */}
        {apiUrl && (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 border-t border-white/10 pt-3 text-[11px] text-white/50">
            <span>Smart Lab Attendance &amp; Marks Tracker</span>
            <span className="text-white/25">•</span>
            <span className="font-mono text-white/55 tabular-nums">API: {apiUrl}</span>
          </div>
        )}
      </div>
    </footer>
  );
}
