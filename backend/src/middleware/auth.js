import User from '../models/User.js';
import Student from '../models/Student.js';
import Session from '../models/Session.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { verifyAccessToken } from '../utils/tokens.js';

export const ACCESS_COOKIE = 'wbbvet_at';
export const REFRESH_COOKIE = 'wbbvet_rt';
export const STUDENT_ACCESS_COOKIE = 'wbbvet_student_at';

const extractToken = (req, cookieName) => {
  if (req.cookies?.[cookieName]) return req.cookies[cookieName];
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7);
  return null;
};

/**
 * Authenticates an administrative user from the HTTP-only access cookie
 * (or a Bearer token for API clients).
 */
export const protect = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req, ACCESS_COOKIE);
  if (!token) throw ApiError.unauthorized('Please sign in to continue');

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    throw ApiError.unauthorized('Your session has expired. Please sign in again.');
  }
  if (payload.typ !== 'access' || payload.aud !== 'admin') throw ApiError.unauthorized('Invalid session token');

  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) throw ApiError.unauthorized('Account is inactive or no longer exists');

  // Access tokens are only honoured while their backing session is active, so
  // logout, logout-all, password resets and admin revocations take effect at once.
  if (payload.sid) {
    const session = await Session.findOne({ _id: payload.sid, user: user._id, revokedAt: null })
      .select('_id expiresAt').lean();
    if (!session || session.expiresAt < new Date()) {
      throw ApiError.unauthorized('Your session has been revoked. Please sign in again.');
    }
  }

  // Tokens issued in the same second as the password change stay valid (the freshly
  // issued token); anything older is rejected.
  if (user.passwordChangedAt && payload.iat * 1000 + 999 < new Date(user.passwordChangedAt).getTime()) {
    throw ApiError.unauthorized('Password was changed. Please sign in again.');
  }

  req.user = user;
  req.sessionId = payload.sid || null;
  next();
});

/** Authenticates a student against the separate student cookie. */
export const studentProtect = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req, STUDENT_ACCESS_COOKIE);
  if (!token) throw ApiError.unauthorized('Please sign in to the student portal');

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    throw ApiError.unauthorized('Your session has expired. Please sign in again.');
  }
  if (payload.typ !== 'access' || payload.aud !== 'student') throw ApiError.unauthorized('Invalid session token');

  const student = await Student.findById(payload.sub)
    .select('+password')
    .populate('course', 'name code level durationMonths structure totalTerms')
    .populate('centre', 'name code address');
  if (!student || student.status === 'cancelled') throw ApiError.unauthorized('Student account is not active');

  req.student = student;
  next();
});

export const isStudentAuthenticated = (req) => Boolean(req.student);
