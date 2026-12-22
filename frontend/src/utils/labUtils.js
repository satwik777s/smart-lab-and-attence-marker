import { MAX_PCS, TOTAL_PCS, formatPcLabel } from '../api/labApi';

export const LOW_MARK_THRESHOLD = 5;

/**
 * Returns true when a student record currently has an assigned PC number (1..maxPcs).
 */
export function hasAssignedPc(record, maxPcs = MAX_PCS) {
  if (!record || record.pcNumber === null || record.pcNumber === undefined || record.pcNumber === '') {
    return false;
  }
  const num = Number(record.pcNumber);
  return Number.isInteger(num) && num >= 1 && num <= maxPcs;
}

/**
 * Computes active dashboard summary stats from records with an assigned PC.
 * Unassigned PC count is calculated against the active custom `totalPcs` limit.
 */
export function computeActiveSummary(students, totalPcs = TOTAL_PCS) {
  const activeRecords = Array.isArray(students)
    ? students.filter((s) => hasAssignedPc(s, MAX_PCS))
    : [];

  const totalStudents = activeRecords.length;
  let totalPresent = 0;
  let totalAbsent = 0;
  let totalLate = 0;
  let observationSum = 0;
  let vivaSum = 0;
  const assignedWithinLimitSet = new Set();

  for (const record of activeRecords) {
    if (record.status === 'Present') totalPresent += 1;
    else if (record.status === 'Absent') totalAbsent += 1;
    else if (record.status === 'Late') totalLate += 1;

    observationSum += Number(record.observationMarks) || 0;
    vivaSum += Number(record.vivaMarks) || 0;
    const pcNum = Number(record.pcNumber);
    if (pcNum >= 1 && pcNum <= totalPcs) {
      assignedWithinLimitSet.add(pcNum);
    }
  }

  const round2 = (n) => Math.round(n * 100) / 100;
  const attended = totalPresent + totalLate;

  return {
    totalStudents,
    totalPresent,
    totalAbsent,
    totalLate,
    attendanceRate: totalStudents > 0 ? round2((attended / totalStudents) * 100) : 0,
    averageObservationMarks: totalStudents > 0 ? round2(observationSum / totalStudents) : 0,
    averageVivaMarks: totalStudents > 0 ? round2(vivaSum / totalStudents) : 0,
    averageTotalMarks:
      totalStudents > 0 ? round2((observationSum + vivaSum) / totalStudents) : 0,
    totalPcs,
    assignedPcCount: assignedWithinLimitSet.size,
    unassignedPcCount: Math.max(0, totalPcs - assignedWithinLimitSet.size),
  };
}

/**
 * Computes alert flags for a student record.
 */
export function getStudentAlertFlags(record) {
  if (!record) {
    return {
      isAbsent: false,
      hasLowObs: false,
      hasLowViva: false,
      hasLowMarks: false,
      isFlagged: false,
    };
  }

  const obs = Number(record.observationMarks) || 0;
  const viva = Number(record.vivaMarks) || 0;
  const isAbsent = record.status === 'Absent';
  const hasLowObs = obs < LOW_MARK_THRESHOLD;
  const hasLowViva = viva < LOW_MARK_THRESHOLD;
  const hasLowMarks = hasLowObs || hasLowViva;

  return {
    isAbsent,
    hasLowObs,
    hasLowViva,
    hasLowMarks,
    isFlagged: isAbsent || hasLowMarks,
  };
}

/**
 * Summarizes alert counts for the currently assigned PC roster.
 */
export function computeAlertSummary(students) {
  const activeStudents = Array.isArray(students) ? students.filter((s) => hasAssignedPc(s)) : [];
  let flaggedCount = 0;
  let absentCount = 0;
  let lowMarksCount = 0;
  const absentRollNos = [];

  for (const student of activeStudents) {
    const flags = getStudentAlertFlags(student);
    if (flags.isFlagged) flaggedCount += 1;
    if (flags.isAbsent) {
      absentCount += 1;
      absentRollNos.push(student.rollNo);
    }
    if (flags.hasLowMarks) lowMarksCount += 1;
  }

  absentRollNos.sort((a, b) => a.localeCompare(b));

  return {
    flaggedCount,
    absentCount,
    lowMarksCount,
    absentRollNos,
  };
}

/**
 * Fisher-Yates shuffle returning unique random PC updates (1..totalPcs)
 * for all currently assigned students in the batch.
 */
export function buildShuffledPcUpdates(students, totalPcs = TOTAL_PCS) {
  const assignedStudents = students.filter((s) => hasAssignedPc(s, MAX_PCS));

  if (assignedStudents.length === 0 || assignedStudents.length > totalPcs) {
    return [];
  }

  const pool = Array.from({ length: totalPcs }, (_, idx) => idx + 1);
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  // Ensure at least one seat changes when shuffling 1..totalPcs if possible
  const updates = assignedStudents.map((student, idx) => ({
    id: student._id,
    pcNumber: pool[idx],
  }));

  if (
    assignedStudents.length > 0 &&
    updates.every((u, idx) => u.pcNumber === assignedStudents[idx].pcNumber)
  ) {
    if (assignedStudents.length > 1) {
      const temp = updates[0].pcNumber;
      updates[0].pcNumber = updates[1].pcNumber;
      updates[1].pcNumber = temp;
    } else if (totalPcs > 1) {
      updates[0].pcNumber = pool[1];
    }
  }

  return updates;
}

function escapeCsvCell(value) {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Builds a clean CSV string for the current batch and date.
 */
export function buildCsvReport(students, batch, date) {
  const headers = [
    'PC Number',
    'Roll No',
    'Student Name',
    'Batch',
    'Status',
    'Observation Marks',
    'Viva Marks',
    'Total /20',
    'Date',
  ];

  const sorted = [...students].sort((a, b) => {
    const aAssigned = typeof a.pcNumber === 'number';
    const bAssigned = typeof b.pcNumber === 'number';
    if (aAssigned && bAssigned) return a.pcNumber - b.pcNumber;
    if (aAssigned) return -1;
    if (bAssigned) return 1;
    return String(a.rollNo || '').localeCompare(String(b.rollNo || ''));
  });

  const rows = sorted.map((student) => {
    const obs = Number(student.observationMarks) || 0;
    const viva = Number(student.vivaMarks) || 0;
    const total = Math.round((obs + viva) * 100) / 100;
    const pcLabel =
      typeof student.pcNumber === 'number' ? formatPcLabel(student.pcNumber) : 'Unassigned';

    return [
      pcLabel,
      student.rollNo || '',
      student.studentName || '',
      student.batch || batch,
      student.status || 'Absent',
      obs,
      viva,
      total,
      date,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [headers.map(escapeCsvCell).join(','), ...rows].join('\r\n');
}

export function downloadCsvReport(students, batch, date) {
  const csvContent = buildCsvReport(students, batch, date);
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const slugBatch = batch.toLowerCase().replace(/\s+/g, '-');
  const filename = `smart-lab-report-${slugBatch}-${date}.csv`;

  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return filename;
}

/**
 * Formats a concise WhatsApp-friendly daily summary report.
 */
export function buildWhatsAppSummary({
  students,
  summary,
  batch,
  date,
  totalPcs = TOTAL_PCS,
}) {
  const alerts = computeAlertSummary(students);
  const present = summary?.totalPresent ?? students.filter((s) => s.status === 'Present').length;
  const absent = summary?.totalAbsent ?? alerts.absentCount;
  const late = summary?.totalLate ?? students.filter((s) => s.status === 'Late').length;
  const totalStudents = summary?.totalStudents ?? students.length;
  const avgTotal = summary?.averageTotalMarks ?? 0;
  const unassignedPcs =
    summary?.unassignedPcCount ??
    Math.max(0, totalPcs - students.filter((s) => s.pcNumber && s.pcNumber <= totalPcs).length);
  const absentList =
    alerts.absentRollNos.length > 0 ? alerts.absentRollNos.join(', ') : 'None';

  return [
    `*Smart Lab Daily Report*`,
    `Date: ${date}`,
    `Batch: ${batch}`,
    ``,
    `*Attendance Summary*`,
    `• Total Students: ${totalStudents}`,
    `• Present: ${present}`,
    `• Absent: ${absent}`,
    `• Late: ${late}`,
    `• Unassigned PCs: ${unassignedPcs}/${totalPcs}`,
    ``,
    `*Alerts & Performance*`,
    `• Absent Roll Nos: ${absentList}`,
    `• Low Marks (<${LOW_MARK_THRESHOLD} Obs/Viva): ${alerts.lowMarksCount}`,
    `• Avg Total Score: ${avgTotal}/20`,
  ].join('\n');
}

export async function copyTextToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.left = '-9999px';
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand('copy');
  document.body.removeChild(textarea);

  if (!ok) {
    throw new Error('Clipboard copy was blocked by the browser.');
  }
}

/**
 * Returns the top N active performers (assigned PC & non-Absent) sorted by Total Marks (Obs + Viva),
 * then Viva Marks, Observation Marks, and Roll No.
 */
export function getTopPerformers(students, limit = 3) {
  if (!Array.isArray(students) || students.length === 0) {
    return [];
  }

  return [...students]
    .filter((student) => hasAssignedPc(student) && student.status !== 'Absent')
    .map((student) => {
      const obs = Number(student.observationMarks) || 0;
      const viva = Number(student.vivaMarks) || 0;
      const total = Math.round((obs + viva) * 100) / 100;
      return {
        _id: student._id,
        rollNo: student.rollNo,
        studentName: student.studentName,
        pcNumber: student.pcNumber,
        status: student.status,
        obs,
        viva,
        total,
      };
    })
    .sort((a, b) => {
      if (b.total !== a.total) return b.total - a.total;
      if (b.viva !== a.viva) return b.viva - a.viva;
      if (b.obs !== a.obs) return b.obs - a.obs;
      return String(a.rollNo || '').localeCompare(String(b.rollNo || ''));
    })
    .slice(0, limit);
}

/**
 * Computes exact percentage breakdown for Present, Absent, and Late
 * strictly from records with an assigned PC.
 */
export function getAttendanceBreakdown(students, summary) {
  const activeStudents = Array.isArray(students) ? students.filter((s) => hasAssignedPc(s)) : [];
  const present =
    summary?.totalPresent ?? activeStudents.filter((s) => s.status === 'Present').length;
  const absent =
    summary?.totalAbsent ?? activeStudents.filter((s) => s.status === 'Absent').length;
  const late =
    summary?.totalLate ?? activeStudents.filter((s) => s.status === 'Late').length;
  const total = present + absent + late;

  const pct = (count) => (total > 0 ? Math.round((count / total) * 1000) / 10 : 0);

  return {
    total,
    present,
    absent,
    late,
    presentPct: pct(present),
    absentPct: pct(absent),
    latePct: pct(late),
  };
}
