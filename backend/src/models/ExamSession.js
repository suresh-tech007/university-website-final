import mongoose from 'mongoose';

const examSessionSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Examination session name is required'], trim: true, maxlength: 120 },
    code: { type: String, required: [true, 'Session code is required'], trim: true, uppercase: true, unique: true },
    academicYear: { type: String, required: [true, 'Academic year is required'], trim: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    resultPublishDate: { type: Date },
    isActive: { type: Boolean, default: true, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

examSessionSchema.index({ academicYear: 1, name: 1 });

export default mongoose.model('ExamSession', examSessionSchema);
