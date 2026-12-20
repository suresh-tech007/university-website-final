import mongoose from 'mongoose';
import { RESULT_STATUSES, SUBJECT_STATUSES } from '../config/constants.js';

const resultSubjectSchema = new mongoose.Schema(
  {
    subject: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject' },
    subjectName: { type: String, required: true, trim: true },
    subjectCode: { type: String, required: true, trim: true, uppercase: true },
    maxMarks: { type: Number, required: true },
    minMarks: { type: Number, required: true },
    internalMax: { type: Number, default: 0 },
    externalMax: { type: Number, default: 0 },
    internalMarks: { type: Number, default: null },
    externalMarks: { type: Number, default: null },
    obtainedMarks: { type: Number, required: true, default: 0 },
    percentage: { type: Number, default: 0 },
    grade: { type: String, default: 'F' },
    gradePoint: { type: Number, default: 0 },
    status: { type: String, enum: SUBJECT_STATUSES, default: 'FAIL' },
  },
  { _id: false }
);

const revisionSchema = new mongoose.Schema(
  {
    action: { type: String, required: true },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    changedByName: { type: String, default: '' },
    at: { type: Date, default: Date.now },
    before: { type: mongoose.Schema.Types.Mixed },
    after: { type: mongoose.Schema.Types.Mixed },
    note: { type: String, default: '' },
  },
  { _id: true }
);

const versionSnapshotSchema = new mongoose.Schema(
  {
    version: { type: Number, required: true },
    marksheetNumber: { type: String, default: '' },
    verificationId: { type: String, default: '' },
    subjects: { type: [resultSubjectSchema], default: [] },
    totalMax: { type: Number, default: 0 },
    totalObtained: { type: Number, default: 0 },
    percentage: { type: Number, default: 0 },
    grade: { type: String, default: 'F' },
    status: { type: String, default: 'FAIL' },
    isPublished: { type: Boolean, default: false },
    publishedAt: { type: Date },
    issueDate: { type: Date },
    reason: { type: String, default: '' },
    changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    changedByName: { type: String, default: '' },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const resultSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'Student', required: true, index: true },
    enrollmentNo: { type: String, required: true, uppercase: true, trim: true, index: true },
    studentName: { type: String, required: true, trim: true },
    fatherName: { type: String, default: '', trim: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    courseName: { type: String, required: true, trim: true },
    centre: { type: mongoose.Schema.Types.ObjectId, ref: 'Centre', required: true, index: true },
    centreName: { type: String, default: '', trim: true },
    examSession: { type: mongoose.Schema.Types.ObjectId, ref: 'ExamSession', required: true, index: true },
    examSessionName: { type: String, required: true, trim: true },
    academicYear: { type: String, required: true, trim: true },
    term: { type: Number, required: true, min: 1, max: 12 },
    termLabel: { type: String, default: '' },
    subjects: { type: [resultSubjectSchema], default: [] },
    totalMax: { type: Number, default: 0 },
    totalObtained: { type: Number, default: 0 },
    percentage: { type: Number, default: 0 },
    grade: { type: String, default: 'F' },
    gradePoint: { type: Number, default: 0 },
    status: { type: String, enum: RESULT_STATUSES, default: 'FAIL', index: true },
    isPublished: { type: Boolean, default: false, index: true },
    publishedAt: { type: Date },
    publishedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    // How the sheet was created: quick (assisted/import) or manual (subject-by-subject)
    entryMode: { type: String, enum: ['quick', 'manual'], default: 'manual' },
    // Verification against approved examination records before publication
    verified: { type: Boolean, default: false, index: true },
    verifiedAt: { type: Date },
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    withheld: { type: Boolean, default: false },
    // Marksheet identity: a new version + verification ID is issued after an approved correction
    marksheetNumber: { type: String, unique: true, sparse: true, index: true },
    marksheetVersion: { type: Number, default: 1, min: 1 },
    previousVersions: { type: [versionSnapshotSchema], default: [] },
    supersededVerificationIds: { type: [String], default: [] },
    verificationId: { type: String, unique: true, sparse: true, index: true },
    issueDate: { type: Date },
    revisions: { type: [revisionSchema], default: [] },
    enteredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    lastEditedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

resultSchema.index({ student: 1, examSession: 1, term: 1 }, { unique: true });
resultSchema.index({ examSession: 1, course: 1, term: 1, isPublished: 1 });
resultSchema.index({ enrollmentNo: 1, examSession: 1, isPublished: 1 });

export default mongoose.model('Result', resultSchema);
