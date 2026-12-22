import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Calculator,
  FileSpreadsheet,
  MessageSquareShare,
  Monitor,
  RefreshCw,
  UserMinus,
  X,
} from 'lucide-react';
import {
  API_BASE_URL,
  DEFAULT_TOTAL_PCS,
  MAX_PCS,
  MIN_PCS,
  bulkUpdateStudents,
  checkHealth,
  copyPreviousLab,
  deleteStudent,
  fetchRecentSessions,
  fetchStudents,
  fetchSummary,
  formatPcLabel,
  getTodayDateKey,
  markAllPresent,
  savePcAssignment,
  syncSessionTotalPcs,
  unassignStudentPc,
} from './api/labApi';
import {
  buildShuffledPcUpdates,
  buildWhatsAppSummary,
  computeActiveSummary,
  computeAlertSummary,
  copyTextToClipboard,
  hasAssignedPc,
} from './utils/labUtils';
import { downloadExcelReport } from './utils/excelExport';
import HeaderBar from './components/HeaderBar';
import StatsStrip from './components/StatsStrip';
import AlertStrip from './components/AlertStrip';
import AnalyticsPanel from './components/AnalyticsPanel';
import LabProgressHeatmap from './components/LabProgressHeatmap';
import PcGrid from './components/PcGrid';
import QuickActionModal from './components/QuickActionModal';
import Toast from './components/Toast';
import FacultyLogin from './components/FacultyLogin';
import WelcomeOverlay from './components/WelcomeOverlay';
import FloatingCalculator from './components/FloatingCalculator';
import QrCheckinModal from './components/QrCheckinModal';
import TeamInnovexaFooter from './components/TeamInnovexaFooter';

const FACULTY_SESSION_KEY = 'smart_lab_faculty_session';
const LAB_NAME_STORAGE_KEY = 'smart_lab_name';
const BATCH_PCS_STORAGE_KEY = 'smart_lab_batch_pcs';

function readStoredBatchPcs() {
  const defaults = { 'Batch 1': DEFAULT_TOTAL_PCS, 'Batch 2': DEFAULT_TOTAL_PCS };
  try {
    const raw = window.localStorage.getItem(BATCH_PCS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    const normalize = (val) => {
      const n = Number(val);
      return Number.isInteger(n) && n >= MIN_PCS && n <= MAX_PCS ? n : DEFAULT_TOTAL_PCS;
    };
    return {
      'Batch 1': normalize(parsed?.['Batch 1']),
      'Batch 2': normalize(parsed?.['Batch 2']),
    };
  } catch {
    return defaults;
  }
}

function readStoredLabName() {
  try {
    return window.localStorage.getItem(LAB_NAME_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function readStoredFacultySession() {
  try {
    const raw = window.localStorage.getItem(FACULTY_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.name === 'string' && parsed.name.trim()) {
      return { name: parsed.name.trim(), loggedInAt: parsed.loggedInAt || null };
    }
    return null;
  } catch {
    return null;
  }
}

export default function App() {
  const [facultySession, setFacultySession] = useState(readStoredFacultySession);
  const [welcomeState, setWelcomeState] = useState({
    visible: false,
    isLeaving: false,
    name: '',
  });
  const welcomeTimersRef = useRef([]);

  const [batch, setBatch] = useState('Batch 1');
  const [batchPcs, setBatchPcs] = useState(readStoredBatchPcs);
  const totalPcs = batchPcs[batch] ?? DEFAULT_TOTAL_PCS;
  const [labName, setLabName] = useState(readStoredLabName);
  const [date, setDate] = useState(getTodayDateKey);
  const [students, setStudents] = useState([]);
  const [summary, setSummary] = useState(null);
  const [recentSessions, setRecentSessions] = useState([]);
  const [isOnline, setIsOnline] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isShuffling, setIsShuffling] = useState(false);
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const [isCopyingPrevious, setIsCopyingPrevious] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [statusFilter, setStatusFilter] = useState('All');
  const [showFlaggedOnly, setShowFlaggedOnly] = useState(false);
  const [showAnalytics, setShowAnalytics] = useState(true);
  const [showCalculator, setShowCalculator] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [copyOverwritePrompt, setCopyOverwritePrompt] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Quick-action modal state
  const [modalState, setModalState] = useState({
    isOpen: false,
    pcNumber: null,
    record: null,
  });
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [modalError, setModalError] = useState('');

  // Toast notifications
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);
  const requestSeqRef = useRef(0);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 3500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      for (const timer of welcomeTimersRef.current) {
        clearTimeout(timer);
      }
    };
  }, []);

  const handleLoginSuccess = useCallback((name) => {
    const session = { name, loggedInAt: new Date().toISOString() };
    try {
      window.localStorage.setItem(FACULTY_SESSION_KEY, JSON.stringify(session));
    } catch {
      // Ignore storage quota errors so demo login still succeeds
    }

    for (const timer of welcomeTimersRef.current) {
      clearTimeout(timer);
    }
    welcomeTimersRef.current = [];

    setFacultySession(session);
    setWelcomeState({ visible: true, isLeaving: false, name });

    const fadeTimer = setTimeout(() => {
      setWelcomeState((prev) => ({ ...prev, isLeaving: true }));
    }, 1800);

    const hideTimer = setTimeout(() => {
      setWelcomeState({ visible: false, isLeaving: false, name: '' });
    }, 2300);

    welcomeTimersRef.current = [fadeTimer, hideTimer];
  }, []);

  const handleLogout = useCallback(() => {
    try {
      window.localStorage.removeItem(FACULTY_SESSION_KEY);
    } catch {
      // Ignore storage errors
    }
    for (const timer of welcomeTimersRef.current) {
      clearTimeout(timer);
    }
    welcomeTimersRef.current = [];
    setWelcomeState({ visible: false, isLeaving: false, name: '' });
    setModalState({ isOpen: false, pcNumber: null, record: null });
    setShowCalculator(false);
    setShowQrModal(false);
    setCopyOverwritePrompt(null);
    setFacultySession(null);
    setToast(null);
  }, []);

  const loadLabData = useCallback(
    async (targetBatch, targetDate, { silent = false } = {}) => {
      const seq = ++requestSeqRef.current;
      if (silent) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setLoadError('');

      try {
        const [healthOk, studentsRes, summaryRes, sessionsRes] = await Promise.all([
          checkHealth().catch(() => false),
          fetchStudents(targetBatch, targetDate),
          fetchSummary(targetDate, targetBatch),
          fetchRecentSessions(targetBatch).catch(() => ({ sessions: [] })),
        ]);

        if (seq !== requestSeqRef.current) return;

        setIsOnline(healthOk);
        setStudents(Array.isArray(studentsRes?.students) ? studentsRes.students : []);
        setSummary(summaryRes || null);
        setRecentSessions(Array.isArray(sessionsRes?.sessions) ? sessionsRes.sessions : []);
      } catch (err) {
        if (seq !== requestSeqRef.current) return;
        setIsOnline(err.isNetworkError ? false : true);
        setLoadError(err.message || 'Failed to load lab data.');
      } finally {
        if (seq === requestSeqRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    if (!facultySession) return;
    setShowFlaggedOnly(false);
    loadLabData(batch, date);
  }, [facultySession, batch, date, loadLabData]);

  const assignedStudents = useMemo(
    () => students.filter((s) => hasAssignedPc(s, MAX_PCS)),
    [students]
  );

  const overflowStudents = useMemo(
    () =>
      assignedStudents
        .filter((s) => Number(s.pcNumber) > totalPcs)
        .sort((a, b) => Number(a.pcNumber) - Number(b.pcNumber)),
    [assignedStudents, totalPcs]
  );

  const unassignedStudents = useMemo(
    () => students.filter((s) => !hasAssignedPc(s, MAX_PCS)),
    [students]
  );

  const assignedCount = assignedStudents.length;

  const activeSummary = useMemo(
    () => computeActiveSummary(assignedStudents, totalPcs),
    [assignedStudents, totalPcs]
  );

  const alertSummary = useMemo(
    () => computeAlertSummary(assignedStudents),
    [assignedStudents]
  );

  const firstFreePc = useMemo(() => {
    const used = new Set(
      students
        .map((s) => s.pcNumber)
        .filter((pc) => typeof pc === 'number' && pc >= 1 && pc <= totalPcs)
    );
    for (let pc = 1; pc <= totalPcs; pc += 1) {
      if (!used.has(pc)) return pc;
    }
    return 1;
  }, [students, totalPcs]);

  const handleOpenPcModal = useCallback((pcNumber, record = null) => {
    setModalError('');
    setModalState({ isOpen: true, pcNumber, record });
  }, []);

  const handleCloseModal = useCallback(() => {
    if (isSaving) return;
    setModalError('');
    setModalState({ isOpen: false, pcNumber: null, record: null });
  }, [isSaving]);

  const handleSaveRecord = useCallback(
    async (formData) => {
      if (!modalState.pcNumber) return;
      setIsSaving(true);
      setModalError('');

      try {
        const result = await savePcAssignment({
          pcNumber: modalState.pcNumber,
          date,
          existingRecord: modalState.record,
          formData,
        });

        const pcLabel = formatPcLabel(modalState.pcNumber);
        setModalState({ isOpen: false, pcNumber: null, record: null });

        if (result.batch !== batch) {
          setBatch(result.batch);
        } else {
          await loadLabData(batch, date, { silent: true });
        }

        showToast(
          `${pcLabel} ${result.action === 'created' ? 'assigned to' : 'updated for'} ${formData.studentName.trim()} (${formData.rollNo.trim().toUpperCase()}).`
        );
      } catch (err) {
        setModalError(err.message || 'Failed to save record.');
      } finally {
        setIsSaving(false);
      }
    },
    [modalState, date, batch, loadLabData, showToast]
  );

  const handleUnassignPc = useCallback(
    async (record) => {
      setIsSaving(true);
      setModalError('');

      try {
        const pcLabel = formatPcLabel(record.pcNumber);
        await unassignStudentPc(record._id);
        setModalState({ isOpen: false, pcNumber: null, record: null });
        await loadLabData(batch, date, { silent: true });
        showToast(
          `${pcLabel} unassigned from ${record.studentName} (kept in roster as Absent).`
        );
      } catch (err) {
        setModalError(err.message || 'Failed to unassign PC.');
      } finally {
        setIsSaving(false);
      }
    },
    [batch, date, loadLabData, showToast]
  );

  const handleDeleteRecord = useCallback(
    async (record, { fromModal = false } = {}) => {
      if (fromModal) {
        setIsSaving(true);
        setModalError('');
      } else {
        setDeletingId(record._id);
      }

      try {
        await deleteStudent(record._id);
        if (fromModal) {
          setModalState({ isOpen: false, pcNumber: null, record: null });
        }
        await loadLabData(batch, date, { silent: true });
        showToast(`Deleted ${record.studentName} (${record.rollNo}) from ${batch}.`);
      } catch (err) {
        if (fromModal) {
          setModalError(err.message || 'Failed to delete student record.');
        } else {
          showToast(err.message || 'Failed to delete student record.', 'error');
        }
      } finally {
        if (fromModal) {
          setIsSaving(false);
        } else {
          setDeletingId(null);
        }
      }
    },
    [batch, date, loadLabData, showToast]
  );

  const handleApplyTotalPcs = useCallback(
    async (nextCount) => {
      if (nextCount === null) {
        showToast(`Enter a whole number between ${MIN_PCS} and ${MAX_PCS} PCs.`, 'error');
        return;
      }

      const updatedMap = { ...batchPcs, [batch]: nextCount };
      setBatchPcs(updatedMap);
      try {
        window.localStorage.setItem(BATCH_PCS_STORAGE_KEY, JSON.stringify(updatedMap));
      } catch {
        // Ignore storage errors
      }

      // Best-effort sync to backend session so QR self check-in respects the custom limit immediately
      try {
        await syncSessionTotalPcs(batch, date, nextCount);
      } catch {
        // Keep local UI responsive even if backend sync fails momentarily
      }

      const aboveCount = students.filter(
        (s) => typeof s.pcNumber === 'number' && s.pcNumber > nextCount
      ).length;

      if (aboveCount > 0) {
        showToast(
          `${batch} set to ${nextCount} PCs. ${aboveCount} student(s) above ${formatPcLabel(nextCount)} are kept safe below the grid.`,
          'error'
        );
      } else {
        showToast(`${batch} capacity updated to ${nextCount} PCs (PC-01 to ${formatPcLabel(nextCount)}).`);
      }
    },
    [batchPcs, batch, date, students, showToast]
  );

  const handleShuffleSeats = useCallback(async () => {
    if (assignedStudents.length === 0) {
      showToast(`No assigned students to shuffle in ${batch}.`, 'error');
      return;
    }
    if (assignedStudents.length > totalPcs) {
      showToast(
        `Cannot shuffle ${assignedStudents.length} students into ${totalPcs} PCs. Increase PC count first.`,
        'error'
      );
      return;
    }

    const updates = buildShuffledPcUpdates(students, totalPcs);
    if (updates.length === 0) {
      showToast(`No assigned students to shuffle in ${batch}.`, 'error');
      return;
    }

    setIsShuffling(true);
    try {
      await bulkUpdateStudents(updates);
      await loadLabData(batch, date, { silent: true });
      showToast(
        `Shuffled ${updates.length} ${updates.length === 1 ? 'student' : 'students'} across PC-01 to ${formatPcLabel(totalPcs)}.`
      );
    } catch (err) {
      showToast(err.message || 'Failed to shuffle seats.', 'error');
    } finally {
      setIsShuffling(false);
    }
  }, [students, assignedStudents.length, totalPcs, batch, date, loadLabData, showToast]);

  const handleLabNameChange = useCallback((value) => {
    setLabName(value);
    try {
      window.localStorage.setItem(LAB_NAME_STORAGE_KEY, value);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const handleExportExcel = useCallback(() => {
    if (assignedStudents.length === 0) {
      showToast(`No assigned student records to export for ${batch} on ${date}.`, 'error');
      return;
    }
    try {
      const filename = downloadExcelReport({
        students: assignedStudents,
        facultyName: facultySession?.name || 'Faculty',
        labName,
        batch,
        date,
      });
      showToast(`Exported ${filename}`);
    } catch (err) {
      showToast(err.message || 'Failed to export Excel report.', 'error');
    }
  }, [assignedStudents, facultySession, labName, batch, date, showToast]);

  const handleCopyWhatsAppSummary = useCallback(async () => {
    try {
      const reportText = buildWhatsAppSummary({
        students: assignedStudents,
        summary: activeSummary,
        batch,
        date,
        totalPcs,
      });
      await copyTextToClipboard(reportText);
      showToast('WhatsApp daily summary copied to clipboard!');
    } catch (err) {
      showToast(err.message || 'Failed to copy WhatsApp summary.', 'error');
    }
  }, [assignedStudents, activeSummary, batch, date, totalPcs, showToast]);

  const handleMarkAllPresent = useCallback(async () => {
    if (assignedCount === 0) {
      showToast(`No assigned students to mark present in ${batch}.`, 'error');
      return;
    }

    setIsMarkingAll(true);
    try {
      const res = await markAllPresent(batch, date);
      await loadLabData(batch, date, { silent: true });
      showToast(
        `Marked ${res?.matchedCount ?? assignedCount} assigned students Present in ${batch}.`
      );
    } catch (err) {
      showToast(err.message || 'Failed to mark all students present.', 'error');
    } finally {
      setIsMarkingAll(false);
    }
  }, [assignedCount, batch, date, loadLabData, showToast]);

  const executeCopyPreviousLab = useCallback(
    async ({ overwrite = false } = {}) => {
      setIsCopyingPrevious(true);
      setCopyOverwritePrompt(null);
      try {
        const res = await copyPreviousLab(batch, date, { overwrite });
        await loadLabData(batch, date, { silent: true });
        showToast(
          `Copied ${res.copiedCount} students from ${res.sourceDate} into ${batch} (${date}) as Present.`
        );
      } catch (err) {
        if (err.status === 409 && err.data?.requiresConfirmation) {
          setCopyOverwritePrompt({ existingCount: err.data.existingCount });
          return;
        }
        showToast(err.message || 'Failed to copy previous lab roster.', 'error');
      } finally {
        setIsCopyingPrevious(false);
      }
    },
    [batch, date, loadLabData, showToast]
  );

  if (!facultySession) {
    return <FacultyLogin onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <>
      {welcomeState.visible && (
        <WelcomeOverlay
          facultyName={welcomeState.name}
          isLeaving={welcomeState.isLeaving}
        />
      )}

      <div className="animate-dashboard-in min-h-screen pt-3 text-white">
        <HeaderBar
          facultyName={facultySession.name}
          onLogout={handleLogout}
          labName={labName}
          onLabNameChange={handleLabNameChange}
          batch={batch}
          onBatchChange={setBatch}
          totalPcs={totalPcs}
          onApplyTotalPcs={handleApplyTotalPcs}
          date={date}
          onDateChange={setDate}
          summary={activeSummary}
          isOnline={isOnline}
          isRefreshing={isRefreshing || isLoading}
          isShuffling={isShuffling}
          isMarkingAll={isMarkingAll}
          isCopyingPrevious={isCopyingPrevious}
          canShuffle={assignedCount > 0}
          onOpenQrCheckin={() => setShowQrModal(true)}
          onMarkAllPresent={handleMarkAllPresent}
          onCopyPreviousLab={() => executeCopyPreviousLab({ overwrite: false })}
          onShuffleSeats={handleShuffleSeats}
          onRefresh={() => loadLabData(batch, date, { silent: true })}
        />

      <main className="mx-auto max-w-[1440px] space-y-5 px-3 py-5 sm:px-5 lg:px-6">
        {/* Error / Offline Banner */}
        {loadError && (
          <div className="liquid-tint-rose flex flex-col gap-3 rounded-[22px] p-4 text-sm text-rose-100 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-200" />
              <div>
                <p className="font-semibold text-white">Could not sync with backend</p>
                <p className="mt-0.5 text-xs text-rose-100/80">{loadError}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => loadLabData(batch, date)}
              className="liquid-btn inline-flex shrink-0 items-center justify-center gap-1.5 border-rose-200/45 bg-rose-500/25 px-4 py-2 text-xs font-semibold text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </button>
          </div>
        )}

        {/* Averages + Filters + Search */}
        <StatsStrip
          summary={activeSummary}
          totalPcs={totalPcs}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          studentsCount={assignedCount}
        />

        {/* Live PC Health & Low Performance Alert Strip */}
        <AlertStrip
          alertSummary={alertSummary}
          showFlaggedOnly={showFlaggedOnly}
          onToggleFlaggedOnly={() => setShowFlaggedOnly((prev) => !prev)}
        />

        {/* Grid Header, Quick Exports & Legend */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="flex items-center gap-2">
              <Monitor className="h-4 w-4 text-cyan-300" />
              <h2 className="text-sm font-bold text-white">
                Lab Floor Map — {batch}{' '}
                <span className="font-normal text-white/55">
                  (Click any PC to assign or edit)
                </span>
              </h2>
            </div>

            <div className="liquid-pill flex flex-wrap items-center gap-3 px-3 py-1 text-[11px] font-medium text-white/75">
              <LegendDot color="bg-emerald-300 shadow-[0_0_8px_rgba(52,211,153,0.85)]" label="Present" />
              <LegendDot color="bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.85)]" label="Absent" />
              <LegendDot color="bg-amber-300 shadow-[0_0_8px_rgba(251,191,36,0.85)]" label="Late" />
              <LegendDot color="bg-white/40" label="Available" />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCalculator((prev) => !prev)}
              aria-expanded={showCalculator}
              title="Open floating Lab Calculator (Quick Calc & Marks Calc)"
              className={`liquid-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold ${
                showCalculator
                  ? 'border-cyan-300/60 bg-cyan-400/25 text-white'
                  : 'text-white/90'
              }`}
            >
              <Calculator className="h-3.5 w-3.5 text-cyan-300" />
              Calculator
            </button>

            <button
              type="button"
              onClick={() => setShowAnalytics((prev) => !prev)}
              aria-expanded={showAnalytics}
              title="Toggle Marks Analytics & Attendance Breakdown"
              className={`liquid-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold ${
                showAnalytics
                  ? 'border-violet-300/55 bg-violet-400/25 text-white'
                  : 'text-white/90'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5 text-violet-300" />
              Analytics
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={isLoading || assignedStudents.length === 0}
              title="Download formatted Excel (.xlsx) report with dynamic formulas & summary"
              className="liquid-btn inline-flex items-center gap-1.5 border-cyan-300/35 bg-cyan-400/14 px-3.5 py-1.5 text-xs font-semibold text-cyan-100 hover:bg-cyan-400/24 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-cyan-200" />
              Export Excel
            </button>

            <button
              type="button"
              onClick={handleCopyWhatsAppSummary}
              disabled={isLoading}
              title="Copy formatted WhatsApp daily summary to clipboard"
              className="liquid-btn inline-flex items-center gap-1.5 border-emerald-300/40 bg-emerald-400/15 px-3.5 py-1.5 text-xs font-semibold text-emerald-100 hover:bg-emerald-400/25 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <MessageSquareShare className="h-3.5 w-3.5 text-emerald-200" />
              WhatsApp Summary
            </button>
          </div>
        </div>

        {/* Toggleable Marks Analytics Section */}
        {showAnalytics && (
          <AnalyticsPanel students={assignedStudents} summary={activeSummary} />
        )}

        {/* Lab Progress & PC Utilization Heatmap */}
        <LabProgressHeatmap
          students={students}
          totalPcs={totalPcs}
          recentSessions={recentSessions}
          activeDate={date}
          onSelectDate={setDate}
          onSelectPc={handleOpenPcModal}
        />

        {/* Safe Preserved Records Above Current PC Limit */}
        {overflowStudents.length > 0 && (
          <section className="liquid-tint-amber rounded-[22px] p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center gap-2 text-xs font-semibold text-amber-100">
              <AlertTriangle className="h-4 w-4 text-amber-200" />
              Assigned Above Current Limit ({overflowStudents.length})
              <span className="font-normal text-amber-100/75">
                — Kept safe while {batch} shows PC-01 to {formatPcLabel(totalPcs)}. Click any record to view or reassign.
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {overflowStudents.map((student) => (
                <button
                  key={student._id}
                  type="button"
                  onClick={() => handleOpenPcModal(student.pcNumber, student)}
                  className="liquid-btn inline-flex items-center gap-2 border-amber-200/40 bg-amber-400/15 px-3.5 py-1.5 text-xs text-white"
                >
                  <span className="font-mono font-bold text-amber-200 tabular-nums">
                    {formatPcLabel(student.pcNumber)}
                  </span>
                  <span className="font-mono text-cyan-200 tabular-nums">{student.rollNo}</span>
                  <span className="font-medium">{student.studentName}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Interactive Dynamic PC Visual Grid */}
        <PcGrid
          students={students}
          totalPcs={totalPcs}
          statusFilter={statusFilter}
          showFlaggedOnly={showFlaggedOnly}
          searchQuery={searchQuery}
          isLoading={isLoading}
          onSelectPc={handleOpenPcModal}
        />

        {/* Unassigned Roster Chips (if any students have pcNumber === null) */}
        {unassignedStudents.length > 0 && (
          <section className="liquid-glass rounded-[22px] p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center gap-2 text-xs font-semibold text-white/85">
              <UserMinus className="h-4 w-4 text-amber-300" />
              Students Without an Assigned PC ({unassignedStudents.length})
              <span className="font-normal text-white/55">
                — Click to assign to next free station ({formatPcLabel(firstFreePc)})
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {unassignedStudents.map((student) => (
                <div
                  key={student._id}
                  className="liquid-pill inline-flex items-center overflow-hidden transition-all duration-200 ease-spring hover:-translate-y-0.5 hover:border-white/35"
                >
                  <button
                    type="button"
                    onClick={() => handleOpenPcModal(firstFreePc, student)}
                    title={`Click to assign ${student.studentName} to ${formatPcLabel(firstFreePc)}`}
                    className="inline-flex items-center gap-2 px-3.5 py-1.5 text-xs transition hover:bg-white/10"
                  >
                    <span className="font-mono font-semibold text-cyan-200 tabular-nums">
                      {student.rollNo}
                    </span>
                    <span className="font-medium text-white">{student.studentName}</span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                        student.status === 'Present'
                          ? 'border-emerald-300/35 bg-emerald-400/20 text-emerald-100'
                          : student.status === 'Late'
                          ? 'border-amber-300/35 bg-amber-400/20 text-amber-100'
                          : 'border-rose-300/35 bg-rose-500/20 text-rose-100'
                      }`}
                    >
                      {student.status}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteRecord(student, { fromModal: false })}
                    disabled={deletingId === student._id}
                    title={`Remove ${student.studentName} from this batch/date`}
                    aria-label={`Remove ${student.studentName}`}
                    className="inline-flex items-center gap-1 self-stretch border-l border-white/15 px-3 text-[11px] font-semibold text-rose-200 transition hover:bg-rose-500/25 hover:text-white disabled:opacity-40"
                  >
                    <X className="h-3 w-3" />
                    {deletingId === student._id ? '...' : 'Remove'}
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Footer */}
        <div className="pt-2 pb-4">
          <TeamInnovexaFooter apiUrl={API_BASE_URL} />
        </div>
      </main>
      </div>

      <QuickActionModal
        isOpen={modalState.isOpen}
        pcNumber={modalState.pcNumber}
        record={modalState.record}
        defaultBatch={batch}
        date={date}
        isSaving={isSaving}
        errorMessage={modalError}
        onClose={handleCloseModal}
        onSave={handleSaveRecord}
        onUnassign={handleUnassignPc}
        onDelete={(rec) => handleDeleteRecord(rec, { fromModal: true })}
      />

      <FloatingCalculator
        isOpen={showCalculator}
        onClose={() => setShowCalculator(false)}
        suspendEscape={modalState.isOpen || showQrModal || Boolean(copyOverwritePrompt)}
      />

      <QrCheckinModal
        isOpen={showQrModal}
        batch={batch}
        date={date}
        totalPcs={totalPcs}
        onClose={() => {
          setShowQrModal(false);
          loadLabData(batch, date, { silent: true });
        }}
        onNotify={showToast}
      />

      {copyOverwritePrompt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-md"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isCopyingPrevious) {
              setCopyOverwritePrompt(null);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="liquid-glass-strong animate-modal-in w-full max-w-sm rounded-[28px] border-amber-300/35 p-6"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-400/20 ring-1 ring-amber-300/40">
                <AlertTriangle className="h-5 w-5 text-amber-200" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-white">Overwrite Today&apos;s Roster?</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-white/75">
                  <strong className="text-white">{batch}</strong> on{' '}
                  <span className="font-mono text-cyan-200 tabular-nums">{date}</span> already has{' '}
                  <strong className="text-white">{copyOverwritePrompt.existingCount}</strong> record(s). Replacing them
                  will clone the latest previous lab roster with marks reset to 0.
                </p>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCopyOverwritePrompt(null)}
                disabled={isCopyingPrevious}
                className="liquid-btn px-4 py-2 text-xs font-semibold text-white/80 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => executeCopyPreviousLab({ overwrite: true })}
                disabled={isCopyingPrevious}
                className="rounded-full border border-amber-200/60 bg-gradient-to-r from-amber-400 to-orange-400 px-4 py-2 text-xs font-bold text-slate-950 shadow-lg shadow-amber-500/30 transition hover:brightness-110 disabled:opacity-50"
              >
                {isCopyingPrevious ? 'Replacing...' : 'Overwrite & Copy'}
              </button>
            </div>
          </div>
        </div>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </>
  );
}

function LegendDot({ color, label }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`h-2 w-2 rounded-full ${color}`} />
      {label}
    </span>
  );
}
