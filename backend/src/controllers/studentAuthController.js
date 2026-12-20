import Student from '../models/Student.js';
import Result from '../models/Result.js';
import Notice from '../models/Notice.js';
import Document from '../models/Document.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { studentToken, studentCookie, clearAuthCookies } from '../services/authService.js';
import { uploadBuffer, deleteStoredFile } from '../services/storageService.js';
import { generateMarksheetPDF } from '../services/pdfService.js';
import { buildMarksheetData } from '../services/resultService.js';

const publicStudent = (student) => ({
  id: student._id,
  fullName: student.fullName,
  enrollmentNo: student.enrollmentNo,
  fatherName: student.fatherName,
  motherName: student.motherName,
  dob: student.dob,
  gender: student.gender,
  email: student.email,
  mobile: student.mobile,
  address: student.address,
  photo: student.photo?.url || '',
  course: student.course,
  centre: student.centre,
  session: student.session,
  admissionDate: student.admissionDate,
  status: student.status,
  mustChangePassword: student.mustChangePassword,
  lastLoginAt: student.lastLoginAt,
});

export const login = asyncHandler(async (req, res) => {
  const enrollmentNo = String(req.body.enrollmentNo || '').trim().toUpperCase();
  const password = String(req.body.password || '');
  const student = await Student.findOne({ enrollmentNo })
    .select('+password')
    .populate('course', 'name code level durationMonths structure totalTerms')
    .populate('centre', 'name code address');
  if (!student) throw ApiError.unauthorized('Invalid enrollment number or password');
  if (student.status === 'cancelled' || student.status === 'inactive') {
    throw ApiError.forbidden('Your student account is inactive. Please contact your study centre.');
  }

  let valid = false;
  let usingDefault = false;
  if (student.password) {
    valid = await student.comparePassword(password);
  } else {
    usingDefault = password === Student.defaultPasswordFor(student.dob);
    valid = usingDefault;
  }
  if (!valid) throw ApiError.unauthorized('Invalid enrollment number or password');

  const token = studentToken(student);
  studentCookie(res, token);
  student.lastLoginAt = new Date();
  await student.save({ validateBeforeSave: false });

  return sendSuccess(res, {
    message: 'Signed in successfully',
    data: { student: publicStudent(student), usingDefaultPassword: usingDefault || student.mustChangePassword },
  });
});

export const logout = asyncHandler(async (_req, res) => {
  clearAuthCookies(res, { student: true });
  return sendSuccess(res, { message: 'Signed out' });
});

export const me = asyncHandler(async (req, res) =>
  sendSuccess(res, { data: { student: publicStudent(req.student) } }));

export const changePassword = asyncHandler(async (req, res) => {
  const student = await Student.findById(req.student._id).select('+password');
  const { currentPassword, newPassword } = req.body;
  let valid = false;
  if (student.password) valid = await student.comparePassword(currentPassword);
  else valid = currentPassword === Student.defaultPasswordFor(student.dob);
  if (!valid) throw ApiError.badRequest('Current password is incorrect');
  if (String(newPassword).length < 8) throw ApiError.badRequest('New password must be at least 8 characters');
  if (!/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
    throw ApiError.badRequest('New password must contain letters and numbers');
  }
  student.password = newPassword;
  student.mustChangePassword = false;
  await student.save();
  return sendSuccess(res, { message: 'Password changed successfully' });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const student = await Student.findById(req.student._id);
  ['email', 'mobile'].forEach((field) => {
    if (req.body[field] !== undefined) student[field] = req.body[field];
  });
  if (req.body.address !== undefined) {
    let addr = req.body.address;
    if (typeof addr === 'string') {
      try { addr = JSON.parse(addr); } catch { addr = null; }
    }
    if (addr && typeof addr === 'object') {
      const cur = student.address || {};
      student.address = {
        line1: addr.line1 ?? cur.line1 ?? '',
        city: addr.city ?? cur.city ?? '',
        district: addr.district ?? cur.district ?? '',
        state: addr.state ?? cur.state ?? 'West Bengal',
        pincode: addr.pincode ?? cur.pincode ?? '',
      };
    }
  }
  if (req.file) {
    if (student.photo?.publicId) await deleteStoredFile(student.photo.publicId);
    const uploaded = await uploadBuffer(req.file.buffer, {
      folder: 'students', resourceType: 'image', filename: req.file.originalname,
    });
    student.photo = {
      url: uploaded.url, publicId: uploaded.publicId, originalName: req.file.originalname,
      mimeType: req.file.mimetype, size: req.file.size, label: 'Photograph',
    };
  }
  await student.save();
  const refreshed = await Student.findById(student._id)
    .populate('course', 'name code level durationMonths structure totalTerms')
    .populate('centre', 'name code address');
  return sendSuccess(res, { message: 'Profile updated', data: { student: publicStudent(refreshed) } });
});

export const myResults = asyncHandler(async (req, res) => {
  const results = await Result.find({ student: req.student._id, isPublished: true, verified: true })
    .select('examSessionName academicYear term termLabel totalMax totalObtained percentage grade status verificationId issueDate courseName subjects')
    .sort({ createdAt: -1 })
    .lean();
  return sendSuccess(res, { data: { results } });
});

export const myResultDetail = asyncHandler(async (req, res) => {
  const result = await Result.findOne({ _id: req.params.id, student: req.student._id, isPublished: true, verified: true }).lean();
  if (!result) throw ApiError.notFound('Result not found');
  return sendSuccess(res, { data: { result } });
});

/** Same marksheet DTO that the admin preview and public portal render. */
export const myMarksheetData = asyncHandler(async (req, res) => {
  const result = await Result.findOne({ _id: req.params.id, student: req.student._id, isPublished: true, verified: true }).lean();
  if (!result) throw ApiError.notFound('Result not found or not yet published');
  const data = await buildMarksheetData(result);
  return sendSuccess(res, { data: { marksheet: data, result } });
});

export const downloadMyMarksheet = asyncHandler(async (req, res) => {
  const result = await Result.findOne({ _id: req.params.id, student: req.student._id, isPublished: true, verified: true }).lean();
  if (!result) throw ApiError.notFound('Result not found or not yet published');
  const data = await buildMarksheetData(result);
  const pdf = await generateMarksheetPDF(data);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="marksheet-${result.enrollmentNo}-${(result.termLabel || 'term').replace(/\s+/g, '')}.pdf"`);
  return res.send(pdf);
});

export const myNotices = asyncHandler(async (req, res) => {
  const now = new Date();
  const notices = await Notice.find({
    isPublished: true, publishDate: { $lte: now },
    $or: [{ expiryDate: null }, { expiryDate: { $gt: now } }],
  }).sort({ isPinned: -1, publishDate: -1 }).limit(50).lean();
  return sendSuccess(res, { data: { notices } });
});

export const myDocuments = asyncHandler(async (_req, res) => {
  const documents = await Document.find({ isActive: true }).sort({ createdAt: -1 }).lean();
  return sendSuccess(res, { data: { documents } });
});

export { publicStudent };
