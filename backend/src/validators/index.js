import { body, param, query } from 'express-validator';
import {
  ROLES, STUDENT_STATUSES, NOTICE_CATEGORIES, DOCUMENT_CATEGORIES, COURSE_LEVELS,
  COURSE_STRUCTURES, GENDERS, PERSON_TYPES, GALLERY_CATEGORIES,
} from '../config/constants.js';

const objectId = (field, label = field) =>
  body(field).isMongoId().withMessage(`${label} must be a valid id`);

const email = (field = 'email') =>
  body(field).trim().isEmail().withMessage('Enter a valid email address').normalizeEmail();

const password = (field = 'password') =>
  body(field)
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    .matches(/[A-Za-z]/).withMessage('Password must include a letter')
    .matches(/\d/).withMessage('Password must include a number');

export const loginRules = [
  email(),
  body('password').notEmpty().withMessage('Password is required'),
];

export const changePasswordRules = [
  body('currentPassword').notEmpty().withMessage('Current password is required'),
  password('newPassword'),
];

export const forgotPasswordRules = [email()];

export const resetPasswordRules = [
  body('token').notEmpty().withMessage('Reset token is required'),
  password('password'),
];

export const studentCreateRules = [
  body('fullName').trim().notEmpty().withMessage('Full name is required').isLength({ max: 150 }),
  body('fatherName').trim().notEmpty().withMessage("Father's name is required"),
  body('motherName').trim().notEmpty().withMessage("Mother's name is required"),
  body('dob').isISO8601().withMessage('Date of birth must be a valid date'),
  body('gender').isIn(GENDERS).withMessage('Select a valid gender'),
  email(),
  body('mobile').trim().matches(/^[0-9+\-\s]{7,15}$/).withMessage('Enter a valid mobile number'),
  body('enrollmentNo').trim().notEmpty().withMessage('Enrollment number is required').isLength({ max: 40 }),
  objectId('course', 'Course'),
  objectId('centre', 'Study centre'),
  body('session').trim().notEmpty().withMessage('Admission session is required'),
  body('admissionDate').optional({ values: 'falsy' }).isISO8601().withMessage('Admission date must be valid'),
  body('status').optional().isIn(STUDENT_STATUSES).withMessage('Invalid student status'),
  body('email').custom((value, { req }) => value || req.body.email).optional(),
];

export const studentUpdateRules = [
  body('fullName').optional().trim().notEmpty().withMessage('Full name cannot be empty'),
  body('fatherName').optional().trim().notEmpty(),
  body('motherName').optional().trim().notEmpty(),
  body('dob').optional().isISO8601().withMessage('Date of birth must be a valid date'),
  body('gender').optional().isIn(GENDERS),
  body('email').optional().isEmail().withMessage('Enter a valid email'),
  body('mobile').optional().trim().matches(/^[0-9+\-\s]{7,15}$/).withMessage('Enter a valid mobile number'),
  body('enrollmentNo').optional().trim().notEmpty().isLength({ max: 40 }),
  body('course').optional().isMongoId().withMessage('Invalid course'),
  body('centre').optional().isMongoId().withMessage('Invalid study centre'),
  body('session').optional().trim().notEmpty(),
  body('status').optional().isIn(STUDENT_STATUSES),
  body('admissionDate').optional({ values: 'falsy' }).isISO8601(),
];

export const courseRules = [
  body('name').trim().notEmpty().withMessage('Course name is required').isLength({ max: 180 }),
  body('code').trim().notEmpty().withMessage('Course code is required').isLength({ max: 20 }),
  body('level').optional().isIn(COURSE_LEVELS),
  body('durationMonths').isInt({ min: 1, max: 96 }).withMessage('Duration must be between 1 and 96 months'),
  body('structure').optional().isIn(COURSE_STRUCTURES),
  body('totalTerms').isInt({ min: 1, max: 12 }).withMessage('Number of terms must be between 1 and 12'),
  body('eligibility').trim().notEmpty().withMessage('Eligibility criteria is required'),
  body('description').trim().notEmpty().withMessage('Description is required'),
  body('fees').optional().isFloat({ min: 0 }).withMessage('Fees cannot be negative'),
  body('seats').optional().isInt({ min: 0 }),
  body('isActive').optional().isBoolean(),
];

export const centreRules = [
  body('name').trim().notEmpty().withMessage('Centre name is required').isLength({ max: 180 }),
  body('code').trim().notEmpty().withMessage('Centre code is required').isLength({ max: 20 }),
  body('address.line1').trim().notEmpty().withMessage('Address is required'),
  body('address.city').trim().notEmpty().withMessage('City is required'),
  body('address.district').trim().notEmpty().withMessage('District is required'),
  body('address.pincode').trim().matches(/^\d{5,6}$/).withMessage('Enter a valid pincode'),
  body('contactPerson').trim().notEmpty().withMessage('Contact person is required'),
  body('phone').trim().notEmpty().withMessage('Phone is required'),
  body('email').trim().isEmail().withMessage('Enter a valid email'),
  body('manager').optional({ values: 'null' }).isMongoId().withMessage('Invalid manager'),
  body('capacity').optional().isInt({ min: 0 }),
  body('isActive').optional().isBoolean(),
];

export const examSessionRules = [
  body('name').trim().notEmpty().withMessage('Session name is required'),
  body('code').trim().notEmpty().withMessage('Session code is required'),
  body('academicYear').trim().notEmpty().withMessage('Academic year is required'),
  body('startDate').isISO8601().withMessage('Start date is required'),
  body('endDate').isISO8601().withMessage('End date is required')
    .custom((value, { req }) => new Date(value) >= new Date(req.body.startDate)).withMessage('End date must be after start date'),
  body('resultPublishDate').optional({ values: 'falsy' }).isISO8601(),
  body('isActive').optional().isBoolean(),
];

export const subjectRules = [
  body('name').trim().notEmpty().withMessage('Subject name is required'),
  body('code').trim().notEmpty().withMessage('Subject code is required'),
  objectId('course', 'Course'),
  body('term').isInt({ min: 1, max: 12 }).withMessage('Term must be between 1 and 12'),
  body('maxMarks').isFloat({ min: 1 }).withMessage('Maximum marks must be positive'),
  body('minMarks').isFloat({ min: 0 }).withMessage('Minimum marks cannot be negative')
    .custom((value, { req }) => Number(value) <= Number(req.body.maxMarks)).withMessage('Minimum marks cannot exceed maximum marks'),
  body('internalMax').optional().isFloat({ min: 0 }),
  body('externalMax').optional().isFloat({ min: 0 }),
  body('credits').optional().isFloat({ min: 0 }),
  body('isActive').optional().isBoolean(),
];

export const scheduleRules = [
  objectId('examSession', 'Examination session'),
  objectId('course', 'Course'),
  body('term').isInt({ min: 1, max: 12 }),
  objectId('subject', 'Subject'),
  body('examDate').isISO8601().withMessage('Exam date is required'),
  body('startTime').trim().notEmpty().withMessage('Start time is required'),
  body('durationMinutes').isInt({ min: 15 }).withMessage('Duration must be at least 15 minutes'),
  body('centre').optional({ values: 'null' }).isMongoId(),
];

export const resultEntryRules = [
  objectId('studentId', 'Student'),
  objectId('examSessionId', 'Examination session'),
  body('term').isInt({ min: 1, max: 12 }).withMessage('Term must be between 1 and 12'),
  body('subjects').isArray({ min: 1 }).withMessage('At least one subject is required'),
  body('subjects.*.subjectId').isMongoId().withMessage('Each subject must have a valid id'),
];

export const resultBulkRules = [
  body('entries').isArray({ min: 1, max: 500 }).withMessage('entries must contain between 1 and 500 student sheets'),
  body('entries.*.studentId').isMongoId().withMessage('Each entry needs a valid studentId'),
  body('entries.*.examSessionId').isMongoId().withMessage('Each entry needs a valid examSessionId'),
  body('entries.*.term').isInt({ min: 1, max: 12 }).withMessage('Each entry needs a term between 1 and 12'),
  body('entries.*.subjects').isArray({ min: 1 }).withMessage('Each entry needs at least one subject'),
  body('entries.*.subjects.*.subjectId').isMongoId().withMessage('Each subject must have a valid id'),
];

export const resultCorrectionRules = [
  body('reason').trim().isLength({ min: 5, max: 1000 })
    .withMessage('A correction reason of at least 5 characters is required'),
  body('subjects').isArray({ min: 1 }).withMessage('At least one subject is required'),
  body('subjects.*.subjectId').isMongoId().withMessage('Each subject must have a valid id'),
];

export const noticeRules = [
  body('title').trim().notEmpty().withMessage('Notice title is required').isLength({ max: 240 }),
  body('category').optional().isIn(NOTICE_CATEGORIES).withMessage('Invalid notice category'),
  body('content').trim().notEmpty().withMessage('Notice content is required'),
  body('summary').optional().isLength({ max: 500 }),
  body('publishDate').optional({ values: 'falsy' }).isISO8601(),
  body('expiryDate').optional({ values: 'falsy' }).isISO8601(),
  body('isPublished').optional().isBoolean(),
  body('isPinned').optional().isBoolean(),
];

export const documentRules = [
  body('title').trim().notEmpty().withMessage('Document title is required'),
  body('category').optional().isIn(DOCUMENT_CATEGORIES).withMessage('Invalid category'),
  body('description').optional().isLength({ max: 600 }),
  body('isActive').optional().isBoolean(),
];

export const pageRules = [
  body('title').trim().notEmpty().withMessage('Title is required'),
  body('subtitle').optional().isLength({ max: 300 }),
  body('body').optional(),
  body('sections').optional().isArray(),
];

export const personRules = [
  body('type').isIn(PERSON_TYPES).withMessage('Invalid person type'),
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('designation').trim().notEmpty().withMessage('Designation is required'),
  body('order').optional().isInt(),
  body('isActive').optional().isBoolean(),
];

export const faqRules = [
  body('question').trim().notEmpty().withMessage('Question is required'),
  body('answer').trim().notEmpty().withMessage('Answer is required'),
  body('category').optional().trim(),
  body('order').optional().isInt(),
];

export const galleryRules = [
  body('title').trim().notEmpty().withMessage('Title is required'),
  body('category').optional().isIn(GALLERY_CATEGORIES),
  body('caption').optional().isLength({ max: 300 }),
];

export const calendarRules = [
  body('title').trim().notEmpty().withMessage('Title is required'),
  body('startDate').isISO8601().withMessage('Start date is required'),
  body('endDate').optional({ values: 'falsy' }).isISO8601(),
  body('category').optional().trim(),
];

export const linkRules = [
  body('label').trim().notEmpty().withMessage('Label is required'),
  body('url').trim().isURL({ require_protocol: true }).withMessage('Enter a valid URL including https://'),
  body('order').optional().isInt(),
];

export const userRules = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  email(),
  body('role').isIn(Object.values(ROLES)).withMessage('Invalid role'),
  body('isActive').optional().isBoolean(),
  body('phone').optional().trim(),
];

export const userCreateRules = [...userRules, password('password')];

export const userUpdateRules = [
  body('name').optional().trim().notEmpty(),
  body('email').optional().isEmail().withMessage('Enter a valid email'),
  body('role').optional().isIn(Object.values(ROLES)).withMessage('Invalid role'),
  body('isActive').optional().isBoolean(),
];

export const studentPasswordResetRules = [
  body('password').optional().isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
];

export const studentProfileRules = [
  body('email').optional().isEmail().withMessage('Enter a valid email'),
  body('mobile').optional().trim().matches(/^[0-9+\-\s]{7,15}$/).withMessage('Enter a valid mobile number'),
  body('address').optional().custom((value) => {
    let addr = value;
    if (typeof addr === 'string') {
      try { addr = JSON.parse(addr); } catch { throw new Error('Invalid address'); }
    }
    if (addr === null || typeof addr !== 'object' || Array.isArray(addr)) throw new Error('Invalid address');
    if (addr.pincode && !/^\d{6}$/.test(String(addr.pincode))) throw new Error('PIN code must be 6 digits');
    return true;
  }),
];

export const idParam = [param('id').isMongoId().withMessage('Invalid id')];

export const paginationRules = [
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 200 }),
];

export default {
  loginRules, changePasswordRules, forgotPasswordRules, resetPasswordRules,
  studentCreateRules, studentUpdateRules, courseRules, centreRules, examSessionRules,
  subjectRules, scheduleRules, resultEntryRules, resultBulkRules, resultCorrectionRules, noticeRules, documentRules,
  pageRules, personRules, faqRules, galleryRules, calendarRules, linkRules,
  userRules, userCreateRules, userUpdateRules, studentProfileRules,
};
