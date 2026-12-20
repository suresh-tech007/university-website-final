import rateLimit from 'express-rate-limit';

const message = (text) => ({ success: false, message: text });

const skipInTests = () => process.env.NODE_ENV === 'test';

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 1000,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: skipInTests,
  message: message('Too many requests. Please try again later.'),
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  skip: skipInTests,
  message: message('Too many sign-in attempts. Please try again in 15 minutes.'),
});

export const publicResultLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 40,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: skipInTests,
  message: message('Too many result requests. Please try again later.'),
});

export const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 100,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: skipInTests,
  message: message('Upload limit reached. Please try again later.'),
});

export default { apiLimiter, authLimiter, publicResultLimiter, uploadLimiter };
