import mongoose from 'mongoose';
import { COURSE_LEVELS, COURSE_STRUCTURES } from '../config/constants.js';

const courseSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Course name is required'], trim: true, maxlength: 180, unique: true },
    code: { type: String, required: [true, 'Course code is required'], trim: true, uppercase: true, unique: true },
    level: { type: String, enum: COURSE_LEVELS, default: 'Diploma' },
    durationMonths: { type: Number, required: true, min: 1, max: 96 },
    structure: { type: String, enum: COURSE_STRUCTURES, default: 'semester' },
    totalTerms: { type: Number, required: true, min: 1, max: 12, default: 2 },
    eligibility: { type: String, required: [true, 'Eligibility criteria is required'], trim: true },
    description: { type: String, required: [true, 'Description is required'], trim: true },
    syllabus: { type: String, default: '', trim: true },
    syllabusFile: {
      url: { type: String, default: '' },
      publicId: { type: String, default: '' },
      originalName: { type: String, default: '' },
    },
    fees: { type: Number, default: 0, min: 0 },
    seats: { type: Number, default: 0, min: 0 },
    isActive: { type: Boolean, default: true, index: true },
    isFeatured: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

courseSchema.virtual('durationLabel').get(function durationLabel() {
  if (this.durationMonths % 12 === 0) {
    const years = this.durationMonths / 12;
    return `${years} Year${years > 1 ? 's' : ''}`;
  }
  return `${this.durationMonths} Months`;
});

courseSchema.set('toJSON', { virtuals: true });
courseSchema.set('toObject', { virtuals: true });

export default mongoose.model('Course', courseSchema);
