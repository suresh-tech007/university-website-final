import mongoose from 'mongoose';

const examScheduleSchema = new mongoose.Schema(
  {
    examSession: { type: mongoose.Schema.Types.ObjectId, ref: 'ExamSession', required: true, index: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    term: { type: Number, required: true, min: 1, max: 12 },
    subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject', required: true },
    examDate: { type: Date, required: true },
    startTime: { type: String, required: true, trim: true },
    durationMinutes: { type: Number, required: true, min: 15, default: 120 },
    centre: { type: mongoose.Schema.Types.ObjectId, ref: 'Centre', default: null },
    notes: { type: String, default: '', trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

examScheduleSchema.index({ examSession: 1, course: 1, term: 1, subject: 1 }, { unique: true });

export default mongoose.model('ExamSchedule', examScheduleSchema);
