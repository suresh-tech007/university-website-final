import mongoose from 'mongoose';

const gradeScaleSchema = new mongoose.Schema(
  {
    grade: { type: String, required: true, trim: true, uppercase: true },
    label: { type: String, default: '', trim: true },
    minPercentage: { type: Number, required: true, min: 0, max: 100 },
    maxPercentage: { type: Number, required: true, min: 0, max: 100 },
    gradePoint: { type: Number, required: true, min: 0, max: 10 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

gradeScaleSchema.index({ grade: 1 }, { unique: true });

export default mongoose.model('GradeScale', gradeScaleSchema);
