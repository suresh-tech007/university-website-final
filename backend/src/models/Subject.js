import mongoose from 'mongoose';

const subjectSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Subject name is required'], trim: true, maxlength: 180 },
    code: { type: String, required: [true, 'Subject code is required'], trim: true, uppercase: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    term: { type: Number, required: true, min: 1, max: 12, default: 1 },
    maxMarks: { type: Number, required: true, min: 1, default: 100 },
    minMarks: { type: Number, required: true, min: 0, default: 33 },
    internalMax: { type: Number, default: 0, min: 0 },
    externalMax: { type: Number, default: 0, min: 0 },
    credits: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

subjectSchema.index({ course: 1, code: 1 }, { unique: true });
subjectSchema.index({ course: 1, term: 1 });

export default mongoose.model('Subject', subjectSchema);
