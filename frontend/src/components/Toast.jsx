import { AlertCircle, CheckCircle2, X } from 'lucide-react';

export default function Toast({ toast, onDismiss }) {
  if (!toast) return null;

  const isError = toast.type === 'error';

  return (
    <div className="pointer-events-none fixed bottom-5 left-1/2 z-[110] flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center sm:left-auto sm:right-5 sm:max-w-sm sm:translate-x-0">
      <div
        role="status"
        className={`liquid-glass-strong animate-toast-in pointer-events-auto flex items-center gap-2.5 rounded-full px-4 py-2.5 text-xs font-semibold ${
          isError
            ? 'border-rose-300/45 text-rose-100'
            : 'border-emerald-300/45 text-emerald-100'
        }`}
      >
        {isError ? (
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-300" />
        ) : (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" />
        )}
        <span className="leading-snug">{toast.message}</span>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="ml-1 rounded-full p-0.5 text-white/55 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
