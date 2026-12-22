const mongoose = require('mongoose');
const { LabSession, BATCH_VALUES } = require('../models/LabSession');
const { StudentRecord, STATUS_VALUES } = require('../models/StudentRecord');
const { normalizeDate, formatDateKey } = require('../utils/date');
const { HttpError } = require('../middleware/errorHandler');

function roundTo2(value) {
  return Math.round(value * 100) / 100;
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseBatch(batch, { required = false } = {}) {
  if (batch === undefined || batch === null || batch === '') {
    if (required) {
      throw new HttpError(400, `batch is required and must be one of: ${BATCH_VALUES.join(', ')}`);
    }
    return null;
  }

  if (typeof batch !== 'string' || !BATCH_VALUES.includes(batch.trim())) {
    throw new HttpError(400, `batch must be one of: ${BATCH_VALUES.join(', ')}`);
  }

  return batch.trim();
}

function parseDateParam(dateValue, { required = false, defaultToToday = false } = {}) {
  if (dateValue === undefined || dateValue === null || dateValue === '') {
    if (defaultToToday) {
      return normalizeDate(new Date());
    }
    if (required) {
      throw new HttpError(400, 'date is required (expected YYYY-MM-DD)');
    }
    return null;
  }

  const normalized = normalizeDate(dateValue);
  if (!normalized) {
    throw new HttpError(400, `Invalid date "${dateValue}". Expected YYYY-MM-DD or valid ISO date.`);
  }
  return normalized;
}

function validatePcNumber(value, fieldLabel = 'pcNumber') {
  if (value === null || value === '') {
    return null;
  }
  const num = Number(value);
  if (!Number.isInteger(num) || num < 1 || num > 120) {
    throw new HttpError(400, `${fieldLabel} must be an integer between 1 and 120 or null`);
  }
  return num;
}

function validateMarks(value, fieldLabel) {
  const num = Number(value);
  if (typeof value === 'boolean' || Number.isNaN(num) || num < 0 || num > 10) {
    throw new HttpError(400, `${fieldLabel} must be a number between 0 and 10`);
  }
  return num;
}

function validateStatus(value) {
  if (typeof value !== 'string' || !STATUS_VALUES.includes(value.trim())) {
    throw new HttpError(400, `status must be one of: ${STATUS_VALUES.join(', ')}`);
  }
  return value.trim();
}

function extractStudentUpdateFields(payload, indexLabel = '') {
  const prefix = indexLabel ? `${indexLabel}: ` : '';
  const updates = {};

  if (payload.studentName !== undefined) {
    if (typeof payload.studentName !== 'string' || !payload.studentName.trim()) {
      throw new HttpError(400, `${prefix}studentName must be a non-empty string`);
    }
    updates.studentName = payload.studentName.trim();
  }

  if (payload.status !== undefined) {
    updates.status = validateStatus(payload.status);
  }

  if (payload.pcNumber !== undefined) {
    updates.pcNumber = validatePcNumber(payload.pcNumber, `${prefix}pcNumber`);
  }

  if (payload.observationMarks !== undefined) {
    updates.observationMarks = validateMarks(
      payload.observationMarks,
      `${prefix}observationMarks`
    );
  }

  if (payload.vivaMarks !== undefined) {
    updates.vivaMarks = validateMarks(payload.vivaMarks, `${prefix}vivaMarks`);
  }

  return updates;
}

function computeBatchStats(records, totalPcs = 30) {
  const totalStudents = records.length;
  let totalPresent = 0;
  let totalAbsent = 0;
  let totalLate = 0;
  let observationSum = 0;
  let vivaSum = 0;
  let studentsWithoutPc = 0;
  const assignedPcSet = new Set();

  for (const record of records) {
    if (record.status === 'Present') totalPresent += 1;
    else if (record.status === 'Absent') totalAbsent += 1;
    else if (record.status === 'Late') totalLate += 1;

    observationSum += Number(record.observationMarks) || 0;
    vivaSum += Number(record.vivaMarks) || 0;

    if (record.pcNumber === null || record.pcNumber === undefined) {
      studentsWithoutPc += 1;
    } else {
      assignedPcSet.add(record.pcNumber);
    }
  }

  const assignedPcs = Array.from(assignedPcSet).sort((a, b) => a - b);
  const unassignedPcs = [];
  for (let pc = 1; pc <= totalPcs; pc += 1) {
    if (!assignedPcSet.has(pc)) {
      unassignedPcs.push(pc);
    }
  }

  const attended = totalPresent + totalLate;
  const averageObservationMarks = totalStudents > 0 ? roundTo2(observationSum / totalStudents) : 0;
  const averageVivaMarks = totalStudents > 0 ? roundTo2(vivaSum / totalStudents) : 0;
  const averageTotalMarks =
    totalStudents > 0 ? roundTo2((observationSum + vivaSum) / totalStudents) : 0;

  return {
    totalStudents,
    totalPresent,
    totalAbsent,
    totalLate,
    attendanceRate: totalStudents > 0 ? roundTo2((attended / totalStudents) * 100) : 0,
    averageObservationMarks,
    averageVivaMarks,
    averageTotalMarks,
    totalPcs,
    assignedPcCount: assignedPcs.length,
    unassignedPcCount: unassignedPcs.length,
    assignedPcs,
    unassignedPcs,
    studentsWithoutPc,
  };
}

/**
 * POST /api/sessions/init
 * Bulk initialize a lab session and student records for a specific batch and date.
 * Idempotent: existing student records for the same batch, date, and rollNo are preserved.
 */
async function initSession(req, res, next) {
  try {
    const batch = parseBatch(req.body.batch, { required: true });
    const date = parseDateParam(req.body.date, { required: true });
    const { topic, facultyName, totalPcs, students = [] } = req.body;

    if (!Array.isArray(students)) {
      throw new HttpError(400, 'students must be an array');
    }

    if (totalPcs !== undefined) {
      const pcTotal = Number(totalPcs);
      if (!Number.isInteger(pcTotal) || pcTotal < 1 || pcTotal > 120) {
        throw new HttpError(400, 'totalPcs must be an integer between 1 and 120');
      }
    }

    // Validate incoming students and check in-payload uniqueness
    const seenRollNos = new Set();
    const seenPcs = new Set();
    const normalizedStudents = students.map((student, index) => {
      if (!student || typeof student !== 'object') {
        throw new HttpError(400, `students[${index}] must be an object`);
      }

      const rollNo =
        typeof student.rollNo === 'string' ? student.rollNo.trim().toUpperCase() : '';
      const studentName =
        typeof student.studentName === 'string' ? student.studentName.trim() : '';

      if (!rollNo) {
        throw new HttpError(400, `students[${index}].rollNo is required`);
      }
      if (!studentName) {
        throw new HttpError(400, `students[${index}].studentName is required`);
      }
      if (seenRollNos.has(rollNo)) {
        throw new HttpError(400, `Duplicate rollNo "${rollNo}" in request payload`);
      }
      seenRollNos.add(rollNo);

      const pcNumber =
        student.pcNumber !== undefined
          ? validatePcNumber(student.pcNumber, `students[${index}].pcNumber`)
          : null;

      if (pcNumber !== null) {
        if (seenPcs.has(pcNumber)) {
          throw new HttpError(400, `Duplicate pcNumber ${pcNumber} in request payload`);
        }
        seenPcs.add(pcNumber);
      }

      const status =
        student.status !== undefined ? validateStatus(student.status) : 'Absent';
      const observationMarks =
        student.observationMarks !== undefined
          ? validateMarks(student.observationMarks, `students[${index}].observationMarks`)
          : 0;
      const vivaMarks =
        student.vivaMarks !== undefined
          ? validateMarks(student.vivaMarks, `students[${index}].vivaMarks`)
          : 0;

      return { rollNo, studentName, pcNumber, status, observationMarks, vivaMarks };
    });

    // Ensure session exists (upsert idempotently)
    const setFields = {};
    if (topic !== undefined) setFields.topic = String(topic).trim();
    if (facultyName !== undefined) setFields.facultyName = String(facultyName).trim();
    if (totalPcs !== undefined) setFields.totalPcs = Number(totalPcs);

    const sessionUpdate = {
      $setOnInsert: { batch, date },
    };
    if (Object.keys(setFields).length > 0) {
      sessionUpdate.$set = setFields;
    }

    const session = await LabSession.findOneAndUpdate(
      { batch, date },
      sessionUpdate,
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
    );

    let createdCount = 0;
    let existingCount = 0;

    if (normalizedStudents.length > 0) {
      // Check for PC conflicts against existing records belonging to other rollNos
      const existingRecords = await StudentRecord.find({ batch, date })
        .select('rollNo pcNumber')
        .lean();
      const existingRollSet = new Set(existingRecords.map((r) => r.rollNo));
      const existingPcOwner = new Map();
      for (const rec of existingRecords) {
        if (rec.pcNumber !== null && rec.pcNumber !== undefined) {
          existingPcOwner.set(rec.pcNumber, rec.rollNo);
        }
      }

      const newStudents = [];
      for (const student of normalizedStudents) {
        if (existingRollSet.has(student.rollNo)) {
          existingCount += 1;
          continue;
        }
        if (student.pcNumber !== null && existingPcOwner.has(student.pcNumber)) {
          throw new HttpError(
            409,
            `PC ${student.pcNumber} is already assigned to ${existingPcOwner.get(student.pcNumber)} in ${batch} on ${formatDateKey(date)}.`
          );
        }
        newStudents.push(student);
      }

      if (newStudents.length > 0) {
        const ops = newStudents.map((student) => ({
          updateOne: {
            filter: { batch, date, rollNo: student.rollNo },
            update: {
              $setOnInsert: {
                session: session._id,
                rollNo: student.rollNo,
                studentName: student.studentName,
                batch,
                date,
                pcNumber: student.pcNumber,
                status: student.status,
                observationMarks: student.observationMarks,
                vivaMarks: student.vivaMarks,
              },
            },
            upsert: true,
          },
        }));

        const writeResult = await StudentRecord.bulkWrite(ops, { ordered: true });
        createdCount = writeResult.upsertedCount;
        existingCount += newStudents.length - createdCount;
      }
    }

    const records = await StudentRecord.find({ batch, date }).sort({ rollNo: 1 }).lean();

    res.status(createdCount > 0 ? 201 : 200).json({
      date: formatDateKey(date),
      batch,
      createdCount,
      existingCount,
      count: records.length,
      session,
      students: records,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/sessions?batch=Batch%201&date=2026-12-22&status=Present&search=CS
 * Fetch session and students for a batch & date, or list sessions when omitted.
 */
async function getSessions(req, res, next) {
  try {
    const batch = parseBatch(req.query.batch);
    const date = parseDateParam(req.query.date);

    if (batch && date) {
      const session = await LabSession.findOne({ batch, date }).lean();

      const filter = { batch, date };
      if (req.query.status) {
        filter.status = validateStatus(req.query.status);
      }
      if (req.query.search && String(req.query.search).trim()) {
        const pattern = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
        filter.$or = [{ rollNo: pattern }, { studentName: pattern }];
      }

      const students = await StudentRecord.find(filter).sort({ rollNo: 1 }).lean();

      return res.status(200).json({
        date: formatDateKey(date),
        batch,
        count: students.length,
        session: session || null,
        students,
      });
    }

    const sessionFilter = {};
    if (batch) sessionFilter.batch = batch;
    if (date) sessionFilter.date = date;

    const sessions = await LabSession.find(sessionFilter)
      .sort({ date: -1, batch: 1 })
      .limit(50)
      .lean();

    return res.status(200).json({
      count: sessions.length,
      sessions: sessions.map((s) => ({
        ...s,
        dateKey: formatDateKey(s.date),
      })),
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/students?batch=Batch%201&date=2026-12-22&status=Present&search=John
 * Convenience endpoint to fetch students for a specific batch and date.
 */
async function getStudents(req, res, next) {
  try {
    const batch = parseBatch(req.query.batch, { required: true });
    const date = parseDateParam(req.query.date, { required: true });

    const filter = { batch, date };
    if (req.query.status) {
      filter.status = validateStatus(req.query.status);
    }
    if (req.query.search && String(req.query.search).trim()) {
      const pattern = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
      filter.$or = [{ rollNo: pattern }, { studentName: pattern }];
    }

    const [session, students] = await Promise.all([
      LabSession.findOne({ batch, date }).lean(),
      StudentRecord.find(filter).sort({ rollNo: 1 }).lean(),
    ]);

    res.status(200).json({
      date: formatDateKey(date),
      batch,
      count: students.length,
      session: session || null,
      students,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/students/:id
 * Update attendance status, PC allocation, and observation/viva marks for a student record.
 */
async function updateStudentRecord(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      throw new HttpError(400, `Invalid student record id "${id}"`);
    }

    const updates = extractStudentUpdateFields(req.body || {});
    if (Object.keys(updates).length === 0) {
      throw new HttpError(
        400,
        'Provide at least one updatable field: status, pcNumber, observationMarks, vivaMarks, studentName'
      );
    }

    const updated = await StudentRecord.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!updated) {
      throw new HttpError(404, `Student record "${id}" not found`);
    }

    res.status(200).json({ student: updated });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/students/bulk
 * Bulk update multiple student records in one request.
 */
async function bulkUpdateStudents(req, res, next) {
  try {
    const { updates } = req.body || {};
    if (!Array.isArray(updates) || updates.length === 0) {
      throw new HttpError(400, 'updates must be a non-empty array');
    }

    const prepared = updates.map((item, index) => {
      if (!item || typeof item !== 'object') {
        throw new HttpError(400, `updates[${index}] must be an object`);
      }
      if (!item.id || !mongoose.isValidObjectId(item.id)) {
        throw new HttpError(400, `updates[${index}].id must be a valid ObjectId`);
      }

      const fields = extractStudentUpdateFields(item, `updates[${index}]`);
      if (Object.keys(fields).length === 0) {
        throw new HttpError(400, `updates[${index}] must include at least one field to update`);
      }

      return { id: String(item.id), fields };
    });

    const ids = prepared.map((item) => item.id);
    if (new Set(ids).size !== ids.length) {
      throw new HttpError(400, 'Duplicate student record id in updates payload');
    }
    const existing = await StudentRecord.find({ _id: { $in: ids } });
    if (existing.length !== ids.length) {
      const foundSet = new Set(existing.map((doc) => doc._id.toString()));
      const missing = ids.filter((id) => !foundSet.has(id));
      throw new HttpError(404, 'One or more student records were not found', { missing });
    }

    const existingMap = new Map(existing.map((doc) => [doc._id.toString(), doc]));

    // Temporarily validate PC swaps/conflicts per (batch, date)
    const sessionKeys = new Set(existing.map((doc) => `${doc.batch}|${formatDateKey(doc.date)}`));
    const allSessionDocs = [];
    for (const key of sessionKeys) {
      const [batch, dateKey] = key.split('|');
      const docs = await StudentRecord.find({ batch, date: normalizeDate(dateKey) })
        .select('_id batch date pcNumber')
        .lean();
      allSessionDocs.push(...docs);
    }

    const finalStateBySession = new Map();
    for (const doc of allSessionDocs) {
      const key = `${doc.batch}|${formatDateKey(doc.date)}`;
      if (!finalStateBySession.has(key)) finalStateBySession.set(key, new Map());
      finalStateBySession.get(key).set(doc._id.toString(), doc.pcNumber);
    }

    for (const item of prepared) {
      if (item.fields.pcNumber !== undefined) {
        const doc = existingMap.get(item.id);
        const key = `${doc.batch}|${formatDateKey(doc.date)}`;
        finalStateBySession.get(key).set(item.id, item.fields.pcNumber);
      }
    }

    for (const [sessionKey, pcMap] of finalStateBySession.entries()) {
      const usedPcs = new Set();
      for (const pc of pcMap.values()) {
        if (pc === null || pc === undefined) continue;
        if (usedPcs.has(pc)) {
          const [batch, dateKey] = sessionKey.split('|');
          throw new HttpError(
            409,
            `PC ${pc} would be assigned to multiple students in ${batch} on ${dateKey}`
          );
        }
        usedPcs.add(pc);
      }
    }

    // Clear PCs first for rows whose PC is changing to avoid transient unique-index conflicts during swaps
    const clearOps = prepared
      .filter((item) => item.fields.pcNumber !== undefined)
      .map((item) => ({
        updateOne: {
          filter: { _id: item.id },
          update: { $set: { pcNumber: null } },
        },
      }));

    if (clearOps.length > 0) {
      await StudentRecord.bulkWrite(clearOps, { ordered: false });
    }

    const applyOps = prepared.map((item) => ({
      updateOne: {
        filter: { _id: item.id },
        update: { $set: item.fields },
      },
    }));

    await StudentRecord.bulkWrite(applyOps, { ordered: true });
    const updatedStudents = await StudentRecord.find({ _id: { $in: ids } })
      .sort({ rollNo: 1 })
      .lean();

    res.status(200).json({
      count: updatedStudents.length,
      students: updatedStudents,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/summary?date=2026-12-22&batch=Batch%201
 * Daily summary stats: total present, absent, late, average marks, and unassigned PCs.
 */
async function getDailySummary(req, res, next) {
  try {
    const date = parseDateParam(req.query.date, { defaultToToday: true });
    const batch = parseBatch(req.query.batch);
    const dateKey = formatDateKey(date);

    if (batch) {
      const [session, records] = await Promise.all([
        LabSession.findOne({ batch, date }).lean(),
        StudentRecord.find({ batch, date }).lean(),
      ]);

      const stats = computeBatchStats(records, session ? session.totalPcs : 30);

      return res.status(200).json({
        date: dateKey,
        batch,
        ...stats,
      });
    }

    const [sessions, records] = await Promise.all([
      LabSession.find({ date }).lean(),
      StudentRecord.find({ date }).lean(),
    ]);

    const sessionByBatch = new Map(sessions.map((s) => [s.batch, s]));
    const batches = {};
    let totalUnassignedPcSlots = 0;

    for (const batchName of BATCH_VALUES) {
      const batchRecords = records.filter((r) => r.batch === batchName);
      const totalPcs = sessionByBatch.has(batchName) ? sessionByBatch.get(batchName).totalPcs : 30;
      const batchStats = computeBatchStats(batchRecords, totalPcs);
      batches[batchName] = batchStats;
      totalUnassignedPcSlots += batchStats.unassignedPcCount;
    }

    const overall = computeBatchStats(records, 30);

    return res.status(200).json({
      date: dateKey,
      batch: 'All',
      totalStudents: overall.totalStudents,
      totalPresent: overall.totalPresent,
      totalAbsent: overall.totalAbsent,
      totalLate: overall.totalLate,
      attendanceRate: overall.attendanceRate,
      averageObservationMarks: overall.averageObservationMarks,
      averageVivaMarks: overall.averageVivaMarks,
      averageTotalMarks: overall.averageTotalMarks,
      studentsWithoutPc: overall.studentsWithoutPc,
      totalUnassignedPcSlots,
      batches,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/students/:id
 * Permanently delete a student record from MongoDB for the batch/date.
 */
async function deleteStudentRecord(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      throw new HttpError(400, `Invalid student record id "${id}"`);
    }

    const deleted = await StudentRecord.findByIdAndDelete(id);
    if (!deleted) {
      throw new HttpError(404, `Student record "${id}" not found`);
    }

    res.status(200).json({
      ok: true,
      deletedId: id,
      student: deleted,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  initSession,
  getSessions,
  getStudents,
  updateStudentRecord,
  bulkUpdateStudents,
  deleteStudentRecord,
  getDailySummary,
  computeBatchStats,
};
