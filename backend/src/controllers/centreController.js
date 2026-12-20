import Centre from '../models/Centre.js';
import Student from '../models/Student.js';
import User from '../models/User.js';
import Result from '../models/Result.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess, sendCreated } from '../utils/apiResponse.js';
import { parsePagination, buildMeta, escapeRegex, buildSort } from '../utils/pagination.js';
import { logActivity } from '../services/auditService.js';
import { isCentreScoped } from '../middleware/authorize.js';
import { ROLES } from '../config/constants.js';

export const listCentres = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20 });
  const filter = {};
  if (req.query.search) {
    const rx = new RegExp(escapeRegex(req.query.search), 'i');
    filter.$or = [{ name: rx }, { code: rx }, { 'address.district': rx }, { 'address.city': rx }, { contactPerson: rx }];
  }
  if (req.query.status === 'active') filter.isActive = true;
  if (req.query.status === 'inactive') filter.isActive = false;
  if (isCentreScoped(req.user)) filter.manager = req.user._id;

  const [centres, total] = await Promise.all([
    Centre.find(filter).populate('manager', 'name email role phone')
      .sort(buildSort(req.query, ['name', 'code', 'createdAt'], 'name')).skip(skip).limit(limit).lean(),
    Centre.countDocuments(filter),
  ]);
  const counts = await Student.aggregate([
    { $match: { centre: { $in: centres.map((c) => c._id) } } },
    { $group: { _id: '$centre', students: { $sum: 1 }, active: { $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] } } } },
  ]);
  const map = new Map(counts.map((c) => [String(c._id), c]));
  return sendSuccess(res, {
    data: {
      centres: centres.map((c) => ({
        ...c, studentCount: map.get(String(c._id))?.students || 0, activeStudents: map.get(String(c._id))?.active || 0,
      })),
    },
    meta: buildMeta({ total, page, limit }),
  });
});

export const publicCentres = asyncHandler(async (_req, res) => {
  const centres = await Centre.find({ isActive: true })
    .select('name code address contactPerson phone email establishedAt')
    .sort({ name: 1 }).lean();
  return sendSuccess(res, { data: { centres } });
});

export const getCentre = asyncHandler(async (req, res) => {
  const centre = await Centre.findById(req.params.id).populate('manager', 'name email role phone').lean();
  if (!centre) throw ApiError.notFound('Centre not found');
  if (isCentreScoped(req.user) && String(centre.manager?._id) !== String(req.user._id)) {
    throw ApiError.forbidden();
  }
  const [students, courses, results] = await Promise.all([
    Student.find({ centre: centre._id }).populate('course', 'name code').sort({ fullName: 1 }).limit(500).lean(),
    Student.distinct('course', { centre: centre._id }),
    Result.aggregate([
      { $match: { centre: centre._id } },
      { $group: { _id: { published: '$isPublished', status: '$status' }, count: { $sum: 1 } } },
    ]),
  ]);
  const courseDocs = await (await import('../models/Course.js')).default.find({ _id: { $in: courses } }).select('name code').lean();
  return sendSuccess(res, { data: { centre, students, courses: courseDocs, results } });
});

export const createCentre = asyncHandler(async (req, res) => {
  const body = req.body;
  const duplicate = await Centre.exists({ $or: [{ code: String(body.code).toUpperCase() }, { name: body.name }] });
  if (duplicate) throw ApiError.conflict('A centre with this name or code already exists');
  if (body.manager) await ensureManager(body.manager);
  const centre = await Centre.create({
    name: body.name, code: body.code, address: body.address, contactPerson: body.contactPerson,
    phone: body.phone, email: body.email, manager: body.manager || null, capacity: body.capacity || 0,
    establishedAt: body.establishedAt || new Date(), isActive: body.isActive ?? true, description: body.description || '',
  });
  await logActivity(req, { action: 'centre_create', module: 'centres', description: `Created study centre ${centre.code}`, targetId: centre._id });
  return sendCreated(res, { message: 'Study centre created', data: { centre } });
});

async function ensureManager(managerId) {
  const manager = await User.findById(managerId);
  if (!manager) throw ApiError.badRequest('Selected centre manager does not exist');
  if (manager.role !== ROLES.CENTRE_MANAGER && manager.role !== ROLES.ADMIN && manager.role !== ROLES.SUPER_ADMIN) {
    throw ApiError.badRequest('The selected user must have the Centre Manager role');
  }
  return manager;
}

export const updateCentre = asyncHandler(async (req, res) => {
  const centre = await Centre.findById(req.params.id);
  if (!centre) throw ApiError.notFound('Centre not found');
  if (isCentreScoped(req.user) && String(centre.manager) !== String(req.user._id)) throw ApiError.forbidden();
  const body = req.body;
  if (body.manager) await ensureManager(body.manager);
  const fields = ['name', 'code', 'contactPerson', 'phone', 'email', 'capacity', 'establishedAt', 'isActive', 'description'];
  fields.forEach((f) => { if (body[f] !== undefined) centre[f] = body[f]; });
  if (body.address) {
    centre.address = {
      line1: body.address.line1 ?? centre.address.line1,
      city: body.address.city ?? centre.address.city,
      district: body.address.district ?? centre.address.district,
      state: body.address.state ?? centre.address.state,
      pincode: body.address.pincode ?? centre.address.pincode,
    };
  }
  if (body.manager !== undefined && !isCentreScoped(req.user)) centre.manager = body.manager || null;
  await centre.save();
  await logActivity(req, { action: 'centre_update', module: 'centres', description: `Updated centre ${centre.code}`, targetId: centre._id });
  return sendSuccess(res, { message: 'Study centre updated', data: { centre } });
});

export const deleteCentre = asyncHandler(async (req, res) => {
  const centre = await Centre.findById(req.params.id);
  if (!centre) throw ApiError.notFound('Centre not found');
  const students = await Student.countDocuments({ centre: centre._id });
  if (students > 0 || req.query.mode === 'deactivate') {
    centre.isActive = false;
    await centre.save();
    await logActivity(req, { action: 'centre_deactivate', module: 'centres', description: `Deactivated centre ${centre.code}`, targetId: centre._id });
    return sendSuccess(res, { message: `Centre has ${students} student(s) and was deactivated instead of deleted`, data: { deactivated: true } });
  }
  await centre.deleteOne();
  await logActivity(req, { action: 'centre_delete', module: 'centres', description: `Deleted centre ${centre.code}`, targetId: centre._id });
  return sendSuccess(res, { message: 'Study centre deleted', data: { deleted: true } });
});

export const centreManagerOptions = asyncHandler(async (_req, res) => {
  const managers = await User.find({ role: { $in: [ROLES.CENTRE_MANAGER, ROLES.ADMIN, ROLES.SUPER_ADMIN] }, isActive: true })
    .select('name email role').sort({ name: 1 }).lean();
  return sendSuccess(res, { data: { managers } });
});

export const centreStats = asyncHandler(async (req, res) => {
  const match = isCentreScoped(req.user) ? { centre: { $in: req.centreIds || [] } } : {};
  const [totalStudents, byCentre, byCourse] = await Promise.all([
    Student.countDocuments(match),
    Student.aggregate([
      { $match: match },
      { $group: { _id: '$centre', students: { $sum: 1 }, active: { $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] } } } },
      { $lookup: { from: 'centres', localField: '_id', foreignField: '_id', as: 'centre' } },
      { $unwind: { path: '$centre', preserveNullAndEmptyArrays: true } },
      { $project: { name: '$centre.name', code: '$centre.code', students: 1, active: 1 } },
      { $sort: { students: -1 } },
    ]),
    Student.aggregate([
      { $match: match },
      { $group: { _id: '$course', count: { $sum: 1 } } },
      { $lookup: { from: 'courses', localField: '_id', foreignField: '_id', as: 'course' } },
      { $unwind: { path: '$course', preserveNullAndEmptyArrays: true } },
      { $project: { name: '$course.name', code: '$course.code', count: 1 } },
      { $sort: { count: -1 } },
    ]),
  ]);
  return sendSuccess(res, { data: { totalStudents, byCentre, byCourse } });
});
