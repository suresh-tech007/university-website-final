import crypto from 'node:crypto';
import User from '../models/User.js';
import Session from '../models/Session.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { logActivity } from '../services/auditService.js';
import { hashToken, randomToken, cookieOptions } from '../utils/tokens.js';
import {
  createSession, rotateSession, revokeSessionByRefresh, revokeAllSessions,
  setAuthCookies, clearAuthCookies, REFRESH_TTL_MS, ACCESS_TTL_MS,
} from '../services/authService.js';
import config from '../config/env.js';
import { uploadBuffer } from '../services/storageService.js';

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: String(email).toLowerCase() }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    throw ApiError.unauthorized('Invalid email or password');
  }
  if (!user.isActive) throw ApiError.forbidden('This account has been deactivated. Contact the administrator.');

  const { accessToken, refreshToken } = await createSession(user, req);
  setAuthCookies(res, { accessToken, refreshToken });
  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });
  await logActivity({ ...req, user }, { action: 'login', module: 'auth', description: 'Signed in to the admin portal' });

  return sendSuccess(res, { message: 'Signed in successfully', data: { user: user.toSafeJSON() } });
});

export const refresh = asyncHandler(async (req, res) => {
  const token = req.cookies?.wbbvet_rt;
  if (!token) throw ApiError.unauthorized('No active session');
  const { accessToken, refreshToken, user } = await rotateSession(token, req);
  setAuthCookies(res, { accessToken, refreshToken });
  return sendSuccess(res, { message: 'Session refreshed', data: { user: user.toSafeJSON() } });
});

export const logout = asyncHandler(async (req, res) => {
  await revokeSessionByRefresh(req.cookies?.wbbvet_rt);
  clearAuthCookies(res);
  if (req.user) {
    await logActivity(req, { action: 'logout', module: 'auth', description: 'Signed out' });
  }
  return sendSuccess(res, { message: 'Signed out successfully' });
});

export const me = asyncHandler(async (req, res) =>
  sendSuccess(res, { data: { user: req.user.toSafeJSON(), sessionId: req.sessionId } }));

export const changePassword = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.comparePassword(req.body.currentPassword))) {
    throw ApiError.badRequest('Current password is incorrect');
  }
  if (req.body.currentPassword === req.body.newPassword) {
    throw ApiError.badRequest('New password must be different from the current password');
  }
  user.password = req.body.newPassword;
  await user.save();

  const { accessToken, refreshToken, session } = await createSession(user, req);
  await revokeAllSessions(user._id, session._id);
  setAuthCookies(res, { accessToken, refreshToken });
  await logActivity(req, { action: 'password_change', module: 'auth', description: 'Changed account password' });

  return sendSuccess(res, { message: 'Password changed successfully' });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: String(req.body.email).toLowerCase() });
  // Always return a generic response to avoid account enumeration.
  const generic = 'If an account exists for this email, a password reset link has been generated.';
  if (!user || !user.isActive) return sendSuccess(res, { message: generic });

  const rawToken = randomToken(32);
  user.resetPasswordToken = hashToken(rawToken);
  user.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000);
  await user.save({ validateBeforeSave: false });

  const resetUrl = `${config.clientUrl}/reset-password/${rawToken}`;
  // No SMTP provider is bundled; the link is logged server-side. In non-production
  // environments it is also returned so the flow can be tested end-to-end.
  // eslint-disable-next-line no-console
  console.log(`[password-reset] ${user.email}: ${resetUrl}`);
  await logActivity(req, { action: 'password_reset_request', module: 'auth', description: `Requested reset for ${user.email}` });

  return sendSuccess(res, {
    message: generic,
    data: config.env === 'production' ? null : { resetToken: rawToken, resetUrl },
  });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const hashed = hashToken(req.body.token);
  const user = await User.findOne({
    resetPasswordToken: hashed,
    resetPasswordExpires: { $gt: new Date() },
  }).select('+resetPasswordToken +resetPasswordExpires');
  if (!user) throw ApiError.badRequest('Reset link is invalid or has expired');

  user.password = req.body.password;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpires = undefined;
  await user.save();
  await revokeAllSessions(user._id);
  await logActivity({ ...req, user }, { action: 'password_reset', module: 'auth', description: 'Reset password via email link' });

  return sendSuccess(res, { message: 'Password reset successfully. Please sign in with your new password.' });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const { name, phone, designation } = req.body;
  const user = await User.findById(req.user._id);
  if (name !== undefined) user.name = name;
  if (phone !== undefined) user.phone = phone;
  if (designation !== undefined) user.designation = designation;
  if (req.file) {
    const uploaded = await uploadBuffer(req.file.buffer, {
      folder: 'avatars', resourceType: 'image', filename: req.file.originalname,
    });
    user.avatar = uploaded.url;
  }
  await user.save({ validateBeforeSave: false });
  await logActivity(req, { action: 'profile_update', module: 'auth', description: 'Updated own profile' });
  return sendSuccess(res, { message: 'Profile updated', data: { user: user.toSafeJSON() } });
});

export const listSessions = asyncHandler(async (req, res) => {
  const sessions = await Session.find({ user: req.user._id, revokedAt: null, expiresAt: { $gt: new Date() } })
    .sort({ lastUsedAt: -1 })
    .lean();
  return sendSuccess(res, {
    data: {
      sessions: sessions.map((s) => ({
        id: s._id,
        userAgent: s.userAgent,
        ip: s.ip,
        lastUsedAt: s.lastUsedAt,
        createdAt: s.createdAt,
        current: String(s._id) === String(req.sessionId),
      })),
    },
  });
});

export const revokeSession = asyncHandler(async (req, res) => {
  const session = await Session.findOne({ _id: req.params.id, user: req.user._id });
  if (!session) throw ApiError.notFound('Session not found');
  session.revokedAt = new Date();
  await session.save();
  await logActivity(req, { action: 'session_revoke', module: 'auth', description: 'Revoked a login session', targetId: req.params.id });
  return sendSuccess(res, { message: 'Session revoked' });
});

export const logoutAll = asyncHandler(async (req, res) => {
  await revokeAllSessions(req.user._id);
  clearAuthCookies(res);
  await logActivity(req, { action: 'logout_all', module: 'auth', description: 'Signed out of all devices' });
  return sendSuccess(res, { message: 'Signed out of all devices' });
});

export { ACCESS_TTL_MS, REFRESH_TTL_MS, cookieOptions, crypto };
