import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Hash,
  Loader2,
  Monitor,
  ShieldCheck,
  User,
} from 'lucide-react';
import { submitSelfCheckin } from '../api/labApi';

export default function StudentCheckinPage() {
  const params = useMemo(() => {
    const search = new URLSearchParams(window.location.search);
    return {
      batch: search.get('batch') || '',
      date: search.get('date') || '',
      token: search.get('token') || '',
    };
  }, []);

  const hasValidParams = Boolean(params.batch && params.date && params.token);

  const [rollNo, setRollNo] = useState('');
  const [studentName, setStudentName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [duplicateInfo, setDuplicateInfo] = useState(null);
  const [checkinResult, setCheckinResult] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanRoll = rollNo.trim().toUpperCase();
    const cleanName = studentName.trim();

    if (!cleanRoll) {
      setErrorMessage('Please enter your Roll No.');
      return;
    }
    if (!cleanName) {
      setErrorMessage('Please enter your full name.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');
    setDuplicateInfo(null);

    try {
      const res = await submitSelfCheckin({
        batch: params.batch,
        date: params.date,
        token: params.token,
        rollNo: cleanRoll,
        studentName: cleanName,
      });
      setCheckinResult(res);
    } catch (err) {
      if (err.data?.alreadyCheckedIn) {
        setDuplicateInfo(err.data);
      }
      setErrorMessage(err.message || 'Check-in failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-between px-4 py-8 text-white">
      <div className="h-2" />

      <main className="animate-modal-in w-full max-w-sm">
        <div className="liquid-glass-strong overflow-hidden rounded-[28px] p-6 sm:p-7">
          {/* Brand Header */}
          <div className="flex flex-col items-center text-center">
            <div className="liquid-pill mb-4 inline-flex items-center gap-1.5 border-emerald-300/35 bg-emerald-400/18 px-3.5 py-1 text-[11px] font-semibold text-emerald-100">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-200" />
              QR Lab Self Check-in
            </div>
            <h1 className="font-display text-xl font-bold tracking-[-0.02em] text-white sm:text-2xl">
              Smart Lab Tracker
            </h1>
            {hasValidParams && (
              <div className="liquid-pill mt-2.5 inline-flex items-center gap-2 px-3.5 py-1 font-mono text-xs font-semibold text-cyan-200 tabular-nums">
                <span>{params.batch}</span>
                <span className="text-white/30">|</span>
                <span>{params.date}</span>
              </div>
            )}
          </div>

          {/* Invalid QR Link State */}
          {!hasValidParams ? (
            <div className="mt-6 rounded-[20px] border border-rose-300/40 bg-rose-500/20 p-4 text-center text-xs text-rose-100">
              <AlertCircle className="mx-auto mb-2 h-6 w-6 text-rose-200" />
              <p className="font-semibold text-white">Invalid or Incomplete QR Link</p>
              <p className="mt-1 text-rose-100/80">
                Please scan the live QR code displayed on the faculty lab screen to check in.
              </p>
            </div>
          ) : checkinResult ? (
            /* Check-in Success Screen */
            <div className="mt-6 flex flex-col items-center text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-emerald-200/50 bg-emerald-400/25 shadow-[inset_0_1px_1px_rgba(255,255,255,0.4),0_0_24px_rgba(52,211,153,0.4)]">
                <CheckCircle2 className="h-8 w-8 text-emerald-200" />
              </div>
              <h2 className="text-lg font-bold text-white">You&apos;re Checked In!</h2>
              <p className="mt-1 text-xs text-white/65">
                Marked <span className="font-semibold text-emerald-200">Present</span> for{' '}
                {checkinResult.batch}
              </p>

              {/* Assigned PC Luminous Glass Tile */}
              <div className="liquid-tint-emerald mt-5 w-full rounded-[22px] p-5">
                <div className="flex items-center justify-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-100">
                  <Monitor className="h-3.5 w-3.5" />
                  Your Assigned Station
                </div>
                <div className="mt-1 font-mono text-4xl font-extrabold tracking-tight text-white tabular-nums">
                  {checkinResult.pcLabel}
                </div>
              </div>

              <div className="liquid-glass-recessed mt-4 w-full space-y-2 rounded-[18px] p-4 text-left text-xs">
                <div className="flex justify-between">
                  <span className="text-white/55">Roll No</span>
                  <span className="font-mono font-semibold text-cyan-200 tabular-nums">
                    {checkinResult.rollNo}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/55">Name</span>
                  <span className="font-semibold text-white">{checkinResult.studentName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-white/55">Date</span>
                  <span className="font-mono text-white/85 tabular-nums">{checkinResult.date}</span>
                </div>
              </div>

              <p className="mt-4 text-[11px] text-white/55">
                Please take your seat at <strong className="text-white">{checkinResult.pcLabel}</strong>. You may close this tab.
              </p>
            </div>
          ) : (
            /* Check-in Form */
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {errorMessage && (
                <div
                  role="alert"
                  className="rounded-[16px] border border-rose-300/40 bg-rose-500/22 p-3 text-xs text-rose-100"
                >
                  <p className="font-medium">{errorMessage}</p>
                  {duplicateInfo?.pcLabel && (
                    <p className="mt-1.5 font-mono text-[11px] text-cyan-100 tabular-nums">
                      Your assigned station: <strong>{duplicateInfo.pcLabel}</strong>
                    </p>
                  )}
                </div>
              )}

              <div>
                <label
                  htmlFor="checkin-roll"
                  className="mb-1.5 block text-xs font-semibold text-white/80"
                >
                  Roll Number
                </label>
                <div className="relative">
                  <Hash className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
                  <input
                    id="checkin-roll"
                    type="text"
                    required
                    autoFocus
                    value={rollNo}
                    onChange={(e) => {
                      setErrorMessage('');
                      setDuplicateInfo(null);
                      setRollNo(e.target.value.toUpperCase());
                    }}
                    placeholder="e.g. 246M1A0520"
                    className="liquid-input w-full rounded-full py-3 pl-11 pr-4 font-mono text-sm uppercase placeholder:font-sans tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="checkin-name"
                  className="mb-1.5 block text-xs font-semibold text-white/80"
                >
                  Full Name
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
                  <input
                    id="checkin-name"
                    type="text"
                    required
                    value={studentName}
                    onChange={(e) => {
                      setErrorMessage('');
                      setStudentName(e.target.value);
                    }}
                    placeholder="e.g. Satwik Bora"
                    className="liquid-input w-full rounded-full py-3 pl-11 pr-4 text-sm"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="liquid-btn-primary inline-flex w-full items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-slate-950 disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Checking In...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    Check In
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </main>

      <footer className="mt-6 text-center text-[11px] font-medium text-white/55">
        Built by{' '}
        <span className="font-display bg-gradient-to-r from-cyan-300 via-sky-200 to-indigo-300 bg-clip-text font-bold text-transparent">
          Team Innovexa
        </span>
      </footer>
    </div>
  );
}
