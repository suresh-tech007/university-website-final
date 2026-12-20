import ExamSession from '../models/ExamSession.js';
import Subject from '../models/Subject.js';
import ExamSchedule from '../models/ExamSchedule.js';
import Course from '../models/Course.js';
import Result from '../models/Result.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess, sendCreated } from '../utils/apiResponse.js';
import { parsePagination, buildMeta, escapeRegex, buildSort } from '../utils/pagination.js';
import { logActivity } from '../services/auditService.js';

/* ------------------------------ Exam sessions ------------------------------ */

export const listSessions = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20 });
  const filter = {};
  if (req.query.search) {
    const rx = new RegExp(escapeRegex(req.query.search), 'i');
    filter.$or = [{ name: rx }, { code: rx }, { academicYear: rx }];
  }
  if (req.query.status === 'active') filter.isActive = true;
  if (req.query.status === 'inactive') filter.isActive = false;
  const [sessions, total] = await Promise.all([
    ExamSession.find(filter).sort(buildSort(req.query, ['startDate', 'name', 'createdAt'], 'startDate')).skip(skip).limit(limit).lean(),
    ExamSession.countDocuments(filter),
  ]);
  const counts = await Result.aggregate([
    { $match: { examSession: { $in: sessions.map((s) => s._id) } } },
    { $group: { _id: '$examSession', results: { $sum: 1 }, published: { $sum: { $cond: ['$isPublished', 1, 0] } } } },
  ]);
  const map = new Map(counts.map((c) => [String(c._id), c]));
  return sendSuccess(res, {
    data: { sessions: sessions.map((s) => ({ ...s, resultCount: map.get(String(s._id))?.results || 0, publishedCount: map.get(String(s._id))?.published || 0 })) },
    meta: buildMeta({ total, page, limit }),
  });
});

export const publicSessions = asyncHandler(async (_req, res) => {
  const sessions = await ExamSession.find({ isActive: true })
    .select('name code academicYear startDate endDate resultPublishDate').sort({ startDate: -1 }).lean();
  return sendSuccess(res, { data: { sessions } });
});

export const createSession = asyncHandler(async (req, res) => {
  const body = req.body;
  const duplicate = await ExamSession.exists({ code: String(body.code).toUpperCase() });
  if (duplicate) throw ApiError.conflict('An examination session with this code already exists');
  const session = await ExamSession.create({
    name: body.name, code: body.code, academicYear: body.academicYear, startDate: body.startDate,
    endDate: body.endDate, resultPublishDate: body.resultPublishDate || undefined,
    isActive: body.isActive ?? true, createdBy: req.user._id,
  });
  await logActivity(req, { action: 'exam_session_create', module: 'examinations', description: `Created exam session ${session.code}`, targetId: session._id });
  return sendCreated(res, { message: 'Examination session created', data: { session } });
});

export const updateSession = asyncHandler(async (req, res) => {
  const session = await ExamSession.findById(req.params.id);
  if (!session) throw ApiError.notFound('Examination session not found');
  const body = req.body;
  if (body.code && String(body.code).toUpperCase() !== session.code) {
    if (await ExamSession.exists({ code: String(body.code).toUpperCase(), _id: { $ne: session._id } })) {
      throw ApiError.conflict('Session code already in use');
    }
  }
  ['name', 'code', 'academicYear', 'startDate', 'endDate', 'isActive'].forEach((f) => { if (body[f] !== undefined) session[f] = body[f]; });
  if (body.resultPublishDate !== undefined) session.resultPublishDate = body.resultPublishDate || undefined;
  await session.save();
  await logActivity(req, { action: 'exam_session_update', module: 'examinations', description: `Updated exam session ${session.code}`, targetId: session._id });
  return sendSuccess(res, { message: 'Examination session updated', data: { session } });
});

export const deleteSession = asyncHandler(async (req, res) => {
  const session = await ExamSession.findById(req.params.id);
  if (!session) throw ApiError.notFound('Examination session not found');
  const results = await Result.countDocuments({ examSession: session._id });
  if (results > 0 || req.query.mode === 'deactivate') {
    session.isActive = false;
    await session.save();
    return sendSuccess(res, { message: `Session has ${results} result record(s) and was deactivated`, data: { deactivated: true } });
  }
  await ExamSchedule.deleteMany({ examSession: session._id });
  await session.deleteOne();
  await logActivity(req, { action: 'exam_session_delete', module: 'examinations', description: `Deleted exam session ${session.code}`, targetId: session._id });
  return sendSuccess(res, { message: 'Examination session deleted', data: { deleted: true } });
});

/* --------------------------------- Subjects -------------------------------- */

export const listSubjects = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 25 });
  const filter = {};
  if (req.query.search) {
    const rx = new RegExp(escapeRegex(req.query.search), 'i');
    filter.$or = [{ name: rx }, { code: rx }];
  }
  if (req.query.course) filter.course = req.query.course;
  if (req.query.term) filter.term = Number(req.query.term);
  if (req.query.status === 'active') filter.isActive = true;
  if (req.query.status === 'inactive') filter.isActive = false;
  const [subjects, total] = await Promise.all([
    Subject.find(filter).populate('course', 'name code structure totalTerms').sort({ course: 1, term: 1, code: 1 }).skip(skip).limit(limit).lean(),
    Subject.countDocuments(filter),
  ]);
  return sendSuccess(res, { data: { subjects }, meta: buildMeta({ total, page, limit }) });
});

export const createSubject = asyncHandler(async (req, res) => {
  const body = req.body;
  const course = await Course.findById(body.course);
  if (!course) throw ApiError.badRequest('Selected course does not exist');
  if (body.term > course.totalTerms) throw ApiError.badRequest(`Course ${course.code} has only ${course.totalTerms} term(s)`);
  if (body.internalMax && body.externalMax && Number(body.internalMax) + Number(body.externalMax) !== Number(body.maxMarks)) {
    throw ApiError.badRequest('Internal maximum + external maximum must equal maximum marks');
  }
  if (await Subject.exists({ course: body.course, code: String(body.code).toUpperCase() })) {
    throw ApiError.conflict('A subject with this code already exists for the course');
  }
  const subject = await Subject.create({
    name: body.name, code: body.code, course: body.course, term: body.term, maxMarks: body.maxMarks,
    minMarks: body.minMarks, internalMax: body.internalMax || 0, externalMax: body.externalMax || 0,
    credits: body.credits || 0, isActive: body.isActive ?? true,
  });
  await logActivity(req, { action: 'subject_create', module: 'examinations', description: `Created subject ${subject.code}`, targetId: subject._id });
  return sendCreated(res, { message: 'Subject created', data: { subject } });
});

export const updateSubject = asyncHandler(async (req, res) => {
  const subject = await Subject.findById(req.params.id);
  if (!subject) throw ApiError.notFound('Subject not found');
  const body = req.body;
  if (body.code && String(body.code).toUpperCase() !== subject.code) {
    if (await Subject.exists({ course: body.course || subject.course, code: String(body.code).toUpperCase(), _id: { $ne: subject._id } })) {
      throw ApiError.conflict('Subject code already exists for this course');
    }
  }
  const nextMax = Number(body.maxMarks ?? subject.maxMarks);
  const nextInternal = Number(body.internalMax ?? subject.internalMax);
  const nextExternal = Number(body.externalMax ?? subject.externalMax);
  if (nextInternal && nextExternal && nextInternal + nextExternal !== nextMax) {
    throw ApiError.badRequest('Internal maximum + external maximum must equal maximum marks');
  }
  ['name', 'code', 'term', 'maxMarks', 'minMarks', 'internalMax', 'externalMax', 'credits', 'isActive'].forEach((f) => {
    if (body[f] !== undefined) subject[f] = body[f];
  });
  if (Number(subject.minMarks) > Number(subject.maxMarks)) throw ApiError.badRequest('Minimum marks cannot exceed maximum marks');
  await subject.save();
  await logActivity(req, { action: 'subject_update', module: 'examinations', description: `Updated subject ${subject.code}`, targetId: subject._id });
  return sendSuccess(res, { message: 'Subject updated', data: { subject } });
});

export const deleteSubject = asyncHandler(async (req, res) => {
  const subject = await Subject.findById(req.params.id);
  if (!subject) throw ApiError.notFound('Subject not found');
  const used = await Result.countDocuments({ 'subjects.subject': subject._id });
  if (used > 0 || req.query.mode === 'deactivate') {
    subject.isActive = false;
    await subject.save();
    return sendSuccess(res, { message: 'Subject is referenced by results and was deactivated', data: { deactivated: true } });
  }
  await ExamSchedule.deleteMany({ subject: subject._id });
  await subject.deleteOne();
  await logActivity(req, { action: 'subject_delete', module: 'examinations', description: `Deleted subject ${subject.code}`, targetId: subject._id });
  return sendSuccess(res, { message: 'Subject deleted', data: { deleted: true } });
});

/* ------------------------------ Exam schedules ----------------------------- */

export const listSchedules = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 25 });
  const filter = {};
  ['examSession', 'course', 'centre'].forEach((k) => { if (req.query[k]) filter[k] = req.query[k]; });
  if (req.query.term) filter.term = Number(req.query.term);
  const [schedules, total] = await Promise.all([
    ExamSchedule.find(filter)
      .populate('examSession', 'name code academicYear')
      .populate('course', 'name code structure')
      .populate('subject', 'name code maxMarks')
      .populate('centre', 'name code')
      .sort({ examDate: 1, startTime: 1 }).skip(skip).limit(limit).lean(),
    ExamSchedule.countDocuments(filter),
  ]);
  return sendSuccess(res, { data: { schedules }, meta: buildMeta({ total, page, limit }) });
});

export const publicSchedules = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.examSession) filter.examSession = req.query.examSession;
  if (req.query.course) filter.course = req.query.course;
  if (req.query.term) filter.term = Number(req.query.term);
  const schedules = await ExamSchedule.find(filter)
    .populate('examSession', 'name code academicYear')
    .populate('course', 'name code structure')
    .populate('subject', 'name code')
    .populate('centre', 'name code')
    .sort({ examDate: 1, startTime: 1 }).limit(500).lean();
  return sendSuccess(res, { data: { schedules } });
});

export const createSchedule = asyncHandler(async (req, res) => {
  const body = req.body;
  const [session, course, subject] = await Promise.all([
    ExamSession.findById(body.examSession), Course.findById(body.course), Subject.findById(body.subject),
  ]);
  if (!session) throw ApiError.badRequest('Examination session not found');
  if (!course) throw ApiError.badRequest('Course not found');
  if (!subject) throw ApiError.badRequest('Subject not found');
  if (String(subject.course) !== String(course._id)) throw ApiError.badRequest('Subject does not belong to the selected course');
  if (subject.term !== Number(body.term)) throw ApiError.badRequest(`Subject ${subject.code} belongs to term ${subject.term}`);
  const duplicate = await ExamSchedule.exists({ examSession: body.examSession, course: body.course, term: body.term, subject: body.subject });
  if (duplicate) throw ApiError.conflict('A schedule already exists for this session, course, term and subject');
  const schedule = await ExamSchedule.create({
    examSession: body.examSession, course: body.course, term: body.term, subject: body.subject,
    examDate: body.examDate, startTime: body.startTime, durationMinutes: body.durationMinutes,
    centre: body.centre || null, notes: body.notes || '', createdBy: req.user._id,
  });
  await logActivity(req, { action: 'schedule_create', module: 'examinations', description: `Scheduled ${subject.code} for ${session.code}`, targetId: schedule._id });
  return sendCreated(res, { message: 'Examination schedule created', data: { schedule } });
});

export const updateSchedule = asyncHandler(async (req, res) => {
  const schedule = await ExamSchedule.findById(req.params.id);
  if (!schedule) throw ApiError.notFound('Schedule not found');
  ['examDate', 'startTime', 'durationMinutes', 'centre', 'notes'].forEach((f) => {
    if (req.body[f] !== undefined) schedule[f] = req.body[f];
  });
  await schedule.save();
  await logActivity(req, { action: 'schedule_update', module: 'examinations', description: 'Updated examination schedule', targetId: schedule._id });
  return sendSuccess(res, { message: 'Schedule updated', data: { schedule } });
});

export const deleteSchedule = asyncHandler(async (req, res) => {
  const schedule = await ExamSchedule.findById(req.params.id);
  if (!schedule) throw ApiError.notFound('Schedule not found');
  await schedule.deleteOne();
  await logActivity(req, { action: 'schedule_delete', module: 'examinations', description: 'Deleted examination schedule', targetId: schedule._id });
  return sendSuccess(res, { message: 'Schedule deleted', data: { deleted: true } });
});
