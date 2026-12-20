import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { GENDERS, STUDENT_STATUSES } from '../config/constants.js';

const uploadedFileSchema = new mongoose.Schema(
  {
    label: { type: String, default: '' },
    url: { type: String, required: true },
    publicId: { type: String, default: '' },
    originalName: { type: String, default: '' },
    mimeType: { type: String, default: '' },
    size: { type: Number, default: 0 },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const studentSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: [true, 'Full name is required'], trim: true, maxlength: 150, index: true },
    fatherName: { type: String, required: [true, "Father's name is required"], trim: true, maxlength: 150 },
    motherName: { type: String, required: [true, "Mother's name is required"], trim: true, maxlength: 150 },
    dob: { type: Date, required: [true, 'Date of birth is required'] },
    gender: { type: String, enum: GENDERS, required: true },
    email: { type: String, required: [true, 'Email is required'], lowercase: true, trim: true },
    mobile: { type: String, required: [true, 'Mobile number is required'], trim: true },
    address: {
      line1: { type: String, default: '', trim: true },
      city: { type: String, default: '', trim: true },
      district: { type: String, default: '', trim: true },
      state: { type: String, default: 'West Bengal', trim: true },
      pincode: { type: String, default: '', trim: true },
    },
    enrollmentNo: {
      type: String, required: [true, 'Enrollment number is required'], unique: true,
      uppercase: true, trim: true, index: true,
    },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: [true, 'Course is required'], index: true },
    centre: { type: mongoose.Schema.Types.ObjectId, ref: 'Centre', required: [true, 'Study centre is required'], index: true },
    session: { type: String, required: [true, 'Admission session is required'], trim: true, index: true },
    admissionDate: { type: Date, required: true, default: Date.now },
    photo: { type: uploadedFileSchema, default: null },
    documents: { type: [uploadedFileSchema], default: [] },
    status: { type: String, enum: STUDENT_STATUSES, default: 'active', index: true },
    password: { type: String, select: false },
    mustChangePassword: { type: Boolean, default: true },
    lastLoginAt: { type: Date },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

studentSchema.index({ course: 1, session: 1, status: 1 });
studentSchema.index({ fullName: 'text', enrollmentNo: 'text', email: 'text', mobile: 'text' });

studentSchema.pre('save', async function normalize(next) {
  if (this.enrollmentNo) this.enrollmentNo = this.enrollmentNo.toUpperCase().trim();
  if (this.isModified('password') && this.password) {
    this.password = await bcrypt.hash(this.password, 10);
  }
  next();
});

studentSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

/** Default student portal password is the date of birth in DDMMYYYY format. */
studentSchema.statics.defaultPasswordFor = function defaultPasswordFor(dob) {
  const d = new Date(dob);
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${dd}${mm}${d.getUTCFullYear()}`;
};

export default mongoose.model('Student', studentSchema);
