import { Monitor, Sparkles } from 'lucide-react';

export default function WelcomeOverlay({ facultyName, isLeaving }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed inset-0 z-[120] flex flex-col items-center justify-center bg-[#04060d]/78 px-6 backdrop-blur-[42px] saturate-[190%] transition-all duration-500 ease-spring ${
        isLeaving ? 'pointer-events-none opacity-0 scale-[1.02]' : 'opacity-100 scale-100'
      }`}
    >
      {/* Ambient Radial Halo */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-1/2 top-1/2 h-[480px] w-[480px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-tr from-cyan-400/22 via-indigo-400/18 to-emerald-400/18 blur-3xl" />
      </div>

      <div className="liquid-glass-strong relative z-10 flex w-full max-w-md flex-col items-center rounded-[32px] px-8 py-10 text-center">
        {/* Specular Pulse Ring Icon */}
        <div className="relative mb-6 flex h-20 w-20 items-center justify-center">
          <span className="animate-pulse-ring absolute inset-0 rounded-full border border-cyan-300/70" />
          <span className="absolute inset-2 rounded-full bg-cyan-400/15 blur-md" />
          <div className="relative flex h-16 w-16 items-center justify-center rounded-[20px] border border-white/35 bg-gradient-to-br from-cyan-400/30 via-indigo-400/20 to-emerald-400/25 shadow-[inset_0_1px_1.5px_rgba(255,255,255,0.55),0_14px_34px_-6px_rgba(34,211,238,0.48)]">
            <Monitor className="h-8 w-8 text-white drop-shadow-[0_0_12px_rgba(34,211,238,0.7)]" />
          </div>
        </div>

        {/* Animated Greeting */}
        <div className="animate-welcome-up">
          <div className="liquid-pill mb-3 inline-flex items-center gap-1.5 border-emerald-300/40 bg-emerald-400/18 px-3.5 py-1 text-[11px] font-semibold text-emerald-100">
            <Sparkles className="h-3 w-3 text-emerald-200" />
            Access Granted
          </div>
          <h1 className="font-display bg-gradient-to-b from-white via-white to-cyan-100 bg-clip-text text-2xl font-extrabold tracking-[-0.02em] text-transparent sm:text-4xl">
            Welcome, {facultyName}!
          </h1>
        </div>

        {/* Subtitle */}
        <p className="animate-welcome-up-delay mt-3 text-sm font-medium text-white/70">
          Preparing your Smart Lab Command Grid...
        </p>

        {/* Smooth Luminous Capsule Progress Bar */}
        <div className="liquid-glass-recessed mt-7 h-2 w-60 overflow-hidden rounded-full sm:w-72">
          <div className="animate-welcome-progress h-full w-full rounded-full bg-gradient-to-r from-cyan-300 via-emerald-300 to-indigo-300 shadow-[0_0_14px_rgba(34,211,238,0.75)]" />
        </div>
      </div>
    </div>
  );
}
