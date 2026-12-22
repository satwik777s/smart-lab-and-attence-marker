import * as XLSX from 'xlsx';
import { formatPcLabel } from '../api/labApi';
import { hasAssignedPc } from './labUtils';

function sanitizeFilenamePart(value, fallback = 'Report') {
  const cleaned = String(value || '')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || fallback;
}

function getRemark(student, total) {
  if (student.status === 'Absent' || total < 10) {
    return 'Needs Attention';
  }
  return 'Good';
}

function setCell(ws, ref, cell) {
  ws[ref] = cell;
}

/**
 * Generates and downloads a formatted Excel (.xlsx) lab report with header metadata,
 * dynamic Excel formulas for Totals & Class Averages, auto-filled Remarks, and sized columns.
 */
export function downloadExcelReport({ students, facultyName, labName, batch, date }) {
  const resolvedLabName = (labName || '').trim() || 'Computer Lab';
  const resolvedFacultyName = (facultyName || '').trim() || 'Faculty';

  const activeStudents = (Array.isArray(students) ? students : [])
    .filter((s) => hasAssignedPc(s))
    .sort((a, b) => {
      const pcDiff = Number(a.pcNumber) - Number(b.pcNumber);
      if (pcDiff !== 0) return pcDiff;
      return String(a.rollNo || '').localeCompare(String(b.rollNo || ''));
    });

  // Rows 1-4: Metadata headers, Row 5: Blank separator, Row 6: Table headers
  const sheetRows = [
    ['Smart Lab Attendance & Marks Report'],
    [`Faculty Name: ${resolvedFacultyName}`],
    [`Lab Name: ${resolvedLabName}`],
    [`Batch: ${batch} | Date: ${date}`],
    [],
    [
      'S.No',
      'PC Number',
      'Roll No',
      'Student Name',
      'Status',
      'Observation (/10)',
      'Viva (/10)',
      'Total (/20)',
      'Remarks',
    ],
  ];

  const firstDataRow = 7;
  let obsSum = 0;
  let vivaSum = 0;
  let presentCount = 0;
  let absentCount = 0;
  let lateCount = 0;

  activeStudents.forEach((student, idx) => {
    const obs = Number(student.observationMarks) || 0;
    const viva = Number(student.vivaMarks) || 0;
    const total = Math.round((obs + viva) * 100) / 100;
    const remark = getRemark(student, total);

    obsSum += obs;
    vivaSum += viva;
    if (student.status === 'Present') presentCount += 1;
    else if (student.status === 'Absent') absentCount += 1;
    else if (student.status === 'Late') lateCount += 1;

    sheetRows.push([
      idx + 1,
      formatPcLabel(student.pcNumber),
      student.rollNo || '',
      student.studentName || '',
      student.status || 'Absent',
      obs,
      viva,
      total, // replaced with dynamic formula below
      remark,
    ]);
  });

  const ws = XLSX.utils.aoa_to_sheet(sheetRows);
  const lastDataRow = firstDataRow + activeStudents.length - 1;

  // Apply dynamic Total (/20) formulas =F<row>+G<row> with cached numeric values
  activeStudents.forEach((student, idx) => {
    const rowNum = firstDataRow + idx;
    const obs = Number(student.observationMarks) || 0;
    const viva = Number(student.vivaMarks) || 0;
    const total = Math.round((obs + viva) * 100) / 100;
    setCell(ws, `H${rowNum}`, {
      t: 'n',
      f: `F${rowNum}+G${rowNum}`,
      v: total,
      z: '0.##',
    });
  });

  // Format numeric observation & viva marks cleanly
  for (let rowNum = firstDataRow; rowNum <= lastDataRow; rowNum += 1) {
    if (ws[`F${rowNum}`]) ws[`F${rowNum}`].z = '0.##';
    if (ws[`G${rowNum}`]) ws[`G${rowNum}`].z = '0.##';
  }

  // Summary footer section
  const totalStudents = activeStudents.length;
  const avgObs = totalStudents > 0 ? Math.round((obsSum / totalStudents) * 100) / 100 : 0;
  const avgViva = totalStudents > 0 ? Math.round((vivaSum / totalStudents) * 100) / 100 : 0;
  const avgTotal =
    totalStudents > 0 ? Math.round(((obsSum + vivaSum) / totalStudents) * 100) / 100 : 0;

  const summaryStartRow = (totalStudents > 0 ? lastDataRow : firstDataRow - 1) + 2;

  setCell(ws, `A${summaryStartRow}`, { t: 's', v: 'Summary Statistics' });

  const summaryEntries = [
    {
      label: 'Total Students',
      formula: totalStudents > 0 ? `COUNTA(C${firstDataRow}:C${lastDataRow})` : null,
      value: totalStudents,
      format: '0',
    },
    {
      label: 'Present Count',
      formula: totalStudents > 0 ? `COUNTIF(E${firstDataRow}:E${lastDataRow},"Present")` : null,
      value: presentCount,
      format: '0',
    },
    {
      label: 'Absent Count',
      formula: totalStudents > 0 ? `COUNTIF(E${firstDataRow}:E${lastDataRow},"Absent")` : null,
      value: absentCount,
      format: '0',
    },
    {
      label: 'Late Count',
      formula: totalStudents > 0 ? `COUNTIF(E${firstDataRow}:E${lastDataRow},"Late")` : null,
      value: lateCount,
      format: '0',
    },
    {
      label: 'Class Average Observation (/10)',
      formula: totalStudents > 0 ? `AVERAGE(F${firstDataRow}:F${lastDataRow})` : null,
      value: avgObs,
      format: '0.00',
    },
    {
      label: 'Class Average Viva (/10)',
      formula: totalStudents > 0 ? `AVERAGE(G${firstDataRow}:G${lastDataRow})` : null,
      value: avgViva,
      format: '0.00',
    },
    {
      label: 'Class Average Total (/20)',
      formula: totalStudents > 0 ? `AVERAGE(H${firstDataRow}:H${lastDataRow})` : null,
      value: avgTotal,
      format: '0.00',
    },
  ];

  summaryEntries.forEach((entry, offset) => {
    const rowNum = summaryStartRow + 1 + offset;
    setCell(ws, `A${rowNum}`, { t: 's', v: entry.label });
    setCell(
      ws,
      `D${rowNum}`,
      entry.formula
        ? { t: 'n', f: entry.formula, v: entry.value, z: entry.format }
        : { t: 'n', v: entry.value, z: entry.format }
    );
  });

  const lastSummaryRow = summaryStartRow + summaryEntries.length;

  // Update worksheet ref range to include summary footer
  ws['!ref'] = `A1:I${lastSummaryRow}`;

  // Merge metadata header rows across columns A–I and summary labels across A–C
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 8 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 8 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: 8 } },
    { s: { r: 3, c: 0 }, e: { r: 3, c: 8 } },
    { s: { r: summaryStartRow - 1, c: 0 }, e: { r: summaryStartRow - 1, c: 3 } },
    ...summaryEntries.map((_, offset) => ({
      s: { r: summaryStartRow + offset, c: 0 },
      e: { r: summaryStartRow + offset, c: 2 },
    })),
  ];

  // Enable Excel AutoFilter on table header row (and data rows when present)
  if (totalStudents > 0) {
    ws['!autofilter'] = { ref: `A6:I${lastDataRow}` };
  }

  // Proper column widths so no text or numbers get clipped
  const longestName = activeStudents.reduce(
    (max, s) => Math.max(max, String(s.studentName || '').length),
    16
  );

  ws['!cols'] = [
    { wch: 8 }, // S.No
    { wch: 13 }, // PC Number
    { wch: 15 }, // Roll No
    { wch: Math.max(24, longestName + 4) }, // Student Name
    { wch: 13 }, // Status
    { wch: 18 }, // Observation (/10)
    { wch: 14 }, // Viva (/10)
    { wch: 14 }, // Total (/20)
    { wch: 20 }, // Remarks
  ];

  // Row heights for breathing room
  ws['!rows'] = [
    { hpt: 28 }, // Row 1 title
    { hpt: 20 }, // Row 2 faculty
    { hpt: 20 }, // Row 3 lab name
    { hpt: 20 }, // Row 4 batch & date
    { hpt: 12 }, // Row 5 blank
    { hpt: 24 }, // Row 6 table headers
  ];

  const wb = XLSX.utils.book_new();
  const sheetName = sanitizeFilenamePart(`${batch}_${date}`, 'LabReport').slice(0, 31);
  XLSX.utils.book_append_sheet(wb, ws, sheetName);

  const safeLab = sanitizeFilenamePart(resolvedLabName, 'Computer_Lab');
  const safeBatch = sanitizeFilenamePart(batch, 'Batch');
  const safeDate = sanitizeFilenamePart(date, 'Date');
  const filename = `SmartLab_${safeLab}_${safeBatch}_${safeDate}.xlsx`;

  XLSX.writeFile(wb, filename);
  return filename;
}
