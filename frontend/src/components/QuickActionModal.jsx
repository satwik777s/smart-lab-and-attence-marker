import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Loader2,
  Mic,
  Monitor,
  Save,
  Trash2,
  Unlink,
  User,
  X,
  XCircle,
} from 'lucide-react';
import { BATCH_OPTIONS, STATUS_OPTIONS, formatPcLabel } from '../api/labApi';

const STATUS_BUTTON_STYLES = {
  Present: {
    icon: CheckCircle2,
    active:
      'border-emerald-200/60 bg-emerald-400/28 text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.4)]',
    idle: 'border-white/15 bg-white/[0.05] text-white/65 hover:border-emerald-300/40 hover:text-emerald-200',
  },
  Absent: {
    icon: XCircle,
    active:
      'border-rose-200/60 bg-rose-500/28 text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.4)]',
    idle: 'border-white/15 bg-white/[0.05] text-white/65 hover:border-rose-300/40 hover:text-rose-200',
  },
  Late: {
    icon: Clock,
    active:
      'border-amber-200/60 bg-amber-400/28 text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.4)]',
    idle: 'border-white/15 bg-white/[0.05] text-white/65 hover:border-amber-300/40 hover:text-amber-200',
  },
};

export default function QuickActionModal({
  isOpen,
  pcNumber,
  record,
  defaultBatch,
  date,
  isSaving,
  errorMessage,
  onClose,
  onSave,
  onUnassign,
  onDelete,
}) {
  const [formData, setFormData] = useState({
    rollNo: '',
    studentName: '',
    batch: defaultBatch,
    status: 'Present',
    observationMarks: 0,
    vivaMarks: 0,
  });
  const [validationError, setValidationError] = useState('');
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setValidationError('');
    setConfirmingDelete(false);
    setFormData({
      rollNo: record?.rollNo || '',
      studentName: record?.studentName || '',
      batch: record?.batch || defaultBatch,
      status: record?.status || 'Present',
      observationMarks: record?.observationMarks ?? 0,
      vivaMarks: record?.vivaMarks ?? 0,
    });
  }, [isOpen, pcNumber, record, defaultBatch]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !isSaving) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSaving, onClose]);

  if (!isOpen || !pcNumber) return null;

  const obsNum = Number(formData.observationMarks);
  const vivaNum = Number(formData.vivaMarks);
  const totalScore =
    (Number.isNaN(obsNum) ? 0 : obsNum) + (Number.isNaN(vivaNum) ? 0 : vivaNum);

  const handleFieldChange = (field, value) => {
    setValidationError('');
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!formData.rollNo.trim()) {
      setValidationError('Roll No is required.');
      return;
    }
    if (!formData.studentName.trim()) {
      setValidationError('Student Name is required.');
      return;
    }
    if (
      formData.observationMarks === '' ||
      Number.isNaN(obsNum) ||
      obsNum < 0 ||
      obsNum > 10
    ) {
      setValidationError('Observation Marks must be between 0 and 10.');
      return;
    }
    if (formData.vivaMarks === '' || Number.isNaN(vivaNum) || vivaNum < 0 || vivaNum > 10) {
      setValidationError('Viva Marks must be between 0 and 10.');
      return;
    }

    onSave(formData);
  };

  const activeError = validationError || errorMessage;
  const isAssignedToPc =
    record !== null && record !== undefined && record.pcNumber !== null && record.pcNumber !== undefined;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-md"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSaving) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-action-modal-title"
        className="liquid-glass-strong animate-modal-in w-full max-w-lg overflow-hidden rounded-[28px]"
      >
        {/* Sheet Header */}
        <div className="flex items-center justify-between border-b border-white/12 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-cyan-400/20 ring-1 ring-cyan-300/40 shadow-[inset_0_1px_1px_rgba(255,255,255,0.4)]">
              <Monitor className="h-5 w-5 text-cyan-200" />
            </div>
            <div>
              <h2 id="quick-action-modal-title" className="text-base font-bold text-white">
                {formatPcLabel(pcNumber)}{' '}
                <span className="font-normal text-white/60">
                  {isAssignedToPc
                    ? '— Edit Station'
                    : record
                    ? '— Assign to Station'
                    : '— Assign Student'}
                </span>
              </h2>
              <p className="font-mono text-xs text-white/55 tabular-nums">{date}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close modal"
            className="liquid-btn flex h-8 w-8 items-center justify-center text-white/75 hover:text-white disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          {activeError && (
            <div className="rounded-[16px] border border-rose-300/40 bg-rose-500/20 px-4 py-2.5 text-xs font-medium text-rose-100">
              {activeError}
            </div>
          )}

          {/* Roll No + Batch */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-white/80">
                Roll No
              </label>
              <input
                type="text"
                autoFocus
                required
                value={formData.rollNo}
                onChange={(e) => handleFieldChange('rollNo', e.target.value.toUpperCase())}
                placeholder="e.g. CS101"
                className="liquid-input w-full rounded-full px-4 py-2.5 font-mono text-sm uppercase tabular-nums"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-white/80">
                Batch
              </label>
              <select
                value={formData.batch}
                onChange={(e) => handleFieldChange('batch', e.target.value)}
                className="liquid-input w-full rounded-full px-4 py-2.5 text-sm font-semibold"
              >
                {BATCH_OPTIONS.map((option) => (
                  <option key={option} value={option} className="bg-slate-900 text-white">
                    {option}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Student Name */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-white/80">
              Student Name
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
              <input
                type="text"
                required
                value={formData.studentName}
                onChange={(e) => handleFieldChange('studentName', e.target.value)}
                placeholder="e.g. Aarav Sharma"
                className="liquid-input w-full rounded-full py-2.5 pl-10 pr-4 text-sm"
              />
            </div>
          </div>

          {/* Attendance Status Capsules */}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-white/80">
              Attendance Status
            </label>
            <div className="grid grid-cols-3 gap-2">
              {STATUS_OPTIONS.map((statusOption) => {
                const { icon: Icon, active, idle } = STATUS_BUTTON_STYLES[statusOption];
                const isSelected = formData.status === statusOption;
                return (
                  <button
                    key={statusOption}
                    type="button"
                    onClick={() => handleFieldChange('status', statusOption)}
                    className={`flex items-center justify-center gap-1.5 rounded-full border px-3 py-2.5 text-xs font-semibold transition-all duration-200 ease-spring active:scale-95 ${
                      isSelected ? active : idle
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {statusOption}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Daily Evaluation Glass Well */}
          <div className="liquid-glass-recessed rounded-[20px] p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold text-white/85">Daily Evaluation</span>
              <span className="liquid-pill px-3 py-0.5 font-mono text-xs font-bold text-cyan-200 tabular-nums">
                Total: {totalScore} / 20
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <label className="inline-flex items-center gap-1.5 font-semibold text-cyan-100">
                    <ClipboardCheck className="h-3.5 w-3.5 text-cyan-300" />
                    Observation (0–10)
                  </label>
                </div>
                <input
                  type="number"
                  min="0"
                  max="10"
                  step="0.5"
                  value={formData.observationMarks}
                  onChange={(e) => handleFieldChange('observationMarks', e.target.value)}
                  className="liquid-input w-full rounded-full px-4 py-2 font-mono text-sm font-bold tabular-nums"
                />
                <input
                  type="range"
                  min="0"
                  max="10"
                  step="0.5"
                  value={Number.isNaN(obsNum) ? 0 : Math.min(10, Math.max(0, obsNum))}
                  onChange={(e) => handleFieldChange('observationMarks', e.target.value)}
                  className="mt-2.5 h-1.5 w-full cursor-pointer accent-cyan-300"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <label className="inline-flex items-center gap-1.5 font-semibold text-violet-100">
                    <Mic className="h-3.5 w-3.5 text-violet-300" />
                    Viva (0–10)
                  </label>
                </div>
                <input
                  type="number"
                  min="0"
                  max="10"
                  step="0.5"
                  value={formData.vivaMarks}
                  onChange={(e) => handleFieldChange('vivaMarks', e.target.value)}
                  className="liquid-input w-full rounded-full px-4 py-2 font-mono text-sm font-bold tabular-nums"
                />
                <input
                  type="range"
                  min="0"
                  max="10"
                  step="0.5"
                  value={Number.isNaN(vivaNum) ? 0 : Math.min(10, Math.max(0, vivaNum))}
                  onChange={(e) => handleFieldChange('vivaMarks', e.target.value)}
                  className="mt-2.5 h-1.5 w-full cursor-pointer accent-violet-300"
                />
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-white/12 pt-4">
            {record ? (
              <div className="flex flex-wrap items-center gap-2">
                {isAssignedToPc && (
                  <button
                    type="button"
                    onClick={() => onUnassign(record)}
                    disabled={isSaving}
                    title="Removes PC number, keeps student in roster, and marks status as Absent"
                    className="liquid-btn inline-flex items-center gap-1.5 border-amber-300/40 bg-amber-400/18 px-3.5 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-400/28 disabled:opacity-50"
                  >
                    <Unlink className="h-3.5 w-3.5" />
                    Unassign PC
                  </button>
                )}

                {confirmingDelete ? (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onDelete(record)}
                      disabled={isSaving}
                      className="inline-flex items-center gap-1.5 rounded-full border border-rose-200/60 bg-rose-500 px-3.5 py-2 text-xs font-bold text-white shadow-lg shadow-rose-500/35 transition hover:bg-rose-400 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Confirm Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingDelete(false)}
                      disabled={isSaving}
                      className="liquid-btn px-3 py-2 text-xs font-semibold text-white/80 disabled:opacity-50"
                    >
                      Keep
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmingDelete(true)}
                    disabled={isSaving}
                    title="Permanently delete this student record from the database for this batch and date"
                    className="liquid-btn inline-flex items-center gap-1.5 border-rose-300/40 bg-rose-500/18 px-3.5 py-2 text-xs font-semibold text-rose-100 hover:bg-rose-500/28 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Record
                  </button>
                )}
              </div>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isSaving}
                className="liquid-btn px-4 py-2 text-xs font-semibold text-white/80 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="liquid-btn-primary inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-slate-950 disabled:opacity-60"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="h-3.5 w-3.5" />
                    Save Record
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
