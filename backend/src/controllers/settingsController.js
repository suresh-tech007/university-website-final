import GradeScale from '../models/GradeScale.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { logActivity } from '../services/auditService.js';
import { getGradeScale, invalidateGradeScale, ensureGradeScale } from '../services/settingsService.js';
import config from '../config/env.js';
import { storageInfo } from '../services/storageService.js';

export const getGrades = asyncHandler(async (_req, res) => {
  const grades = await GradeScale.find().sort({ minPercentage: -1 }).lean();
  return sendSuccess(res, { data: { grades } });
});

export const updateGrades = asyncHandler(async (req, res) => {
  const rows = req.body.grades;
  if (!Array.isArray(rows) || rows.length === 0) throw ApiError.badRequest('At least one grade row is required');
  const cleaned = rows.map((r) => ({
    grade: String(r.grade || '').trim().toUpperCase(),
    label: String(r.label || '').trim(),
    minPercentage: Number(r.minPercentage),
    maxPercentage: Number(r.maxPercentage),
    gradePoint: Number(r.gradePoint),
    isActive: r.isActive !== false,
  }));
  for (const row of cleaned) {
    if (!row.grade) throw ApiError.badRequest('Every grade must have a name');
    if (![row.minPercentage, row.maxPercentage, row.gradePoint].every(Number.isFinite)) {
      throw ApiError.badRequest(`Invalid numeric values for grade ${row.grade}`);
    }
    if (row.minPercentage < 0 || row.maxPercentage > 100 || row.minPercentage > row.maxPercentage) {
      throw ApiError.badRequest(`Grade ${row.grade} has an invalid percentage range`);
    }
    if (row.gradePoint < 0 || row.gradePoint > 10) throw ApiError.badRequest(`Grade ${row.grade} point must be between 0 and 10`);
  }
  if (new Set(cleaned.map((r) => r.grade)).size !== cleaned.length) throw ApiError.badRequest('Grade names must be unique');
  const sorted = [...cleaned].sort((a, b) => a.minPercentage - b.minPercentage);
  for (let i = 1; i < sorted.length; i += 1) {
    if (sorted[i].minPercentage <= sorted[i - 1].maxPercentage) {
      throw ApiError.badRequest(`Grade ranges overlap between ${sorted[i - 1].grade} and ${sorted[i].grade}`);
    }
  }

  await GradeScale.deleteMany({});
  await GradeScale.insertMany(cleaned);
  invalidateGradeScale();
  await logActivity(req, { action: 'grade_scale_update', module: 'settings', description: 'Updated the grading scale' });
  const grades = await getGradeScale({ force: true });
  return sendSuccess(res, { message: 'Grading scale updated', data: { grades } });
});

export const resetGrades = asyncHandler(async (req, res) => {
  await GradeScale.deleteMany({});
  await ensureGradeScale();
  await logActivity(req, { action: 'grade_scale_reset', module: 'settings', description: 'Reset grading scale to defaults' });
  return sendSuccess(res, { message: 'Grading scale reset to defaults', data: { grades: await getGradeScale({ force: true }) } });
});

export const publicConfig = asyncHandler(async (_req, res) => sendSuccess(res, {
  data: {
    university: config.university,
    publicResultsEnabled: config.publicResultsEnabled,
    storage: storageInfo(),
  },
}));
