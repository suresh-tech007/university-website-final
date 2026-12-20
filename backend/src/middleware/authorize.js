import ApiError from '../utils/ApiError.js';

/**
 * Requires the authenticated user's role to include the given permission.
 * Usage: router.post('/', protect, requirePermission(PERMISSIONS.STUDENTS_WRITE), handler)
 */
export const requirePermission = (...permissions) => (req, _res, next) => {
  if (!req.user) return next(ApiError.unauthorized());
  const granted = req.user.permissions();
  const ok = permissions.every((permission) => granted.includes(permission));
  if (!ok) return next(ApiError.forbidden());
  next();
};

export const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user) return next(ApiError.unauthorized());
  if (!roles.includes(req.user.role)) return next(ApiError.forbidden());
  next();
};

/**
 * Centre managers may only act on their own centre's data.
 */
export const isCentreScoped = (user) =>
  user?.role === 'centre_manager' && !user.permissions().includes('centres:all');

export default requirePermission;
