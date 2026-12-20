import Result from '../models/Result.js';
import Student from '../models/Student.js';
import Subject from '../models/Subject.js';
import ExamSession from '../models/ExamSession.js';
import Course from '../models/Course.js';
import Centre from '../models/Centre.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess, sendCreated } from '../utils/apiResponse.js';
import { parsePagination, buildMeta, escapeRegex, buildSort } from '../utils/pagination.js';
import { logActivity } from '../services/auditService.js';
import { isCentreScoped } from '../middleware/authorize.js';
import {
  saveResultSheet, saveManyResultSheets, publishSheets, unpublishSheets, validateResultRows, validateResultRowsDetailed,
  applyResultImport, verifySheets, correctPublishedResult, buildMarksheetData,
  recalculateSheet, uniqueVerificationId, termLabelFor,
} from '../services/resultService.js';
import { getGradeScale } from '../services/settingsService.js';
import { generateMarksheetPDF } from '../services/pdfService.js';
import {
  readSpreadsheet, normalizeResultRow, buildWorkbook, resultImportTemplate, resultEntryTemplate, EXPORT_COLUMNS,
} from '../services/excelService.js';
import { parseDate } from '../utils/dates.js';
import config from '../config/env.js';

const STUDENT_POPULATE = [
  { path: 'course', select: 'name code structure totalTerms' },
  { path: 'centre', select: 'name code' },
];

function scopeCentre(req, filter) {
  if (!isCentreScoped(req.user)) return filter;
  return { ...filter, centre: { $in: req.centreIds || [] } };
}

export const attachResultScope = asyncHandler(async (req, _res, next) => {
  if (isCentreScoped(req.user)) {
    const centres = await Centre.find({ manager: req.user._id }).select('_id').lean();
    req.centreIds = centres.map((c) => c._id);
  }
  next();
});

function buildListFilter(query) {
  const filter = {};
  if (query.search) {
    const rx = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ enrollmentNo: rx }, { studentName: rx }, { fatherName: rx }];
  }
  ['examSession', 'course', 'centre', 'status', 'term', 'academicYear', 'entryMode'].forEach((key) => {
    if (query[key]) filter[key] = key === 'term' ? Number(query[key]) : query[key];
  });
  if (query.isPublished === 'true') filter.isPublished = true;
  if (query.isPublished === 'false') filter.isPublished = false;
  if (query.verified === 'true') filter.verified = true;
  if (query.verified === 'false') filter.verified = false;
  if (query.corrected === 'true') filter.marksheetVersion = { $gt: 1 };
  if (query.needsCorrection === 'true') filter.isPublished = false;
  return filter;
}

/* --------------------------------- Listing -------------------------------- */

export const listResults = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 15 });
  const filter = scopeCentre(req, buildListFilter(req.query));
  const [results, total] = await Promise.all([
    Result.find(filter)
      .select('-revisions -subjects')
      .sort(buildSort(req.query, ['createdAt', 'percentage', 'enrollmentNo', 'studentName', 'updatedAt'], 'updatedAt'))
      .skip(skip).limit(limit).lean(),
    Result.countDocuments(filter),
  ]);
  return sendSuccess(res, { data: { results }, meta: buildMeta({ total, page, limit }) });
});

export const resultSummary = asyncHandler(async (req, res) => {
  const match = scopeCentre(req, buildListFilter(req.query));
  const [summary] = await Result.aggregate([
    { $match: match },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        published: { $sum: { $cond: ['$isPublished', 1, 0] } },
        unpublished: { $sum: { $cond: ['$isPublished', 0, 1] } },
        pass: { $sum: { $cond: [{ $eq: ['$status', 'PASS'] }, 1, 0] } },
        fail: { $sum: { $cond: [{ $eq: ['$status', 'FAIL'] }, 1, 0] } },
        backlog: { $sum: { $cond: [{ $eq: ['$status', 'BACKLOG'] }, 1, 0] } },
        absent: { $sum: { $cond: [{ $eq: ['$status', 'ABSENT'] }, 1, 0] } },
        withheld: { $sum: { $cond: [{ $eq: ['$status', 'WITHHELD'] }, 1, 0] } },
        verified: { $sum: { $cond: ['$verified', 1, 0] } },
        unverified: { $sum: { $cond: ['$verified', 0, 1] } },
        corrections: { $sum: { $cond: [{ $gt: ['$marksheetVersion', 1] }, 1, 0] } },
        avgPercentage: { $avg: '$percentage' },
      },
    },
  ]);
  const data = summary || {
    total: 0, published: 0, unpublished: 0, pass: 0, fail: 0, backlog: 0, absent: 0, withheld: 0,
    verified: 0, unverified: 0, corrections: 0, avgPercentage: 0,
  };
  delete data._id;
  data.passPercentage = data.total ? Math.round((data.pass / data.total) * 10000) / 100 : 0;
  data.avgPercentage = Math.round((data.avgPercentage || 0) * 100) / 100;
  return sendSuccess(res, { data });
});

export const getResult = asyncHandler(async (req, res) => {
  const result = await Result.findOne(scopeCentre(req, { _id: req.params.id }))
    .populate('publishedBy', 'name role').populate('enteredBy', 'name role').lean();
  if (!result) throw ApiError.notFound('Result not found');
  return sendSuccess(res, { data: { result } });
});

export const deleteResult = asyncHandler(async (req, res) => {
  const result = await Result.findOne(scopeCentre(req, { _id: req.params.id }));
  if (!result) throw ApiError.notFound('Result not found');
  if (result.isPublished) throw ApiError.conflict('Unpublish the result before deleting it');
  await result.deleteOne();
  await logActivity(req, {
    action: 'result_delete', module: 'results',
    description: `Deleted result ${result.enrollmentNo} (${result.examSessionName}, ${result.termLabel})`, targetId: result._id,
  });
  return sendSuccess(res, { message: 'Result deleted', data: { deleted: true } });
});

/* ------------------------------- Manual entry ------------------------------ */

/**
 * Returns the data needed by the result entry screen for a student + session + term:
 * the student's subjects for that term, defaults, and any existing sheet.
 */
export const entryContext = asyncHandler(async (req, res) => {
  const { studentId, examSessionId, term } = req.query;
  if (!studentId || !examSessionId || !term) throw ApiError.badRequest('studentId, examSessionId and term are required');
  const [student, session] = await Promise.all([
    Student.findById(studentId).populate(STUDENT_POPULATE).lean(),
    ExamSession.findById(examSessionId).lean(),
  ]);
  if (!student) throw ApiError.notFound('Student not found');
  if (!session) throw ApiError.notFound('Examination session not found');
  if (isCentreScoped(req.user) && !(req.centreIds || []).some((id) => String(id) === String(student.centre?._id))) {
    throw ApiError.forbidden();
  }
  const termNo = Number(term);
  const course = student.course;
  if (!Number.isInteger(termNo) || termNo < 1 || termNo > (course?.totalTerms || 12)) {
    throw ApiError.badRequest(`Term must be between 1 and ${course?.totalTerms || 12}`);
  }
  const [subjects, existing] = await Promise.all([
    Subject.find({ course: student.course?._id, term: termNo, isActive: true }).sort({ code: 1 }).lean(),
    Result.findOne({ student: student._id, examSession: session._id, term: termNo }).lean(),
  ]);
  return sendSuccess(res, {
    data: {
      student,
      session,
      term: termNo,
      termLabel: termLabelFor(course, termNo),
      subjects,
      existing: existing || null,
    },
  });
});

export const saveEntry = asyncHandler(async (req, res) => {
  const { studentId, examSessionId, term, subjects, note } = req.body;
  const [student, session] = await Promise.all([
    Student.findById(studentId).populate(STUDENT_POPULATE),
    ExamSession.findById(examSessionId),
  ]);
  if (!student) throw ApiError.notFound('Student not found');
  if (!session) throw ApiError.notFound('Examination session not found');
  if (isCentreScoped(req.user) && !(req.centreIds || []).some((id) => String(id) === String(student.centre?._id))) {
    throw ApiError.forbidden();
  }
  if (student.status === 'cancelled') throw ApiError.badRequest('Cannot enter results for a cancelled student');

  const existing = await Result.findOne({ student: student._id, examSession: session._id, term: Number(term) });
  const sheet = await saveResultSheet({
    student, examSession: session, term: Number(term), subjects, user: req.user, note, source: 'manual',
  });
  await logActivity(req, {
    action: existing ? 'result_update' : 'result_create', module: 'results',
    description: `${existing ? 'Updated' : 'Entered'} result for ${student.enrollmentNo} (${session.code}, term ${term})`, targetId: sheet._id,
  });
  return sendSuccess(res, {
    status: existing ? 200 : 201,
    message: existing ? 'Result updated successfully' : 'Result saved successfully',
    data: { result: sheet },
  });
});

export const updateResult = asyncHandler(async (req, res) => {
  const existing = await Result.findOne(scopeCentre(req, { _id: req.params.id }));
  if (!existing) throw ApiError.notFound('Result not found');
  const student = await Student.findById(existing.student).populate(STUDENT_POPULATE);
  if (!student) throw ApiError.notFound('Student not found');
  const session = await ExamSession.findById(existing.examSession);
  const { subjects, note } = req.body;
  const sheet = await saveResultSheet({
    student, examSession: session, term: existing.term, subjects, user: req.user, note: note || '', source: 'manual',
  });
  await logActivity(req, {
    action: 'result_update', module: 'results',
    description: `Updated result for ${existing.enrollmentNo} (${existing.examSessionName}, ${existing.termLabel})`, targetId: sheet._id,
  });
  return sendSuccess(res, { message: 'Result updated successfully', data: { result: sheet } });
});

/* ------------------------------- Quick entry ------------------------------- */

/**
 * Class-level context for Quick Result Entry: the students of a course
 * (optionally filtered by centre) for a session + term, the subject structure,
 * and any existing sheets. Nothing is generated — marks must be entered or
 * imported from approved records.
 */
export const quickEntryContext = asyncHandler(async (req, res) => {
  const { examSessionId, courseId, term, centreId } = req.query;
  if (!examSessionId || !courseId || !term) throw ApiError.badRequest('examSessionId, courseId and term are required');
  const [session, course] = await Promise.all([
    ExamSession.findById(examSessionId).lean(),
    Course.findById(courseId).lean(),
  ]);
  if (!session) throw ApiError.notFound('Examination session not found');
  if (!course) throw ApiError.notFound('Course not found');
  const termNo = Number(term);
  if (!Number.isInteger(termNo) || termNo < 1 || termNo > (course.totalTerms || 12)) {
    throw ApiError.badRequest(`Term must be between 1 and ${course.totalTerms || 12}`);
  }

  const studentFilter = { course: course._id, status: 'active' };
  if (centreId) studentFilter.centre = centreId;
  if (isCentreScoped(req.user)) studentFilter.centre = { $in: req.centreIds || [] };

  const [students, subjects, existing] = await Promise.all([
    Student.find(studentFilter).select('fullName enrollmentNo fatherName motherName centre photo course').populate('centre', 'name code').sort({ enrollmentNo: 1 }).lean(),
    Subject.find({ course: course._id, term: termNo, isActive: true }).sort({ code: 1 }).lean(),
    Result.find({ course: course._id, examSession: session._id, term: termNo }).select('-revisions').lean(),
  ]);
  const existingByStudent = new Map(existing.map((r) => [String(r.student), r]));

  return sendSuccess(res, {
    data: {
      session,
      course,
      term: termNo,
      termLabel: termLabelFor(course, termNo),
      subjects,
      students: students.map((s) => ({
        ...s,
        existing: existingByStudent.get(String(s._id)) || null,
      })),
    },
  });
});

/** Saves several students' sheets as drafts in one atomic operation. */
export const bulkSaveEntries = asyncHandler(async (req, res) => {
  const { entries, note } = req.body;
  if (!Array.isArray(entries) || !entries.length) throw ApiError.badRequest('At least one student entry is required');
  if (entries.length > 500) throw ApiError.badRequest('Too many entries in one request (maximum 500)');
  for (const entry of entries) {
    if (isCentreScoped(req.user)) {
      // eslint-disable-next-line no-await-in-loop
      const student = await Student.findById(entry.studentId).select('centre').lean();
      if (!student || !(req.centreIds || []).some((id) => String(id) === String(student.centre))) throw ApiError.forbidden();
    }
  }
  const outcome = await saveManyResultSheets(entries, req.user, note || 'Quick result entry');
  await logActivity(req, {
    action: 'results_bulk_save', module: 'results',
    description: `Saved ${outcome.sheets} result sheet(s) via quick entry`, meta: { count: outcome.sheets },
  });
  return sendSuccess(res, {
    message: `${outcome.sheets} result sheet(s) saved as unpublished drafts`,
    data: outcome,
  });
});

/** Pre-filled Excel template: one row per student × subject for a class. */
export const downloadEntryTemplate = asyncHandler(async (req, res) => {
  const { examSessionId, courseId, term, centreId } = req.query;
  if (!examSessionId || !courseId || !term) throw ApiError.badRequest('examSessionId, courseId and term are required');
  const [session, course] = await Promise.all([
    ExamSession.findById(examSessionId).lean(), Course.findById(courseId).lean(),
  ]);
  if (!session) throw ApiError.notFound('Examination session not found');
  if (!course) throw ApiError.notFound('Course not found');
  const studentFilter = { course: course._id, status: 'active' };
  if (centreId) studentFilter.centre = centreId;
  if (isCentreScoped(req.user)) studentFilter.centre = { $in: req.centreIds || [] };
  const [students, subjects] = await Promise.all([
    Student.find(studentFilter).select('enrollmentNo').sort({ enrollmentNo: 1 }).lean(),
    Subject.find({ course: course._id, term: Number(term), isActive: true }).sort({ code: 1 }).lean(),
  ]);
  if (!subjects.length) throw ApiError.badRequest('No subjects are configured for this course and term');
  const buffer = await resultEntryTemplate({ sessionCode: session.code, term: Number(term), students, subjects });
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="marks-entry-${course.code}-term${term}.xlsx"`);
  return res.send(buffer);
});

/* --------------------------- Publish / Unpublish --------------------------- */

function resolveTargets(req) {
  const filter = scopeCentre(req, {});
  const { ids, examSession, course, term, centre } = req.body;
  if (Array.isArray(ids) && ids.length) return { _id: { $in: ids } };
  if (examSession) {
    const f = { ...filter, examSession };
    if (course) f.course = course;
    if (term) f.term = Number(term);
    if (centre) f.centre = centre;
    return f;
  }
  throw ApiError.badRequest('Provide result ids or an examination session to publish/unpublish');
}

export const publishResults = asyncHandler(async (req, res) => {
  const filter = resolveTargets(req);
  const sheets = await Result.find({ ...filter, isPublished: false });
  if (!sheets.length) throw ApiError.badRequest('No unpublished results matched the selection');
  const outcome = await publishSheets(sheets, req.user, req.body.note || '');
  await logActivity(req, {
    action: 'results_publish', module: 'results',
    description: `Published ${outcome.published} result sheet(s)`, meta: { count: outcome.published },
  });
  return sendSuccess(res, { message: `${outcome.published} result(s) published successfully`, data: outcome });
});

export const unpublishResults = asyncHandler(async (req, res) => {
  const filter = resolveTargets(req);
  const sheets = await Result.find({ ...filter, isPublished: true });
  if (!sheets.length) throw ApiError.badRequest('No published results matched the selection');
  const outcome = await unpublishSheets(sheets, req.user, req.body.note || '');
  await logActivity(req, {
    action: 'results_unpublish', module: 'results',
    description: `Unpublished ${outcome.unpublished} result sheet(s)`, meta: { count: outcome.unpublished },
  });
  return sendSuccess(res, { message: `${outcome.unpublished} result(s) unpublished`, data: outcome });
});

/* ------------------------------- Verification ------------------------------ */

export const verifyResults = asyncHandler(async (req, res) => {
  const filter = resolveTargets(req);
  const sheets = await Result.find({ ...filter, isPublished: false });
  if (!sheets.length) throw ApiError.badRequest('No unpublished results matched the selection');
  const outcome = await verifySheets(sheets, req.user, req.body.note || '');
  await logActivity(req, {
    action: 'results_verify', module: 'results',
    description: `Verified ${outcome.verified} result sheet(s) against approved examination records`,
    meta: { count: outcome.verified },
  });
  return sendSuccess(res, {
    message: `${outcome.verified} result(s) verified. They can now be published.`,
    data: outcome,
  });
});

/* ------------------------------- Correction -------------------------------- */

export const correctResult = asyncHandler(async (req, res) => {
  const existing = await Result.findOne(scopeCentre(req, { _id: req.params.id }));
  if (!existing) throw ApiError.notFound('Result not found');
  if (!existing.isPublished) {
    throw ApiError.badRequest('This result is not published. Edit the draft directly instead of using the correction workflow.');
  }
  const { subjects, reason } = req.body;
  const sheet = await correctPublishedResult({ result: existing, subjects, user: req.user, reason });
  await logActivity(req, {
    action: 'result_correction', module: 'results',
    description: `Correction saved for ${sheet.enrollmentNo} (${sheet.examSessionName}, ${sheet.termLabel}) — marksheet version ${sheet.marksheetVersion}`,
    targetId: sheet._id, meta: { version: sheet.marksheetVersion, reason: String(reason || '').slice(0, 200) },
  });
  return sendSuccess(res, {
    message: `Correction saved. Marksheet version ${sheet.marksheetVersion} created and the result returned to draft for verification and republication.`,
    data: { result: sheet },
  });
});

/* ----------------------------- Bulk import -------------------------------- */

export const downloadResultTemplate = asyncHandler(async (_req, res) => {
  const buffer = await resultImportTemplate();
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="result-import-template.xlsx"');
  return res.send(buffer);
});

/**
 * Validates an uploaded file and returns a preview without writing anything.
 * Invalid rows are reported individually; valid rows are grouped per sheet.
 */
export const previewResultImport = asyncHandler(async (req, res) => {
  if (!req.file) throw ApiError.badRequest('Please upload a CSV or Excel file');
  const rawRows = await readSpreadsheet(req.file.buffer, req.file.originalname);
  if (!rawRows.length) throw ApiError.badRequest('The uploaded file has no data rows');
  const rows = rawRows.map(normalizeResultRow);
  const { groups, errors } = await validateResultRowsDetailed(rows);

  const students = groups.map((g) => ({
    enrollmentNo: g.student.enrollmentNo,
    studentName: g.student.fullName,
    courseName: g.student.course?.name || '',
    centreName: g.student.centre?.name || '',
    term: g.term,
    termLabel: termLabelFor(g.student.course, g.term),
    examSessionName: g.session.name,
    subjects: g.rows.map((r) => ({
      subjectCode: r.subject.code,
      subjectName: r.subject.name,
      maxMarks: r.computed.maxMarks,
      minMarks: r.computed.minMarks,
      internalMarks: r.computed.internalMarks,
      externalMarks: r.computed.externalMarks,
      obtainedMarks: r.computed.obtainedMarks,
      grade: r.computed.grade,
      status: r.computed.status,
    })),
  }));

  return sendSuccess(res, {
    message: errors.length
      ? `Found ${errors.length} problem(s) in ${rows.length} row(s)`
      : `${rows.length} row(s) validated — ${students.length} result sheet(s) ready to import`,
    data: {
      fileName: req.file.originalname,
      totalRows: rows.length,
      sheets: students.length,
      valid: errors.length === 0,
      errors,
      preview: students,
      // Opaque token is not needed: the client re-uploads the same file after confirming.
    },
  });
});

export const importResults = asyncHandler(async (req, res) => {
  if (!req.file) throw ApiError.badRequest('Please upload a CSV or Excel file');
  const rawRows = await readSpreadsheet(req.file.buffer, req.file.originalname);
  if (!rawRows.length) throw ApiError.badRequest('The uploaded file has no data rows');
  const rows = rawRows.map(normalizeResultRow);
  const groups = await validateResultRows(rows);
  const outcome = await applyResultImport(groups, req.user, req.body.note || `Imported from ${req.file.originalname}`);
  await logActivity(req, {
    action: 'results_import', module: 'results',
    description: `Imported ${outcome.sheets} result sheet(s) / ${outcome.subjects} subject row(s) from ${req.file.originalname}`,
    meta: { sheets: outcome.sheets, subjects: outcome.subjects },
  });
  return sendSuccess(res, {
    message: `Import successful: ${outcome.sheets} result sheet(s) and ${outcome.subjects} subject entries saved as unpublished drafts`,
    data: outcome,
  });
});

/* --------------------------------- Export ---------------------------------- */

export const exportResults = asyncHandler(async (req, res) => {
  const filter = scopeCentre(req, buildListFilter(req.query));
  const results = await Result.find(filter).sort({ enrollmentNo: 1, term: 1 }).limit(10000).lean();
  const rows = results.map((r) => ({
    enrollmentNo: r.enrollmentNo, studentName: r.studentName, courseName: r.courseName, centreName: r.centreName,
    examSessionName: r.examSessionName, term: r.termLabel || r.term, subjectCount: r.subjects.length,
    totalMax: r.totalMax, totalObtained: r.totalObtained, percentage: r.percentage, grade: r.grade,
    status: r.status, isPublished: r.isPublished ? 'Yes' : 'No', verificationId: r.verificationId || '',
  }));
  const buffer = await buildWorkbook({ sheets: [{ name: 'Results', columns: EXPORT_COLUMNS.results, rows }] });
  await logActivity(req, { action: 'results_export', module: 'results', description: `Exported ${rows.length} result rows` });
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="results-${Date.now()}.xlsx"`);
  return res.send(buffer);
});

/* ----------------------------- Admin marksheet ----------------------------- */

/** JSON marksheet DTO — powers the same React template the student sees. */
export const adminMarksheetData = asyncHandler(async (req, res) => {
  const result = await Result.findOne(scopeCentre(req, { _id: req.params.id })).lean();
  if (!result) throw ApiError.notFound('Result not found');
  const data = await buildMarksheetData(result);
  return sendSuccess(res, { data: { marksheet: data, result } });
});

export const adminMarksheetPDF = asyncHandler(async (req, res) => {
  const result = await Result.findOne(scopeCentre(req, { _id: req.params.id })).lean();
  if (!result) throw ApiError.notFound('Result not found');
  const data = await buildMarksheetData(result);
  const pdf = await generateMarksheetPDF(data, { draft: !result.isPublished });
  const suffix = result.isPublished ? '' : '-DRAFT';
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="marksheet-${result.enrollmentNo}-${result.term}${suffix}.pdf"`);
  return res.send(pdf);
});

/* --------------------------------- Public ---------------------------------- */

const sanitizePublic = (r) => ({
  id: r._id,
  studentName: r.studentName,
  fatherName: r.fatherName,
  enrollmentNo: r.enrollmentNo,
  courseName: r.courseName,
  centreName: r.centreName,
  examSessionName: r.examSessionName,
  academicYear: r.academicYear,
  term: r.term,
  termLabel: r.termLabel,
  subjects: r.subjects.map((s) => ({
    subjectCode: s.subjectCode, subjectName: s.subjectName, maxMarks: s.maxMarks, minMarks: s.minMarks,
    internalMax: s.internalMax, externalMax: s.externalMax, internalMarks: s.internalMarks,
    externalMarks: s.externalMarks, obtainedMarks: s.obtainedMarks, grade: s.grade, status: s.status,
  })),
  totalMax: r.totalMax,
  totalObtained: r.totalObtained,
  percentage: r.percentage,
  grade: r.grade,
  status: r.status,
  verificationId: r.verificationId,
  marksheetNumber: r.marksheetNumber,
  marksheetVersion: r.marksheetVersion || 1,
  issueDate: r.issueDate || r.publishedAt,
});

export const publicResultOptions = asyncHandler(async (_req, res) => {
  const published = await Result.aggregate([
    { $match: { isPublished: true, verified: true } },
    { $group: { _id: { session: '$examSession', course: '$course' } } },
  ]);
  const sessionIds = [...new Set(published.map((p) => String(p._id.session)))];
  const courseIds = [...new Set(published.map((p) => String(p._id.course)))];
  const [sessions, courses] = await Promise.all([
    ExamSession.find({ _id: { $in: sessionIds } }).select('name code academicYear').sort({ startDate: -1 }).lean(),
    Course.find({ _id: { $in: courseIds } }).select('name code').sort({ name: 1 }).lean(),
  ]);
  return sendSuccess(res, {
    data: {
      sessions,
      courses,
      pairs: published.map((p) => ({ session: String(p._id.session), course: String(p._id.course) })),
    },
  });
});

export const publicCheckResult = asyncHandler(async (req, res) => {
  if (!config.publicResultsEnabled) throw ApiError.forbidden('Public result checking is currently disabled');
  const { examSession, course, enrollmentNo } = req.body;
  if (!examSession || !course || !enrollmentNo) {
    throw ApiError.badRequest('Examination session, course and enrollment number are required');
  }
  const enrollment = String(enrollmentNo).trim().toUpperCase();
  const results = await Result.find({
    examSession, course, enrollmentNo: enrollment, isPublished: true, verified: true,
  }).sort({ term: 1 }).lean();

  if (!results.length) {
    throw ApiError.notFound('No published result found for the provided details. Please check your enrollment number, course and examination session.');
  }
  return sendSuccess(res, {
    message: 'Result found',
    data: { results: results.map(sanitizePublic) },
  });
});

export const publicVerify = asyncHandler(async (req, res) => {
  const verificationId = String(req.params.verificationId).trim().toUpperCase();
  const result = await Result.findOne({ verificationId, isPublished: true, verified: true }).lean();
  if (!result) {
    // A corrected result keeps its old IDs so we can explain that the reference was superseded.
    const superseded = await Result.findOne({ supersededVerificationIds: verificationId })
      .select('marksheetVersion verificationId enrollmentNo').lean();
    if (superseded) {
      return sendSuccess(res, {
        data: {
          valid: false,
          superseded: true,
          message: `This verification reference was superseded by marksheet version ${superseded.marksheetVersion}. Please verify the current marksheet (${superseded.verificationId}).`,
        },
      });
    }
    return sendSuccess(res, {
      data: { valid: false, message: 'No published marksheet matches this verification ID.' },
    });
  }
  return sendSuccess(res, {
    data: {
      valid: true,
      verificationId: result.verificationId,
      marksheetNumber: result.marksheetNumber,
      marksheetVersion: result.marksheetVersion || 1,
      studentName: result.studentName,
      enrollmentNo: result.enrollmentNo,
      courseName: result.courseName,
      centreName: result.centreName,
      examSessionName: result.examSessionName,
      academicYear: result.academicYear,
      termLabel: result.termLabel,
      totalMax: result.totalMax,
      totalObtained: result.totalObtained,
      percentage: result.percentage,
      grade: result.grade,
      status: result.status,
      issueDate: result.issueDate || result.publishedAt,
      publishedAt: result.publishedAt,
    },
  });
});

/** Public JSON marksheet for the shared template (published + verified only). */
export const publicMarksheetData = asyncHandler(async (req, res) => {
  const result = await Result.findOne({
    verificationId: String(req.params.verificationId).trim().toUpperCase(), isPublished: true, verified: true,
  }).lean();
  if (!result) throw ApiError.notFound('Published marksheet not found for this verification ID');
  const data = await buildMarksheetData(result);
  return sendSuccess(res, { data: { marksheet: data } });
});

export const publicMarksheetPDF = asyncHandler(async (req, res) => {
  const result = await Result.findOne({
    verificationId: String(req.params.verificationId).trim().toUpperCase(), isPublished: true, verified: true,
  }).lean();
  if (!result) throw ApiError.notFound('Published result not found for this verification ID');
  const data = await buildMarksheetData(result);
  const pdf = await generateMarksheetPDF(data);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="marksheet-${result.enrollmentNo}.pdf"`);
  return res.send(pdf);
});

export { sanitizePublic, parseDate };