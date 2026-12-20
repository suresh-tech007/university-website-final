import GradeScale from '../models/GradeScale.js';
import { DEFAULT_GRADE_SCALE } from '../config/constants.js';

let cache = { scale: null, at: 0 };
const TTL_MS = 60 * 1000;

export async function getGradeScale({ force = false } = {}) {
  if (!force && cache.scale && Date.now() - cache.at < TTL_MS) return cache.scale;
  const rows = await GradeScale.find({ isActive: true }).sort({ minPercentage: -1 }).lean();
  const scale = rows.length ? rows : DEFAULT_GRADE_SCALE;
  cache = { scale, at: Date.now() };
  return scale;
}

export function invalidateGradeScale() {
  cache = { scale: null, at: 0 };
}

export async function ensureGradeScale() {
  const count = await GradeScale.countDocuments();
  if (count === 0) {
    await GradeScale.insertMany(DEFAULT_GRADE_SCALE);
  }
  invalidateGradeScale();
  return getGradeScale({ force: true });
}

export default { getGradeScale, invalidateGradeScale, ensureGradeScale };
