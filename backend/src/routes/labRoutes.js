const express = require('express');
const { facultyLogin } = require('../controllers/authController');
const {
  getOrCreateCheckinToken,
  studentSelfCheckin,
  markAllPresent,
  copyPreviousLab,
} = require('../controllers/attendanceController');
const {
  initSession,
  getSessions,
  getStudents,
  updateStudentRecord,
  bulkUpdateStudents,
  deleteStudentRecord,
  getDailySummary,
} = require('../controllers/labController');

const router = express.Router();

// Faculty authentication
router.post('/auth/login', facultyLogin);

// Bulk initialize or fetch lab sessions & students
router.post('/sessions/init', initSession);
router.get('/sessions', getSessions);
router.get('/students', getStudents);

// Update attendance, PC allocation, and marks (bulk route must precede :id)
router.patch('/students/bulk', bulkUpdateStudents);
router.patch('/students/:id', updateStudentRecord);
router.delete('/students/:id', deleteStudentRecord);

// Daily summary statistics
router.get('/summary', getDailySummary);

// Smart attendance workflows (QR self check-in & bulk actions)
router.get('/attendance/checkin-token', getOrCreateCheckinToken);
router.post('/attendance/checkin', studentSelfCheckin);
router.post('/attendance/mark-all-present', markAllPresent);
router.post('/attendance/copy-previous', copyPreviousLab);

module.exports = router;
