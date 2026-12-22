const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { createApp } = require('../src/app');
const { LabSession } = require('../src/models/LabSession');
const { StudentRecord } = require('../src/models/StudentRecord');
const { normalizeDate, formatDateKey } = require('../src/utils/date');
const { computeBatchStats } = require('../src/controllers/labController');

describe('Date utilities', () => {
  it('normalizes YYYY-MM-DD strings to UTC midnight', () => {
    const result = normalizeDate('2026-12-22');
    assert.ok(result instanceof Date);
    assert.equal(result.toISOString(), '2026-12-22T00:00:00.000Z');
    assert.equal(formatDateKey(result), '2026-12-22');
  });

  it('rejects invalid calendar dates', () => {
    assert.equal(normalizeDate('2026-02-30'), null);
    assert.equal(normalizeDate('not-a-date'), null);
  });
});

describe('Mongoose schema validation', () => {
  it('validates LabSession enum and bounds', () => {
    const valid = new LabSession({ date: '2026-12-22', batch: 'Batch 1', totalPcs: 30 });
    assert.equal(valid.validateSync(), undefined);

    const invalidBatch = new LabSession({ date: '2026-12-22', batch: 'Batch 3' });
    assert.ok(invalidBatch.validateSync().errors.batch);

    const invalidPcs = new LabSession({ date: '2026-12-22', batch: 'Batch 1', totalPcs: 121 });
    assert.ok(invalidPcs.validateSync().errors.totalPcs);
  });

  it('validates StudentRecord fields and ranges', () => {
    const sessionId = new mongoose.Types.ObjectId();

    const valid = new StudentRecord({
      session: sessionId,
      rollNo: 'cs101',
      studentName: 'Aarav',
      batch: 'Batch 2',
      date: '2026-12-22',
      pcNumber: 15,
      status: 'Present',
      observationMarks: 9,
      vivaMarks: 10,
    });
    assert.equal(valid.validateSync(), undefined);
    assert.equal(valid.rollNo, 'CS101');
    assert.equal(valid.date.toISOString(), '2026-12-22T00:00:00.000Z');

    const unassignedPc = new StudentRecord({
      session: sessionId,
      rollNo: 'CS102',
      studentName: 'Diya',
      batch: 'Batch 2',
      date: '2026-12-22',
      pcNumber: null,
    });
    assert.equal(unassignedPc.validateSync(), undefined);
    assert.equal(unassignedPc.status, 'Absent');
    assert.equal(unassignedPc.observationMarks, 0);
    assert.equal(unassignedPc.vivaMarks, 0);

    const invalid = new StudentRecord({
      session: sessionId,
      rollNo: 'CS103',
      studentName: 'Kabir',
      batch: 'Batch 1',
      date: '2026-12-22',
      pcNumber: 125,
      status: 'Excused',
      observationMarks: 11,
      vivaMarks: -1,
    });
    const errors = invalid.validateSync().errors;
    assert.ok(errors.pcNumber);
    assert.ok(errors.status);
    assert.ok(errors.observationMarks);
    assert.ok(errors.vivaMarks);

    const fractionalPc = new StudentRecord({
      session: sessionId,
      rollNo: 'CS104',
      studentName: 'Maya',
      batch: 'Batch 1',
      date: '2026-12-22',
      pcNumber: 2.5,
    });
    assert.ok(fractionalPc.validateSync().errors.pcNumber);
  });
});

describe('computeBatchStats', () => {
  it('computes attendance, mark averages, and unassigned PCs', () => {
    const records = [
      { status: 'Present', pcNumber: 1, observationMarks: 8, vivaMarks: 9 },
      { status: 'Late', pcNumber: 2, observationMarks: 6, vivaMarks: 7 },
      { status: 'Absent', pcNumber: null, observationMarks: 0, vivaMarks: 0 },
    ];

    const stats = computeBatchStats(records, 30);
    assert.equal(stats.totalStudents, 3);
    assert.equal(stats.totalPresent, 1);
    assert.equal(stats.totalLate, 1);
    assert.equal(stats.totalAbsent, 1);
    assert.equal(stats.attendanceRate, 66.67);
    assert.equal(stats.averageObservationMarks, 4.67);
    assert.equal(stats.averageVivaMarks, 5.33);
    assert.equal(stats.averageTotalMarks, 10);
    assert.deepEqual(stats.assignedPcs, [1, 2]);
    assert.equal(stats.unassignedPcCount, 28);
    assert.equal(stats.unassignedPcs[0], 3);
    assert.equal(stats.unassignedPcs[stats.unassignedPcs.length - 1], 30);
    assert.equal(stats.studentsWithoutPc, 1);
  });
});

describe('HTTP API routes', () => {
  let server;
  let baseUrl;

  before(async () => {
    const app = createApp();
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('GET /health returns { status: "ok" } with CORS headers', async () => {
    const res = await fetch(`${baseUrl}/health`, {
      headers: { Origin: 'http://localhost:3000' },
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('access-control-allow-origin'), '*');
    assert.deepEqual(await res.json(), { status: 'ok' });
  });

  it('validates input on API endpoints before hitting DB', async () => {
    const initBadBatch = await fetch(`${baseUrl}/api/sessions/init`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ batch: 'Batch 9', date: '2026-12-22', students: [] }),
    });
    assert.equal(initBadBatch.status, 400);

    const initDupPc = await fetch(`${baseUrl}/api/sessions/init`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        batch: 'Batch 1',
        date: '2026-12-22',
        students: [
          { rollNo: 'CS1', studentName: 'A', pcNumber: 5 },
          { rollNo: 'CS2', studentName: 'B', pcNumber: 5 },
        ],
      }),
    });
    assert.equal(initDupPc.status, 400);

    const missingQuery = await fetch(`${baseUrl}/api/students`);
    assert.equal(missingQuery.status, 400);

    const badId = await fetch(`${baseUrl}/api/students/not-an-id`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Present' }),
    });
    assert.equal(badId.status, 400);

    const badDeleteId = await fetch(`${baseUrl}/api/students/not-an-id`, {
      method: 'DELETE',
    });
    assert.equal(badDeleteId.status, 400);

    const bulkEmpty = await fetch(`${baseUrl}/api/students/bulk`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ updates: [] }),
    });
    assert.equal(bulkEmpty.status, 400);

    const badSummaryDate = await fetch(`${baseUrl}/api/summary?date=invalid`);
    assert.equal(badSummaryDate.status, 400);

    const unknownRoute = await fetch(`${baseUrl}/api/does-not-exist`);
    assert.equal(unknownRoute.status, 404);
  });

  it('POST /api/auth/login validates faculty name and access PIN', async () => {
    const missingName = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: '', pin: '2026' }),
    });
    assert.equal(missingName.status, 400);

    const wrongPin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Dr. Rao', pin: '0000' }),
    });
    assert.equal(wrongPin.status, 401);

    const validLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: '  Dr. Rao  ', pin: '2026' }),
    });
    assert.equal(validLogin.status, 200);
    assert.deepEqual(await validLogin.json(), { ok: true, name: 'Dr. Rao' });
  });
});
