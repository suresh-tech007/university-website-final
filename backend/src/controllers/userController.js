import User from '../models/User.js';
import Session from '../models/Session.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess, sendCreated } from '../utils/apiResponse.js';
import { parsePagination, buildMeta, escapeRegex, buildSort } from '../utils/pagination.js';
import { logActivity } from '../services/auditService.js';
import { ROLES, ROLE_LABELS, permissionsForRole } from '../config/constants.js';
import { revokeAllSessions } from '../services/authService.js';

const canManage = (actor, target) => {
  if (target.role === ROLES.SUPER_ADMIN && actor.role !== ROLES.SUPER_ADMIN) return false;
  return true;
};

export const listUsers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 15 });
  const filter = {};
  if (req.query.search) {
    const rx = new RegExp(escapeRegex(req.query.search), 'i');
    filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
  }
  if (req.query.role) filter.role = req.query.role;
  if (req.query.status === 'active') filter.isActive = true;
  if (req.query.status === 'inactive') filter.isActive = false;
  const [users, total] = await Promise.all([
    User.find(filter).sort(buildSort(req.query, ['name', 'email', 'createdAt', 'lastLoginAt'], 'createdAt')).skip(skip).limit(limit).lean(),
    User.countDocuments(filter),
  ]);
  return sendSuccess(res, {
    data: {
      users: users.map((u) => ({
        id: u._id, name: u.name, email: u.email, role: u.role, roleLabel: ROLE_LABELS[u.role],
        phone: u.phone, designation: u.designation, avatar: u.avatar, isActive: u.isActive,
        lastLoginAt: u.lastLoginAt, createdAt: u.createdAt, permissions: permissionsForRole(u.role),
      })),
    },
    meta: buildMeta({ total, page, limit }),
  });
});

export const roleOptions = asyncHandler(async (_req, res) => sendSuccess(res, {
  data: {
    roles: Object.values(ROLES).map((role) => ({
      value: role, label: ROLE_LABELS[role], permissions: permissionsForRole(role),
    })),
  },
}));

export const createUser = asyncHandler(async (req, res) => {
  const { name, email, password, role, phone, designation, isActive } = req.body;
  if (role === ROLES.SUPER_ADMIN && req.user.role !== ROLES.SUPER_ADMIN) {
    throw ApiError.forbidden('Only a Super Admin can create another Super Admin');
  }
  if (await User.exists({ email: String(email).toLowerCase() })) {
    throw ApiError.conflict('A user with this email already exists');
  }
  const user = await User.create({
    name, email, password, role, phone: phone || '', designation: designation || '',
    isActive: isActive === undefined ? true : Boolean(isActive),
  });
  await logActivity(req, { action: 'user_create', module: 'users', description: `Created ${ROLE_LABELS[role]} account for ${user.email}`, targetId: user._id });
  return sendCreated(res, { message: 'User account created', data: { user: user.toSafeJSON() } });
});

export const updateUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');
  if (!canManage(req.user, user)) throw ApiError.forbidden('Only a Super Admin can modify a Super Admin account');

  const body = req.body;
  if (body.role === ROLES.SUPER_ADMIN && req.user.role !== ROLES.SUPER_ADMIN) {
    throw ApiError.forbidden('Only a Super Admin can assign the Super Admin role');
  }
  if (user.role === ROLES.SUPER_ADMIN && body.role && body.role !== ROLES.SUPER_ADMIN) {
    const remaining = await User.countDocuments({ role: ROLES.SUPER_ADMIN, isActive: true, _id: { $ne: user._id } });
    if (remaining === 0) throw ApiError.badRequest('At least one active Super Admin must remain');
  }
  if (body.email && String(body.email).toLowerCase() !== user.email) {
    if (await User.exists({ email: String(body.email).toLowerCase(), _id: { $ne: user._id } })) {
      throw ApiError.conflict('Email already in use');
    }
  }
  ['name', 'email', 'role', 'phone', 'designation', 'isActive'].forEach((f) => {
    if (body[f] !== undefined) user[f] = body[f];
  });
  await user.save({ validateBeforeSave: false });
  if (body.isActive === false) await revokeAllSessions(user._id);
  await logActivity(req, { action: 'user_update', module: 'users', description: `Updated account ${user.email}`, targetId: user._id });
  return sendSuccess(res, { message: 'User updated', data: { user: user.toSafeJSON() } });
});

export const resetUserPassword = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');
  if (!canManage(req.user, user)) throw ApiError.forbidden();
  if (!req.body.password || String(req.body.password).length < 8) {
    throw ApiError.badRequest('Password must be at least 8 characters');
  }
  user.password = req.body.password;
  await user.save();
  await revokeAllSessions(user._id);
  await logActivity(req, { action: 'user_password_reset', module: 'users', description: `Reset password for ${user.email}`, targetId: user._id });
  return sendSuccess(res, { message: 'Password reset. The user must sign in again.' });
});

export const toggleUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');
  if (!canManage(req.user, user)) throw ApiError.forbidden();
  if (user.role === ROLES.SUPER_ADMIN && user.isActive) {
    const remaining = await User.countDocuments({ role: ROLES.SUPER_ADMIN, isActive: true, _id: { $ne: user._id } });
    if (remaining === 0) throw ApiError.badRequest('At least one active Super Admin must remain');
  }
  user.isActive = !user.isActive;
  await user.save({ validateBeforeSave: false });
  if (!user.isActive) await revokeAllSessions(user._id);
  await logActivity(req, {
    action: user.isActive ? 'user_activate' : 'user_deactivate', module: 'users',
    description: `${user.isActive ? 'Activated' : 'Deactivated'} ${user.email}`, targetId: user._id,
  });
  return sendSuccess(res, { message: `User ${user.isActive ? 'activated' : 'deactivated'}`, data: { user: user.toSafeJSON() } });
});

export const deleteUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');
  if (!canManage(req.user, user)) throw ApiError.forbidden();
  if (String(user._id) === String(req.user._id)) throw ApiError.badRequest('You cannot delete your own account');
  if (user.role === ROLES.SUPER_ADMIN) {
    const remaining = await User.countDocuments({ role: ROLES.SUPER_ADMIN, isActive: true, _id: { $ne: user._id } });
    if (remaining === 0) throw ApiError.badRequest('At least one active Super Admin must remain');
  }
  await Session.deleteMany({ user: user._id });
  await user.deleteOne();
  await logActivity(req, { action: 'user_delete', module: 'users', description: `Deleted account ${user.email}`, targetId: user._id });
  return sendSuccess(res, { message: 'User deleted', data: { deleted: true } });
});
