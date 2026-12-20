import Course from '../models/Course.js';
import Student from '../models/Student.js';
import Subject from '../models/Subject.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess, sendCreated } from '../utils/apiResponse.js';
import { parsePagination, buildMeta, escapeRegex, buildSort } from '../utils/pagination.js';
import { logActivity } from '../services/auditService.js';
import { uploadBuffer } from '../services/storageService.js';

export const listCourses = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 50 });
  const filter = {};
  if (req.query.search) {
    const rx = new RegExp(escapeRegex(req.query.search), 'i');
    filter.$or = [{ name: rx }, { code: rx }, { eligibility: rx }];
  }
  if (req.query.level) filter.level = req.query.level;
  if (req.query.status === 'active') filter.isActive = true;
  if (req.query.status === 'inactive') filter.isActive = false;
  if (req.query.featured === 'true') filter.isFeatured = true;

  const [courses, total] = await Promise.all([
    Course.find(filter).sort(buildSort(req.query, ['name', 'code', 'createdAt', 'fees'], 'name')).skip(skip).limit(limit).lean(),
    Course.countDocuments(filter),
  ]);
  const counts = await Student.aggregate([
    { $match: { course: { $in: courses.map((c) => c._id) } } },
    { $group: { _id: '$course', students: { $sum: 1 }, active: { $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] } } } },
  ]);
  const countMap = new Map(counts.map((c) => [String(c._id), c]));
  return sendSuccess(res, {
    data: {
      courses: courses.map((c) => ({
        ...c,
        studentCount: countMap.get(String(c._id))?.students || 0,
        activeStudents: countMap.get(String(c._id))?.active || 0,
      })),
    },
    meta: buildMeta({ total, page, limit }),
  });
});

export const publicCourses = asyncHandler(async (req, res) => {
  const filter = { isActive: true };
  if (req.query.featured === 'true') filter.isFeatured = true;
  if (req.query.level) filter.level = req.query.level;
  const courses = await Course.find(filter)
    .select('name code level durationMonths structure totalTerms eligibility description fees seats isFeatured')
    .sort({ order: 1, name: 1 }).lean();
  return sendSuccess(res, { data: { courses } });
});

export const getCourse = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.id).lean();
  if (!course) throw ApiError.notFound('Course not found');
  const [subjects, studentCount] = await Promise.all([
    Subject.find({ course: course._id }).sort({ term: 1, code: 1 }).lean(),
    Student.countDocuments({ course: course._id }),
  ]);
  return sendSuccess(res, { data: { course: { ...course, subjects, studentCount } } });
});

export const publicCourseDetail = asyncHandler(async (req, res) => {
  const course = await Course.findOne({ _id: req.params.id, isActive: true })
    .select('name code level durationMonths structure totalTerms eligibility description syllabus syllabusFile fees seats isFeatured')
    .lean();
  if (!course) throw ApiError.notFound('Course not found');
  return sendSuccess(res, { data: { course } });
});

export const createCourse = asyncHandler(async (req, res) => {
  const body = req.body;
  const duplicate = await Course.exists({ $or: [{ code: String(body.code).toUpperCase() }, { name: body.name }] });
  if (duplicate) throw ApiError.conflict('A course with this name or code already exists');
  const course = await Course.create({
    name: body.name, code: body.code, level: body.level, durationMonths: body.durationMonths,
    structure: body.structure, totalTerms: body.totalTerms, eligibility: body.eligibility,
    description: body.description, syllabus: body.syllabus, fees: body.fees, seats: body.seats,
    isActive: body.isActive ?? true, isFeatured: body.isFeatured ?? false, order: body.order || 0,
  });
  if (req.file) {
    const uploaded = await uploadBuffer(req.file.buffer, { folder: 'syllabus', filename: req.file.originalname });
    course.syllabusFile = { url: uploaded.url, publicId: uploaded.publicId, originalName: req.file.originalname };
    await course.save();
  }
  await logActivity(req, { action: 'course_create', module: 'courses', description: `Created course ${course.code}`, targetId: course._id });
  return sendCreated(res, { message: 'Course created successfully', data: { course } });
});

export const updateCourse = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.id);
  if (!course) throw ApiError.notFound('Course not found');
  const body = req.body;
  if (body.code && String(body.code).toUpperCase() !== course.code) {
    const duplicate = await Course.exists({ code: String(body.code).toUpperCase(), _id: { $ne: course._id } });
    if (duplicate) throw ApiError.conflict('Course code already in use');
  }
  const fields = ['name', 'code', 'level', 'durationMonths', 'structure', 'totalTerms', 'eligibility',
    'description', 'syllabus', 'fees', 'seats', 'isActive', 'isFeatured', 'order'];
  fields.forEach((f) => { if (body[f] !== undefined) course[f] = body[f]; });
  if (req.file) {
    const uploaded = await uploadBuffer(req.file.buffer, { folder: 'syllabus', filename: req.file.originalname });
    course.syllabusFile = { url: uploaded.url, publicId: uploaded.publicId, originalName: req.file.originalname };
  }
  await course.save();
  await logActivity(req, { action: 'course_update', module: 'courses', description: `Updated course ${course.code}`, targetId: course._id });
  return sendSuccess(res, { message: 'Course updated', data: { course } });
});

export const deleteCourse = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.id);
  if (!course) throw ApiError.notFound('Course not found');
  const students = await Student.countDocuments({ course: course._id });
  if (students > 0 || req.query.mode === 'deactivate') {
    course.isActive = false;
    await course.save();
    await logActivity(req, { action: 'course_deactivate', module: 'courses', description: `Deactivated course ${course.code}`, targetId: course._id });
    return sendSuccess(res, { message: `Course has ${students} student(s) and was deactivated instead of deleted`, data: { deactivated: true } });
  }
  await Subject.deleteMany({ course: course._id });
  await course.deleteOne();
  await logActivity(req, { action: 'course_delete', module: 'courses', description: `Deleted course ${course.code}`, targetId: course._id });
  return sendSuccess(res, { message: 'Course deleted', data: { deleted: true } });
});
