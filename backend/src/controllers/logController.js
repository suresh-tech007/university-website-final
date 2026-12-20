import ActivityLog from '../models/ActivityLog.js';
import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { parsePagination, buildMeta, escapeRegex } from '../utils/pagination.js';

export const listLogs = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, { defaultLimit: 20 });
  const filter = {};
  if (req.query.search) {
    const rx = new RegExp(escapeRegex(req.query.search), 'i');
    filter.$or = [{ description: rx }, { userName: rx }, { action: rx }, { module: rx }];
  }
  if (req.query.module) filter.module = req.query.module;
  if (req.query.action) filter.action = req.query.action;
  if (req.query.user) filter.user = req.query.user;
  if (req.query.from || req.query.to) {
    filter.createdAt = {};
    if (req.query.from) filter.createdAt.$gte = new Date(req.query.from);
    if (req.query.to) filter.createdAt.$lte = new Date(new Date(req.query.to).setHours(23, 59, 59, 999));
  }
  const [logs, total] = await Promise.all([
    ActivityLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    ActivityLog.countDocuments(filter),
  ]);
  return sendSuccess(res, { data: { logs }, meta: buildMeta({ total, page, limit }) });
});

export const logModules = asyncHandler(async (_req, res) => {
  const modules = await ActivityLog.distinct('module');
  const actions = await ActivityLog.distinct('action');
  return sendSuccess(res, { data: { modules: modules.sort(), actions: actions.sort() } });
});
