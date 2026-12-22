import { useState } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Monitor,
  ShieldCheck,
  User,
} from 'lucide-react';
import { loginFaculty } from '../api/labApi';
import TeamInnovexaFooter from './TeamInnovexaFooter';

export default function FacultyLogin({ onLoginSuccess }) {
  const [name, setName] = useState('');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedPin = pin.trim();

    if (!trimmedName) {
      setErrorMessage('Please enter your faculty name.');
      return;
    }
    if (!trimmedPin) {
      setErrorMessage('Please enter the access PIN.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const response = await loginFaculty({ name: trimmedName, pin: trimmedPin });
      if (response?.ok) {
        onLoginSuccess(response.name || trimmedName);
      } else {
        setErrorMessage('Authentication failed. Please try again.');
      }
    } catch (err) {
      setErrorMessage(err.message || 'Invalid Access PIN.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-between overflow-hidden px-4 py-8 text-white">
      <div className="h-4" />

      {/* Liquid Glass Login Sheet */}
      <main className="animate-modal-in relative z-10 w-full max-w-md">
        <div className="liquid-glass-strong overflow-hidden rounded-[28px] p-7 sm:p-8">
          {/* Brand + Access Capsule */}
          <div className="flex flex-col items-center text-center">
            <div className="liquid-pill mb-5 inline-flex items-center gap-1.5 border-cyan-300/35 bg-cyan-400/15 px-3.5 py-1 text-[11px] font-semibold tracking-wide text-cyan-100">
              <ShieldCheck className="h-3.5 w-3.5 text-cyan-200" />
              Faculty / Lab In-charge Only
            </div>

            <div className="relative mb-4 flex h-16 w-16 items-center justify-center rounded-[20px] border border-white/30 bg-gradient-to-br from-cyan-400/30 via-indigo-400/20 to-emerald-400/25 shadow-[inset_0_1px_1px_rgba(255,255,255,0.5),0_12px_32px_-8px_rgba(34,211,238,0.45)]">
              <Monitor className="h-8 w-8 text-white drop-shadow-[0_0_12px_rgba(34,211,238,0.65)]" />
            </div>

            <h1 className="font-display text-2xl font-bold tracking-[-0.02em] text-white sm:text-[26px]">
              Smart Lab Tracker
            </h1>
            <p className="mt-1.5 text-xs text-white/65 sm:text-sm">
              Sign in to manage attendance, PC stations &amp; daily evaluations.
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            {errorMessage && (
              <div
                role="alert"
                className="rounded-[16px] border border-rose-300/40 bg-rose-500/22 px-4 py-2.5 text-xs font-medium text-rose-100"
              >
                {errorMessage}
              </div>
            )}

            <div>
              <label
                htmlFor="faculty-name"
                className="mb-1.5 block text-xs font-semibold text-white/80"
              >
                Faculty Name
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
                <input
                  id="faculty-name"
                  type="text"
                  autoFocus
                  autoComplete="name"
                  value={name}
                  onChange={(e) => {
                    setErrorMessage('');
                    setName(e.target.value);
                  }}
                  placeholder="e.g. Dr. Ananya Rao"
                  className="liquid-input w-full rounded-full py-3 pl-11 pr-4 text-sm"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="access-pin"
                  className="text-xs font-semibold text-white/80"
                >
                  Access PIN
                </label>
                <span className="liquid-pill px-2.5 py-0.5 font-mono text-[10px] font-medium text-white/65 tabular-nums">
                  Demo PIN: 2026
                </span>
              </div>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
                <input
                  id="access-pin"
                  type={showPin ? 'text' : 'password'}
                  autoComplete="current-password"
                  inputMode="numeric"
                  value={pin}
                  onChange={(e) => {
                    setErrorMessage('');
                    setPin(e.target.value);
                  }}
                  placeholder="Enter access PIN"
                  className="liquid-input w-full rounded-full py-3 pl-11 pr-11 font-mono text-sm tracking-widest placeholder:font-sans placeholder:tracking-normal tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setShowPin((prev) => !prev)}
                  aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-white/50 transition hover:text-white"
                >
                  {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="liquid-btn-primary mt-2 inline-flex w-full items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-slate-950 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Verifying Access...
                </>
              ) : (
                <>
                  Enter Lab Command Grid
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        </div>
      </main>

      {/* Team Innovexa Footer */}
      <div className="relative z-10 mt-8 w-full max-w-3xl">
        <TeamInnovexaFooter compact />
      </div>
    </div>
  );
}
