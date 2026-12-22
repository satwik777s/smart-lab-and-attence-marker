const crypto = require('node:crypto');
const { LabSession, BATCH_VALUES } = require('../models/LabSession');
const { StudentRecord } = require('../models/StudentRecord');
const { normalizeDate, formatDateKey } = require('../utils/date');
const { HttpError } = require('../middleware/errorHandler');

function parseRequiredBatch(batch) {
  if (typeof batch !== 'string' || !BATCH_VALUES.includes(batch.trim())) {
    throw new HttpError(400, `batch is required and must be one of: ${BATCH_VALUES.join(', ')}`);
  }
  return batch.trim();
}

function parseRequiredDate(dateValue) {
  const normalized = normalizeDate(dateValue);
  if (!normalized) {
    throw new HttpError(400, 'A valid date is required (expected YYYY-MM-DD).');
  }
  return normalized;
}

function generateToken() {
  return crypto.randomBytes(9).toString('base64url');
}

function tokensMatch(a, b) {
  if (!a || !b) return false;
  const bufA = Buffer.from(String(a), 'utf8');
  const bufB = Buffer.from(String(b), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function formatPcLabel(pcNumber) {
  return `PC-${String(pcNumber).padStart(2, '0')}`;
}

/**
 * GET /api/attendance/checkin-token?batch=Batch%201&date=2026-12-22&rotate=false
 * Returns (or creates/rotates) the anti-proxy QR check-in token for a session.
 */
async function getOrCreateCheckinToken(req, res, next) {
  try {
    const batch = parseRequiredBatch(req.query.batch);
    const date = parseRequiredDate(req.query.date);
    const rotate = req.query.rotate === 'true';

    let requestedTotalPcs = undefined;
    if (req.query.totalPcs !== undefined && req.query.totalPcs !== '') {
      const parsed = Number(req.query.totalPcs);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 120) {
        throw new HttpError(400, 'totalPcs must be an integer between 1 and 120');
      }
      requestedTotalPcs = parsed;
    }

    let session = await LabSession.findOne({ batch, date });
    if (!session) {
      session = await LabSession.create({
        batch,
        date,
        totalPcs: requestedTotalPcs ?? 30,
        checkInToken: generateToken(),
      });
    } else {
      let dirty = false;
      if (!session.checkInToken || rotate) {
        session.checkInToken = generateToken();
        dirty = true;
      }
      if (requestedTotalPcs !== undefined && session.totalPcs !== requestedTotalPcs) {
        session.totalPcs = requestedTotalPcs;
        dirty = true;
      }
      if (dirty) {
        await session.save();
      }
    }

    res.status(200).json({
      ok: true,
      batch,
      date: formatDateKey(date),
      totalPcs: session.totalPcs,
      token: session.checkInToken,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/attendance/checkin
 * Public student self check-in via QR code token.
 * Validates token, prevents duplicate Roll No + Date check-in, marks Present,
 * and auto-assigns the next available free PC (PC-01 to PC-30).
 */
async function studentSelfCheckin(req, res, next) {
  try {
    const batch = parseRequiredBatch(req.body?.batch);
    const date = parseRequiredDate(req.body?.date);
    const token = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
    const rollNo =
      typeof req.body?.rollNo === 'string' ? req.body.rollNo.trim().toUpperCase() : '';
    const studentName =
      typeof req.body?.studentName === 'string' ? req.body.studentName.trim() : '';

    if (!token) {
      throw new HttpError(400, 'Missing QR session token. Please scan the latest QR code.');
    }
    if (!rollNo) {
      throw new HttpError(400, 'Roll No is required.');
    }
    if (!studentName) {
      throw new HttpError(400, 'Student Name is required.');
    }

    const session = await LabSession.findOne({ batch, date });
    if (!session || !session.checkInToken || !tokensMatch(token, session.checkInToken)) {
      throw new HttpError(
        403,
        'Invalid or expired QR check-in token. Please scan the live QR code on the lab screen.'
      );
    }

    const dateKey = formatDateKey(date);

    // Prevent duplicate check-ins for the same Roll No + Date (across batches)
    const duplicate = await StudentRecord.findOne({ date, rollNo }).lean();
    if (duplicate) {
      const pcInfo =
        typeof duplicate.pcNumber === 'number'
          ? ` (${formatPcLabel(duplicate.pcNumber)})`
          : '';
      return res.status(409).json({
        error: `${rollNo} has already checked in on ${dateKey} in ${duplicate.batch}${pcInfo}.`,
        alreadyCheckedIn: true,
        batch: duplicate.batch,
        date: dateKey,
        pcNumber: duplicate.pcNumber,
        pcLabel: typeof duplicate.pcNumber === 'number' ? formatPcLabel(duplicate.pcNumber) : null,
      });
    }

    const totalPcs = session.totalPcs || 30;
    let created = null;

    // Retry PC allocation up to 3 times if concurrent students race for the same seat
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const occupiedDocs = await StudentRecord.find({
        batch,
        date,
        pcNumber: { $type: 'number' },
      })
        .select('pcNumber')
        .lean();

      const occupied = new Set(occupiedDocs.map((doc) => doc.pcNumber));
      let nextFreePc = null;
      for (let pc = 1; pc <= totalPcs; pc += 1) {
        if (!occupied.has(pc)) {
          nextFreePc = pc;
          break;
        }
      }

      if (nextFreePc === null) {
        throw new HttpError(
          409,
          `All ${totalPcs} PCs in ${batch} are currently occupied. Please contact your faculty.`
        );
      }

      try {
        created = await StudentRecord.create({
          session: session._id,
          rollNo,
          studentName,
          batch,
          date,
          pcNumber: nextFreePc,
          status: 'Present',
          observationMarks: 0,
          vivaMarks: 0,
        });
        break;
      } catch (err) {
        if (err.code === 11000 && err.keyPattern?.pcNumber && attempt < 2) {
          continue;
        }
        throw err;
      }
    }

    return res.status(201).json({
      ok: true,
      batch,
      date: dateKey,
      rollNo: created.rollNo,
      studentName: created.studentName,
      status: created.status,
      pcNumber: created.pcNumber,
      pcLabel: formatPcLabel(created.pcNumber),
      student: created,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/attendance/mark-all-present
 * Marks all currently assigned students in the selected batch & date as Present.
 */
async function markAllPresent(req, res, next) {
  try {
    const batch = parseRequiredBatch(req.body?.batch);
    const date = parseRequiredDate(req.body?.date);

    const result = await StudentRecord.updateMany(
      { batch, date, pcNumber: { $type: 'number' } },
      { $set: { status: 'Present' } }
    );

    res.status(200).json({
      ok: true,
      batch,
      date: formatDateKey(date),
      matchedCount: result.matchedCount,
      modifiedCount: result.modifiedCount,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/attendance/copy-previous
 * Copies the most recent previous date's roster (Roll No, Name, PC Number)
 * for the selected batch into the target date with status='Present' and marks reset to 0.
 */
async function copyPreviousLab(req, res, next) {
  try {
    const batch = parseRequiredBatch(req.body?.batch);
    const date = parseRequiredDate(req.body?.date);
    const overwrite = req.body?.overwrite === true;
    const dateKey = formatDateKey(date);

    const existingCount = await StudentRecord.countDocuments({ batch, date });
    if (existingCount > 0 && !overwrite) {
      return res.status(409).json({
        error: `${batch} on ${dateKey} already has ${existingCount} record(s). Confirm overwrite to replace them.`,
        requiresConfirmation: true,
        existingCount,
      });
    }

    // Find the latest previous date that actually has student records for this batch
    const latestPrevRecord = await StudentRecord.findOne({
      batch,
      date: { $lt: date },
    })
      .sort({ date: -1 })
      .select('date')
      .lean();

    if (!latestPrevRecord) {
      throw new HttpError(
        404,
        `No previous lab session with students found for ${batch} before ${dateKey}.`
      );
    }

    const sourceDate = latestPrevRecord.date;
    const sourceDateKey = formatDateKey(sourceDate);
    const prevStudents = await StudentRecord.find({ batch, date: sourceDate })
      .sort({ pcNumber: 1, rollNo: 1 })
      .lean();

    const session = await LabSession.findOneAndUpdate(
      { batch, date },
      { $setOnInsert: { batch, date } },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
    );

    if (overwrite && existingCount > 0) {
      await StudentRecord.deleteMany({ batch, date });
    }

    const usedPcs = new Set();
    const docsToInsert = [];
    for (const student of prevStudents) {
      let pc = null;
      if (
        typeof student.pcNumber === 'number' &&
        student.pcNumber >= 1 &&
        student.pcNumber <= 120 &&
        !usedPcs.has(student.pcNumber)
      ) {
        pc = student.pcNumber;
        usedPcs.add(pc);
      }

      docsToInsert.push({
        session: session._id,
        rollNo: student.rollNo,
        studentName: student.studentName,
        batch,
        date,
        pcNumber: pc,
        status: 'Present',
        observationMarks: 0,
        vivaMarks: 0,
      });
    }

    const inserted = await StudentRecord.insertMany(docsToInsert, { ordered: true });

    return res.status(201).json({
      ok: true,
      batch,
      date: dateKey,
      sourceDate: sourceDateKey,
      copiedCount: inserted.length,
      students: inserted,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getOrCreateCheckinToken,
  studentSelfCheckin,
  markAllPresent,
  copyPreviousLab,
};
