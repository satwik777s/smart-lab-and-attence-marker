import { useCallback, useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertTriangle,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  QrCode,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { fetchCheckinToken } from '../api/labApi';
import { copyTextToClipboard } from '../utils/labUtils';

const TOKEN_REQUEST_TIMEOUT_MS = 8000;

function generateLocalToken() {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const bytes = new Uint8Array(6);
    window.crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return Math.random().toString(36).slice(2, 12);
}

export default function QrCheckinModal({
  isOpen,
  batch,
  date,
  totalPcs = 30,
  onClose,
  onNotify,
}) {
  const [token, setToken] = useState('');
  const [isFallbackToken, setIsFallbackToken] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isRotating, setIsRotating] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const abortRef = useRef(null);
  const activeRequestIdRef = useRef(0);

  const loadToken = useCallback(
    async ({ rotate = false } = {}) => {
      // Cancel any in-flight request so spinners never get stuck or race
      if (abortRef.current) {
        abortRef.current.abort();
      }
      const controller = new AbortController();
      abortRef.current = controller;
      const requestId = ++activeRequestIdRef.current;

      const timeoutId = setTimeout(() => {
        controller.abort();
      }, TOKEN_REQUEST_TIMEOUT_MS);

      if (rotate) setIsRotating(true);
      else setIsLoading(true);
      setErrorMessage('');

      try {
        const res = await fetchCheckinToken(batch, date, {
          rotate,
          totalPcs,
          signal: controller.signal,
        });

        if (requestId !== activeRequestIdRef.current) return;

        if (res?.token) {
          setToken(res.token);
          setIsFallbackToken(false);
          if (rotate && onNotify) {
            onNotify('Generated a fresh QR check-in token (old QR invalidated).');
          }
        } else {
          throw new Error('Server did not return a check-in token.');
        }
      } catch (err) {
        if (requestId !== activeRequestIdRef.current) return;

        const reason =
          err?.name === 'AbortError' || controller.signal.aborted
            ? `Token request timed out after ${TOKEN_REQUEST_TIMEOUT_MS / 1000}s.`
            : err?.message || 'Failed to reach backend token endpoint.';

        // Gracefully fall back to a local token so the QR always renders visibly
        const localToken = `local-${generateLocalToken()}`;
        setToken(localToken);
        setIsFallbackToken(true);
        setErrorMessage(
          `${reason} Showing a local preview QR — retry to sync a verified server token.`
        );
      } finally {
        clearTimeout(timeoutId);
        if (requestId === activeRequestIdRef.current) {
          setIsLoading(false);
          setIsRotating(false);
        }
      }
    },
    [batch, date, totalPcs, onNotify]
  );

  useEffect(() => {
    if (!isOpen) {
      if (abortRef.current) {
        abortRef.current.abort();
        abortRef.current = null;
      }
      return;
    }
    setCopied(false);
    loadToken();

    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
        abortRef.current = null;
      }
    };
  }, [isOpen, loadToken]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const checkinUrl = token
    ? `${window.location.origin}/checkin?batch=${encodeURIComponent(batch)}&date=${encodeURIComponent(date)}&token=${encodeURIComponent(token)}`
    : '';

  const handleCopyLink = async () => {
    if (!checkinUrl) return;
    try {
      await copyTextToClipboard(checkinUrl);
      setCopied(true);
      if (onNotify) onNotify('Check-in link copied to clipboard!');
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      if (onNotify) onNotify(err.message || 'Failed to copy check-in link.', 'error');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 p-4 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="qr-modal-title"
        className="liquid-glass-strong animate-modal-in w-full max-w-md overflow-hidden rounded-[28px]"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/12 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-400/20 ring-1 ring-emerald-300/40 shadow-[inset_0_1px_1px_rgba(255,255,255,0.4)]">
              <QrCode className="h-5 w-5 text-emerald-200" />
            </div>
            <div>
              <h2 id="qr-modal-title" className="font-display text-base font-bold text-white">
                QR Self Check-in
              </h2>
              <p className="font-mono text-xs text-white/60 tabular-nums">
                {batch} • {date}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR modal"
            className="liquid-btn flex h-8 w-8 items-center justify-center text-white/75 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex flex-col items-center p-6 text-center">
          <div
            className={`liquid-pill mb-4 inline-flex items-center gap-1.5 px-3.5 py-1 text-[11px] font-semibold ${
              isFallbackToken
                ? 'border-amber-300/40 bg-amber-400/15 text-amber-100'
                : 'border-cyan-300/35 bg-cyan-400/15 text-cyan-100'
            }`}
          >
            {isFallbackToken ? (
              <>
                <AlertTriangle className="h-3.5 w-3.5 text-amber-200" />
                Local Preview Token (Offline Fallback)
              </>
            ) : (
              <>
                <ShieldCheck className="h-3.5 w-3.5 text-cyan-200" />
                Anti-Proxy Live Token Active
              </>
            )}
          </div>

          {/* Non-blocking warning + Retry if server token call failed/timed out */}
          {errorMessage && (
            <div className="mb-4 flex w-full items-start justify-between gap-2.5 rounded-[16px] border border-amber-300/35 bg-amber-500/15 px-3.5 py-2.5 text-left text-[11px] leading-snug text-amber-100">
              <span>{errorMessage}</span>
              <button
                type="button"
                onClick={() => loadToken()}
                disabled={isLoading}
                className="liquid-btn inline-flex shrink-0 items-center gap-1 border-amber-200/45 bg-amber-400/20 px-2.5 py-1 text-[10px] font-bold text-white disabled:opacity-50"
              >
                <RefreshCw className={`h-3 w-3 ${isLoading ? 'animate-spin' : ''}`} />
                Retry
              </button>
            </div>
          )}

          {/* QR Code Area */}
          {isLoading ? (
            <div className="liquid-glass-recessed flex h-[232px] w-[232px] flex-col items-center justify-center gap-2.5 rounded-2xl">
              <Loader2 className="h-8 w-8 animate-spin text-cyan-300" />
              <span className="text-[11px] font-medium text-white/60">
                Generating live QR...
              </span>
            </div>
          ) : checkinUrl ? (
            <div className="rounded-2xl bg-white p-4 shadow-[0_18px_45px_rgba(0,0,0,0.48)] ring-4 ring-white/25">
              <QRCodeSVG
                value={checkinUrl}
                size={200}
                level="M"
                bgColor="#ffffff"
                fgColor="#04060d"
              />
            </div>
          ) : (
            <div className="w-full rounded-[20px] border border-rose-300/40 bg-rose-500/20 p-4 text-xs text-rose-100">
              <p>Could not generate QR code.</p>
              <button
                type="button"
                onClick={() => loadToken()}
                className="liquid-btn mt-3 inline-flex items-center gap-1.5 border-rose-200/40 bg-rose-500/25 px-3.5 py-1.5 font-semibold text-white"
              >
                <RefreshCw className="h-3 w-3" />
                Retry
              </button>
            </div>
          )}

          <p className="mt-4 text-xs leading-relaxed text-white/70">
            Students scan this QR code, enter their{' '}
            <strong className="text-white">Roll No</strong> &amp;{' '}
            <strong className="text-white">Name</strong>, and are automatically marked{' '}
            <strong className="text-emerald-200">Present</strong> with the next free PC (up to{' '}
            <span className="font-mono text-cyan-200 tabular-nums">
              PC-{String(totalPcs).padStart(2, '0')}
            </span>
            ).
          </p>

          {token && (
            <div className="liquid-glass-recessed mt-3.5 w-full rounded-[16px] px-3.5 py-2.5 text-left">
              <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-white/50">
                <span>Check-in Link</span>
                <span className="font-mono text-cyan-200 tabular-nums">Token: {token}</span>
              </div>
              <div className="mt-1 truncate font-mono text-[11px] text-white/80">
                {checkinUrl}
              </div>
            </div>
          )}

          {/* Capsule Actions */}
          <div className="mt-4 grid w-full grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleCopyLink}
              disabled={!checkinUrl || isLoading}
              className="liquid-btn-primary inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-bold text-slate-950 disabled:opacity-50"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied!' : 'Copy Link'}
            </button>

            <a
              href={checkinUrl || '#'}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => {
                if (!checkinUrl) e.preventDefault();
              }}
              className={`liquid-btn inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white/90 ${
                !checkinUrl ? 'pointer-events-none opacity-50' : ''
              }`}
            >
              <ExternalLink className="h-3.5 w-3.5 text-cyan-200" />
              Open Page
            </a>
          </div>

          <button
            type="button"
            onClick={() => loadToken({ rotate: true })}
            disabled={isLoading || isRotating}
            className="mt-3 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-400/15 disabled:opacity-50"
          >
            <RefreshCw className={`h-3 w-3 ${isRotating ? 'animate-spin' : ''}`} />
            Rotate Token (Invalidate Old QR)
          </button>
        </div>
      </div>
    </div>
  );
}
