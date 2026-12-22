const mongoose = require('mongoose');
const { normalizeDate } = require('../utils/date');
const { BATCH_VALUES } = require('./LabSession');

const STATUS_VALUES = ['Present', 'Absent', 'Late'];

const studentRecordSchema = new mongoose.Schema(
  {
    session: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'LabSession',
      required: [true, 'session reference is required'],
      index: true,
    },
    rollNo: {
      type: String,
      required: [true, 'rollNo is required'],
      trim: true,
      uppercase: true,
    },
    studentName: {
      type: String,
      required: [true, 'studentName is required'],
      trim: true,
    },
    batch: {
      type: String,
      required: [true, 'batch is required'],
      enum: {
        values: BATCH_VALUES,
        message: 'batch must be either "Batch 1" or "Batch 2"',
      },
      trim: true,
    },
    date: {
      type: Date,
      required: [true, 'date is required'],
      set: normalizeDate,
    },
    pcNumber: {
      type: Number,
      default: null,
      min: [1, 'pcNumber must be between 1 and 120'],
      max: [120, 'pcNumber must be between 1 and 120'],
      validate: {
        validator: (value) => value === null || value === undefined || Number.isInteger(value),
        message: 'pcNumber must be an integer between 1 and 120 or null',
      },
    },
    status: {
      type: String,
      enum: {
        values: STATUS_VALUES,
        message: 'status must be Present, Absent, or Late',
      },
      default: 'Absent',
    },
    observationMarks: {
      type: Number,
      default: 0,
      min: [0, 'observationMarks must be between 0 and 10'],
      max: [10, 'observationMarks must be between 0 and 10'],
    },
    vivaMarks: {
      type: Number,
      default: 0,
      min: [0, 'vivaMarks must be between 0 and 10'],
      max: [10, 'vivaMarks must be between 0 and 10'],
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate student records within the same batch and date
studentRecordSchema.index({ batch: 1, date: 1, rollNo: 1 }, { unique: true });

// Prevent assigning the same PC to two students in the same batch and date
studentRecordSchema.index(
  { batch: 1, date: 1, pcNumber: 1 },
  {
    unique: true,
    partialFilterExpression: { pcNumber: { $type: 'number' } },
  }
);

const StudentRecord = mongoose.model('StudentRecord', studentRecordSchema);

module.exports = { StudentRecord, STATUS_VALUES };
