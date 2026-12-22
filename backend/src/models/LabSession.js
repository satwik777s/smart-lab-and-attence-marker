const mongoose = require('mongoose');
const { normalizeDate } = require('../utils/date');

const BATCH_VALUES = ['Batch 1', 'Batch 2'];

const labSessionSchema = new mongoose.Schema(
  {
    date: {
      type: Date,
      required: [true, 'date is required'],
      set: normalizeDate,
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
    topic: {
      type: String,
      trim: true,
      default: '',
    },
    facultyName: {
      type: String,
      trim: true,
      default: '',
    },
    totalPcs: {
      type: Number,
      default: 30,
      min: [1, 'totalPcs must be at least 1'],
      max: [120, 'totalPcs cannot exceed 120'],
      validate: {
        validator: Number.isInteger,
        message: 'totalPcs must be an integer',
      },
    },
    checkInToken: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

labSessionSchema.index({ batch: 1, date: 1 }, { unique: true });

labSessionSchema.virtual('records', {
  ref: 'StudentRecord',
  localField: '_id',
  foreignField: 'session',
});

const LabSession = mongoose.model('LabSession', labSessionSchema);

module.exports = { LabSession, BATCH_VALUES };
