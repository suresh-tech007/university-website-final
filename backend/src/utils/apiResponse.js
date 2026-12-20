/**
 * Consistent API envelope used by every endpoint:
 * { success, message, data, meta? }
 */
export function sendSuccess(res, { status = 200, message = 'OK', data = null, meta } = {}) {
  const payload = { success: true, message, data };
  if (meta !== undefined) payload.meta = meta;
  return res.status(status).json(payload);
}

export function sendCreated(res, { message = 'Created successfully', data = null } = {}) {
  return sendSuccess(res, { status: 201, message, data });
}

export default sendSuccess;
