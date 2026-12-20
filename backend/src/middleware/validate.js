import { validationResult } from 'express-validator';
import ApiError from '../utils/ApiError.js';

/**
 * Runs express-validator result collection and returns a 422 with field errors.
 */
export const validate = (req, _res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) return next();
  const errors = result.array().map((err) => ({ field: err.path, message: err.msg }));
  return next(new ApiError(422, 'Validation failed', errors));
};

export default validate;
