import Session from '../models/Session.js';
import config from '../config/env.js';
import {
  signAccessToken, signRefreshToken, verifyRefreshToken, hashToken, cookieOptions, parseDurationMs,
} from '../utils/tokens.js';
import ApiError from '../utils/ApiError.js';

export const REFRESH_TTL_MS = parseDurationMs(config.jwt.refreshTtl, 7 * 86400000);
export const ACCESS_TTL_MS = parseDurationMs(config.jwt.accessTtl, 30 * 60000);

export function setAuthCookies(res, { accessToken, refreshToken, student = false }) {
  const prefix = student ? 'wbbvet_student' : 'wbbvet';
  res.cookie(`${prefix}_at`, accessToken, cookieOptions(ACCESS_TTL_MS));
  if (refreshToken) res.cookie(`${prefix}_rt`, refreshToken, cookieOptions(REFRESH_TTL_MS));
}

export function clearAuthCookies(res, { student = false } = {}) {
  const prefix = student ? 'wbbvet_student' : 'wbbvet';
  const opts = { ...cookieOptions(0), maxAge: undefined };
  res.clearCookie(`${prefix}_at`, opts);
  res.clearCookie(`${prefix}_rt`, opts);
}

/**
 * Creates a persisted session and returns the signed access/refresh tokens.
 */
export async function createSession(user, req) {
  const session = await Session.create({
    user: user._id,
    tokenHash: `pending-${crypto.randomUUID?.() || Math.random()}`,
    userAgent: String(req.headers?.['user-agent'] || '').slice(0, 300),
    ip: req.ip || '',
    expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
  });

  const accessToken = signAccessToken({ sub: user._id.toString(), role: user.role, sid: session._id.toString(), aud: 'admin' });
  const refreshToken = signRefreshToken({ sub: user._id.toString(), sid: session._id.toString(), aud: 'admin' });
  session.tokenHash = hashToken(refreshToken);
  await session.save();
  return { accessToken, refreshToken, session };
}

export async function rotateSession(refreshToken, req) {
  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw ApiError.unauthorized('Invalid or expired session. Please sign in again.');
  }
  if (payload.aud !== 'admin') throw ApiError.unauthorized('Invalid session');

  const session = await Session.findOne({ _id: payload.sid, revokedAt: null });
  if (!session || session.tokenHash !== hashToken(refreshToken)) {
    throw ApiError.unauthorized('Session has been revoked. Please sign in again.');
  }
  if (session.expiresAt < new Date()) throw ApiError.unauthorized('Session expired. Please sign in again.');

  const User = (await import('../models/User.js')).default;
  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) throw ApiError.unauthorized('Account is inactive');

  const accessToken = signAccessToken({ sub: user._id.toString(), role: user.role, sid: session._id.toString(), aud: 'admin' });
  const newRefresh = signRefreshToken({ sub: user._id.toString(), sid: session._id.toString(), aud: 'admin' });
  session.tokenHash = hashToken(newRefresh);
  session.lastUsedAt = new Date();
  session.userAgent = String(req.headers?.['user-agent'] || session.userAgent).slice(0, 300);
  session.ip = req.ip || session.ip;
  await session.save();
  return { accessToken, refreshToken: newRefresh, user };
}

export async function revokeSessionByRefresh(refreshToken) {
  try {
    const payload = verifyRefreshToken(refreshToken);
    await Session.findOneAndUpdate(
      { _id: payload.sid, tokenHash: hashToken(refreshToken) },
      { revokedAt: new Date() }
    );
  } catch {
    // Ignore invalid tokens on logout.
  }
}

export async function revokeAllSessions(userId, exceptSessionId = null) {
  const filter = { user: userId, revokedAt: null };
  if (exceptSessionId) filter._id = { $ne: exceptSessionId };
  await Session.updateMany(filter, { revokedAt: new Date() });
}

export function studentToken(student) {
  return signAccessToken({ sub: student._id.toString(), aud: 'student' });
}

export function studentCookie(res, token) {
  res.cookie('wbbvet_student_at', token, cookieOptions(ACCESS_TTL_MS));
}

export default {
  createSession, rotateSession, revokeSessionByRefresh, revokeAllSessions,
  setAuthCookies, clearAuthCookies, studentToken, studentCookie,
};
