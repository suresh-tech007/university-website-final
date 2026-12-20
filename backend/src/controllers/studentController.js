import Student from '../models/Student.js';
import Course from '../models/Course.js';
import Centre from '../models/Centre.js';
import Result from '../models/Result.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess, sendCreated } from '../utils/apiResponse.js';
import { parsePagination, buildMeta, escapeRegex, buildSort } from '../utils/pagination.js';
import { logActivity } from '../services/auditService.js';
import { uploadBuffer, deleteStoredFile } from '../services/storageService.js';
import {
  readSpreadsheet, normalizeStudentRow, buildWorkbook, studentImportTemplate, EXPORT_COLUMNS,
} from '../services/excelService.js';
import { parseDate, formatDate } from '../utils/dates.js';
import { isCentreScoped } from '../middleware/authorize.js';

const POPULATE = [
  { path: 'course', select: 'name code level durationMonths structure totalTerms' },
  { path: 'centre', select: 'name code address city' },
];

async function managedCentreIds(user) {
  if (!isCentreScoped(user)) return null;
  const centres = await Centre.find({ manager: user._id }).select('_id').lean();
  return centres.map((c) => c._id);
}

function scopeFilter(req, filter = {}) {
  if (!isCentreScoped(req.user)) return filter;
  return { ...filter, centre: { $in: req.centreIds || [] } };
}

export const attachCentreScope = asyncHandler(async (req, _res, next) => {
  if (isCentreScoped(req.user)) req.centreIds = await managedCentreIds(req.user);
  next();
});

export const listStudents = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 15 });
  const filter = {};
  if (req.query.search) {
    const rx = new RegExp(escapeRegex(req.query.search), 'i');
    filter.$or = [{ fullName: rx }, { enrollmentNo: rx }, { email: rx }, { mobile: rx }, { fatherName: rx }];
  }
  if (req.query.course) filter.course = req.query.course;
  if (req.query.centre) filter.centre = req.query.centre;
  if (req.query.session) filter.session = req.query.session;
  if (req.query.status) filter.status = req.query.status;
  if (req.query.gender) filter.gender = req.query.gender;

  const scoped = scopeFilter(req, filter);
  const [students, total] = await Promise.all([
    Student.find(scoped).populate(POPULATE).sort(buildSort(req.query, ['fullName', 'enrollmentNo', 'createdAt', 'admissionDate'], 'createdAt'))
      .skip(skip).limit(limit).lean(),
    Student.countDocuments(scoped),
  ]);

  return sendSuccess(res, {
    data: { students },
    meta: buildMeta({ total, page, limit }),
  });
});

export const studentFilterOptions = asyncHandler(async (req, res) => {
  const scoped = scopeFilter(req, {});
  const [sessions, courses, centres] = await Promise.all([
    Student.distinct('session', scoped),
    Course.find({ isActive: true }).select('name code').sort({ name: 1 }).lean(),
    Centre.find(isCentreScoped(req.user) ? { _id: { $in: req.centreIds || [] } } : {}).select('name code').sort({ name: 1 }).lean(),
  ]);
  return sendSuccess(res, { data: { sessions: sessions.filter(Boolean).sort(), courses, centres } });
});

export const getStudent = asyncHandler(async (req, res) => {
  const filter = scopeFilter(req, { _id: req.params.id });
  const student = await Student.findOne(filter).populate(POPULATE).lean();
  if (!student) throw ApiError.notFound('Student not found');
  const results = await Result.find({ student: student._id })
    .select('examSessionName term termLabel totalObtained totalMax percentage grade status isPublished verificationId')
    .sort({ createdAt: -1 }).lean();
  return sendSuccess(res, { data: { student, results } });
});

async function resolveReferences(courseId, centreId) {
  const [course, centre] = await Promise.all([
    Course.findById(courseId).select('name code totalTerms'),
    Centre.findById(centreId).select('name code'),
  ]);
  if (!course) throw ApiError.badRequest('Selected course does not exist');
  if (!centre) throw ApiError.badRequest('Selected study centre does not exist');
  return { course, centre };
}

export const createStudent = asyncHandler(async (req, res) => {
  const body = req.body;
  if (isCentreScoped(req.user) && !(req.centreIds || []).some((id) => String(id) === String(body.centre))) {
    throw ApiError.forbidden('You can only add students to a study centre you manage');
  }
  const exists = await Student.exists({ enrollmentNo: String(body.enrollmentNo).toUpperCase() });
  if (exists) throw ApiError.conflict(`Enrollment number ${body.enrollmentNo} already exists`);
  await resolveReferences(body.course, body.centre);

  const student = new Student({
    fullName: body.fullName,
    fatherName: body.fatherName,
    motherName: body.motherName,
    dob: parseDate(body.dob, { required: true }),
    gender: body.gender,
    email: body.email,
    mobile: body.mobile,
    address: {
      line1: body.address?.line1 || '',
      city: body.address?.city || '',
      district: body.address?.district || '',
      state: body.address?.state || 'West Bengal',
      pincode: body.address?.pincode || '',
    },
    enrollmentNo: body.enrollmentNo,
    course: body.course,
    centre: body.centre,
    session: body.session,
    admissionDate: body.admissionDate ? parseDate(body.admissionDate) : new Date(),
    status: body.status || 'active',
    createdBy: req.user._id,
  });
  await student.save();
  await logActivity(req, {
    action: 'student_create', module: 'students',
    description: `Added student ${student.fullName} (${student.enrollmentNo})`, targetId: student._id,
  });
  const populated = await Student.findById(student._id).populate(POPULATE).lean();
  return sendCreated(res, { message: 'Student added successfully', data: { student: populated } });
});

export const updateStudent = asyncHandler(async (req, res) => {
  const filter = scopeFilter(req, { _id: req.params.id });
  const student = await Student.findOne(filter);
  if (!student) throw ApiError.notFound('Student not found');
  const body = req.body;

  if (body.enrollmentNo && String(body.enrollmentNo).toUpperCase() !== student.enrollmentNo) {
    const duplicate = await Student.exists({ enrollmentNo: String(body.enrollmentNo).toUpperCase(), _id: { $ne: student._id } });
    if (duplicate) throw ApiError.conflict('Enrollment number already belongs to another student');
  }
  if (body.course) await resolveReferences(body.course, student.centre);

  const fields = ['fullName', 'fatherName', 'motherName', 'gender', 'email', 'mobile', 'enrollmentNo', 'session', 'status'];
  fields.forEach((field) => { if (body[field] !== undefined) student[field] = body[field]; });
  if (body.dob) student.dob = parseDate(body.dob, { required: true });
  if (body.admissionDate) student.admissionDate = parseDate(body.admissionDate);
  if (body.course) student.course = body.course;
  if (body.centre && !isCentreScoped(req.user)) student.centre = body.centre;
  if (body.address) {
    student.address = {
      line1: body.address.line1 ?? student.address.line1,
      city: body.address.city ?? student.address.city,
      district: body.address.district ?? student.address.district,
      state: body.address.state ?? student.address.state,
      pincode: body.address.pincode ?? student.address.pincode,
    };
  }
  await student.save();
  await logActivity(req, {
    action: 'student_update', module: 'students',
    description: `Updated student ${student.enrollmentNo}`, targetId: student._id,
  });
  const populated = await Student.findById(student._id).populate(POPULATE).lean();
  return sendSuccess(res, { message: 'Student updated successfully', data: { student: populated } });
});

export const deleteStudent = asyncHandler(async (req, res) => {
  const filter = scopeFilter(req, { _id: req.params.id });
  const student = await Student.findOne(filter);
  if (!student) throw ApiError.notFound('Student not found');

  const resultCount = await Result.countDocuments({ student: student._id });
  if (resultCount > 0 || req.query.mode === 'deactivate') {
    student.status = 'cancelled';
    await student.save();
    await logActivity(req, {
      action: 'student_deactivate', module: 'students',
      description: `Deactivated ${student.enrollmentNo}${resultCount ? ' (has result records)' : ''}`, targetId: student._id,
    });
    return sendSuccess(res, {
      message: resultCount
        ? 'Student has examination records and was deactivated instead of deleted'
        : 'Student deactivated',
      data: { deactivated: true },
    });
  }

  await student.deleteOne();
  await logActivity(req, {
    action: 'student_delete', module: 'students',
    description: `Deleted student ${student.enrollmentNo}`, targetId: student._id,
  });
  return sendSuccess(res, { message: 'Student deleted successfully', data: { deleted: true } });
});

export const uploadStudentFiles = asyncHandler(async (req, res) => {
  const filter = scopeFilter(req, { _id: req.params.id });
  const student = await Student.findOne(filter);
  if (!student) throw ApiError.notFound('Student not found');

  if (req.files?.photo?.[0]) {
    const file = req.files.photo[0];
    if (student.photo?.publicId) await deleteStoredFile(student.photo.publicId);
    const uploaded = await uploadBuffer(file.buffer, { folder: 'students', resourceType: 'image', filename: file.originalname });
    student.photo = {
      label: 'Photograph', url: uploaded.url, publicId: uploaded.publicId,
      originalName: file.originalname, mimeType: file.mimetype, size: file.size,
    };
  }
  if (req.files?.documents?.length) {
    for (const file of req.files.documents) {
      // eslint-disable-next-line no-await-in-loop
      const uploaded = await uploadBuffer(file.buffer, { folder: 'student-documents', filename: file.originalname });
      student.documents.push({
        label: req.body?.label || file.originalname, url: uploaded.url, publicId: uploaded.publicId,
        originalName: file.originalname, mimeType: file.mimetype, size: file.size,
      });
    }
  }
  if (!req.files?.photo?.[0] && !req.files?.documents?.length) {
    throw ApiError.badRequest('No files were uploaded');
  }
  await student.save();
  await logActivity(req, {
    action: 'student_files_upload', module: 'students',
    description: `Uploaded files for ${student.enrollmentNo}`, targetId: student._id,
  });
  return sendSuccess(res, { message: 'Files uploaded successfully', data: { student: student.toObject() } });
});

export const deleteStudentDocument = asyncHandler(async (req, res) => {
  const filter = scopeFilter(req, { _id: req.params.id });
  const student = await Student.findOne(filter);
  if (!student) throw ApiError.notFound('Student not found');
  const doc = student.documents.id(req.params.docId);
  if (!doc) throw ApiError.notFound('Document not found');
  await deleteStoredFile(doc.publicId);
  doc.deleteOne();
  await student.save();
  await logActivity(req, {
    action: 'student_document_delete', module: 'students',
    description: `Removed a document from ${student.enrollmentNo}`, targetId: student._id,
  });
  return sendSuccess(res, { message: 'Document removed' });
});

export const resetStudentPassword = asyncHandler(async (req, res) => {
  const filter = scopeFilter(req, { _id: req.params.id });
  const student = await Student.findOne(filter).select('+password');
  if (!student) throw ApiError.notFound('Student not found');

  if (req.body.password) {
    if (String(req.body.password).length < 6) throw ApiError.badRequest('Password must be at least 6 characters');
    student.password = req.body.password;
    student.mustChangePassword = true;
  } else {
    student.password = undefined;
    student.mustChangePassword = true;
  }
  await student.save();
  await logActivity(req, {
    action: 'student_password_reset', module: 'students',
    description: `Reset portal password for ${student.enrollmentNo}`, targetId: student._id,
  });
  return sendSuccess(res, {
    message: req.body.password ? 'Password reset' : 'Password reset to default date of birth (DDMMYYYY)',
    data: { defaultPassword: req.body.password ? undefined : Student.defaultPasswordFor(student.dob) },
  });
});

/* ----------------------------- Import / Export ----------------------------- */

export const downloadStudentTemplate = asyncHandler(async (_req, res) => {
  const buffer = await studentImportTemplate();
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="student-import-template.xlsx"');
  return res.send(buffer);
});

export const importStudents = asyncHandler(async (req, res) => {
  if (!req.file) throw ApiError.badRequest('Please upload a CSV or Excel file');
  const rawRows = await readSpreadsheet(req.file.buffer, req.file.originalname);
  if (!rawRows.length) throw ApiError.badRequest('The uploaded file has no data rows');

  const rows = rawRows.map(normalizeStudentRow);
  const errors = [];
  const seen = new Set();

  const courseCodes = [...new Set(rows.map((r) => r.courseCode).filter(Boolean))];
  const centreCodes = [...new Set(rows.map((r) => r.centreCode).filter(Boolean))];
  const enrollments = rows.map((r) => r.enrollmentNo).filter(Boolean);
  const [courses, centres, existing] = await Promise.all([
    Course.find({ code: { $in: courseCodes } }),
    Centre.find({ code: { $in: centreCodes } }),
    Student.find({ enrollmentNo: { $in: enrollments } }).select('enrollmentNo').lean(),
  ]);
  const courseMap = new Map(courses.map((c) => [c.code, c]));
  const centreMap = new Map(centres.map((c) => [c.code, c]));
  const existingSet = new Set(existing.map((s) => s.enrollmentNo));

  rows.forEach((row) => {
    const rowErrors = [];
    if (!row.enrollmentNo) rowErrors.push('Enrollment number is required');
    if (!row.fullName) rowErrors.push('Full name is required');
    if (!row.fatherName) rowErrors.push("Father's name is required");
    if (!row.motherName) rowErrors.push("Mother's name is required");
    if (!row.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)) rowErrors.push('Valid email is required');
    if (!row.mobile) rowErrors.push('Mobile number is required');
    if (!['Male', 'Female', 'Other'].includes(row.gender)) rowErrors.push('Gender must be Male, Female or Other');
    if (!row.session) rowErrors.push('Admission session is required');
    if (!row.courseCode || !courseMap.has(row.courseCode)) rowErrors.push(`Unknown course code: ${row.courseCode || '(missing)'}`);
    if (!row.centreCode || !centreMap.has(row.centreCode)) rowErrors.push(`Unknown centre code: ${row.centreCode || '(missing)'}`);
    if (existingSet.has(row.enrollmentNo)) rowErrors.push(`Enrollment ${row.enrollmentNo} already exists`);
    if (seen.has(row.enrollmentNo)) rowErrors.push(`Duplicate enrollment ${row.enrollmentNo} in file`);
    if (row.enrollmentNo) seen.add(row.enrollmentNo);
    try { row.dob = parseDate(row.dob, { required: true }); } catch (e) { rowErrors.push(e.message); }
    try { row.admissionDate = row.admissionDate ? parseDate(row.admissionDate) : new Date(); } catch (e) { rowErrors.push(e.message); }
    if (row.status && !['active', 'inactive', 'graduated', 'cancelled'].includes(row.status)) rowErrors.push('Invalid status');
    if (rowErrors.length) errors.push({ row: row.__row, enrollmentNo: row.enrollmentNo, message: rowErrors.join('; ') });
  });

  if (errors.length) {
    throw new ApiError(422, `Import failed with ${errors.length} error(s). No students were created.`, errors.slice(0, 200));
  }

  const createdIds = [];
  try {
    for (const row of rows) {
      const course = courseMap.get(row.courseCode);
      const centre = centreMap.get(row.centreCode);
      // eslint-disable-next-line no-await-in-loop
      const student = await Student.create({
        enrollmentNo: row.enrollmentNo, fullName: row.fullName, fatherName: row.fatherName,
        motherName: row.motherName, dob: row.dob, gender: row.gender, email: row.email, mobile: row.mobile,
        address: { line1: row.address, city: row.city, district: row.district, state: row.state, pincode: row.pincode },
        course: course._id, centre: centre._id, session: row.session, admissionDate: row.admissionDate,
        status: row.status || 'active', createdBy: req.user._id,
      });
      createdIds.push(student._id);
    }
  } catch (error) {
    if (createdIds.length) await Student.deleteMany({ _id: { $in: createdIds } });
    throw ApiError.badRequest(`Import failed and was rolled back: ${error.message}`);
  }

  await logActivity(req, {
    action: 'students_import', module: 'students',
    description: `Imported ${createdIds.length} students from ${req.file.originalname}`,
    meta: { count: createdIds.length },
  });
  return sendSuccess(res, { message: `${createdIds.length} students imported successfully`, data: { count: createdIds.length } });
});

export const exportStudents = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.search) {
    const rx = new RegExp(escapeRegex(req.query.search), 'i');
    filter.$or = [{ fullName: rx }, { enrollmentNo: rx }, { email: rx }, { mobile: rx }];
  }
  ['course', 'centre', 'session', 'status'].forEach((key) => { if (req.query[key]) filter[key] = req.query[key]; });
  const scoped = scopeFilter(req, filter);
  const students = await Student.find(scoped).populate(POPULATE).sort({ fullName: 1 }).limit(10000).lean();

  const rows = students.map((s) => ({
    enrollmentNo: s.enrollmentNo, fullName: s.fullName, fatherName: s.fatherName, motherName: s.motherName,
    dob: formatDate(s.dob), gender: s.gender, email: s.email, mobile: s.mobile,
    course: s.course?.name || '', centre: s.centre?.name || '', session: s.session,
    admissionDate: formatDate(s.admissionDate), status: s.status,
  }));
  const buffer = await buildWorkbook({ sheets: [{ name: 'Students', columns: EXPORT_COLUMNS.students, rows }] });
  await logActivity(req, { action: 'students_export', module: 'students', description: `Exported ${rows.length} student records` });
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="students-${Date.now()}.xlsx"`);
  return res.send(buffer);
});

export const studentStats = asyncHandler(async (req, res) => {
  const filter = scopeFilter(req, {});
  const [total, active, byStatus, byCourse] = await Promise.all([
    Student.countDocuments(filter),
    Student.countDocuments({ ...filter, status: 'active' }),
    Student.aggregate([{ $match: filter }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    Student.aggregate([
      { $match: filter },
      { $group: { _id: '$course', count: { $sum: 1 } } },
      { $lookup: { from: 'courses', localField: '_id', foreignField: '_id', as: 'course' } },
      { $unwind: { path: '$course', preserveNullAndEmptyArrays: true } },
      { $project: { name: '$course.name', code: '$course.code', count: 1 } },
      { $sort: { count: -1 } }, { $limit: 8 },
    ]),
  ]);
  return sendSuccess(res, { data: { total, active, byStatus, byCourse } });
});
