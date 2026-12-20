import ActivityLog from '../models/ActivityLog.js';

/**
 * Writes an audit log entry without failing the caller's request.
 */
export async function logActivity(req, { action, module, description = '', targetId = '', meta } = {}) {
  try {
    await ActivityLog.create({
      user: req.user?._id,
      userName: req.user?.name || 'System',
      role: req.user?.role || '',
      action,
      module,
      description,
      targetId: String(targetId || ''),
      ip: req.ip || '',
      userAgent: String(req.headers?.['user-agent'] || '').slice(0, 300),
      meta,
    });
  } catch (error) {
    // Auditing must never break a business operation.
    // eslint-disable-next-line no-console
    console.error('[audit] failed to write log', error.message);
  }
}

export default logActivity;
