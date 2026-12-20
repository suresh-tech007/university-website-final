import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import config from '../config/env.js';

export const signAccessToken = (payload) =>
  jwt.sign({ ...payload, typ: 'access' }, config.jwt.accessSecret, { expiresIn: config.jwt.accessTtl });

export const signRefreshToken = (payload) =>
  jwt.sign({ ...payload, typ: 'refresh', jti: crypto.randomUUID() }, config.jwt.refreshSecret, {
    expiresIn: config.jwt.refreshTtl,
  });

export const verifyAccessToken = (token) => jwt.verify(token, config.jwt.accessSecret);
export const verifyRefreshToken = (token) => jwt.verify(token, config.jwt.refreshSecret);

export const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

export const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString('hex');

export function parseDurationMs(value, fallbackMs) {
  if (typeof value === 'number') return value;
  const match = /^(\d+)([smhd])$/.exec(String(value || ''));
  if (!match) return fallbackMs;
  const n = Number(match[1]);
  const unit = { s: 1000, m: 60000, h: 3600000, d: 86400000 }[match[2]];
  return n * unit;
}

export function cookieOptions(maxAgeMs) {
  return {
    httpOnly: true,
    secure: config.cookie.secure,
    sameSite: config.cookie.sameSite,
    path: '/',
    maxAge: maxAgeMs,
  };
}
