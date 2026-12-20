/**
 * Client-side mirror of backend/src/utils/grades.js for live previews only.
 * The server always recalculates and is authoritative.
 */
export const DEFAULT_GRADE_SCALE = [
  { grade: 'A+', minPercentage: 85, maxPercentage: 100, gradePoint: 10 },
  { grade: 'A', minPercentage: 75, maxPercentage: 84.999, gradePoint: 9 },
  { grade: 'B+', minPercentage: 65, maxPercentage: 74.999, gradePoint: 8 },
  { grade: 'B', minPercentage: 55, maxPercentage: 64.999, gradePoint: 7 },
  { grade: 'C', minPercentage: 45, maxPercentage: 54.999, gradePoint: 6 },
  { grade: 'D', minPercentage: 33, maxPercentage: 44.999, gradePoint: 5 },
  { grade: 'F', minPercentage: 0, maxPercentage: 32.999, gradePoint: 0 },
];

export const round2 = (v) => Math.round((Number(v) + Number.EPSILON) * 100) / 100;

export function gradeForPercentage(percentage, scale = DEFAULT_GRADE_SCALE) {
  const pct = round2(percentage);
  const sorted = [...(scale?.length ? scale : DEFAULT_GRADE_SCALE)].sort((a, b) => b.minPercentage - a.minPercentage);
  return sorted.find((r) => pct >= r.minPercentage && pct <= r.maxPercentage) || sorted[sorted.length - 1];
}

/** Computes a subject row's total, grade and status from raw inputs. */
export function computeSubject({ internalMarks, externalMarks, obtainedMarks, maxMarks, minMarks, internalMax, externalMax, absent, withheld }, scale) {
  const max = Number(maxMarks) || 0;
  const min = Number(minMarks) || 0;
  const hasSplit = (Number(internalMax) || 0) > 0 || (Number(externalMax) || 0) > 0;
  const isBlank = (v) => v === '' || v === null || v === undefined;
  let total;
  if (absent || withheld) total = 0;
  else if (hasSplit) total = (Number(internalMarks) || 0) + (Number(externalMarks) || 0);
  else total = Number(obtainedMarks) || 0;
  total = round2(total);
  const percentage = max > 0 ? round2((total / max) * 100) : 0;
  const g = gradeForPercentage(percentage, scale);
  let status;
  if (withheld) status = 'WITHHELD';
  else if (absent) status = 'ABSENT';
  else if (!hasSplit && isBlank(obtainedMarks)) status = 'PENDING';
  else if (hasSplit && isBlank(internalMarks) && isBlank(externalMarks)) status = 'PENDING';
  else status = total >= min ? 'PASS' : 'FAIL';
  const grade = status === 'PASS' ? g.grade : status === 'FAIL' ? 'F' : status === 'PENDING' ? '—' : g.grade;
  return { total, percentage, grade, status };
}

/** Aggregates subject rows into overall totals, percentage, grade, status and division. */
export function computeOverall(rows, scale) {
  const totalMax = round2(rows.reduce((s, r) => s + (Number(r.maxMarks) || 0), 0));
  const totalObtained = round2(rows.reduce((s, r) => s + (r.status === 'ABSENT' || r.status === 'WITHHELD' || r.status === 'PENDING' ? 0 : Number(r.total) || 0), 0));
  const percentage = totalMax > 0 ? round2((totalObtained / totalMax) * 100) : 0;
  let status;
  if (rows.length === 0 || rows.some((r) => r.status === 'PENDING')) status = 'DRAFT';
  else if (rows.some((r) => r.status === 'WITHHELD')) status = 'WITHHELD';
  else if (rows.every((r) => r.status === 'ABSENT')) status = 'ABSENT';
  else {
    const failed = rows.filter((r) => r.status !== 'PASS');
    if (failed.length === 0) status = 'PASS';
    else if (failed.length <= 2) status = 'BACKLOG';
    else status = 'FAIL';
  }
  const g = gradeForPercentage(percentage, scale);
  const grade = status === 'PASS' || status === 'BACKLOG' ? g.grade : status === 'FAIL' ? 'F' : g.grade;
  let division = '';
  if (status === 'PASS' || status === 'BACKLOG') {
    if (percentage >= 60) division = 'First Division';
    else if (percentage >= 45) division = 'Second Division';
    else if (percentage >= 33) division = 'Third Division';
  }
  return { totalMax, totalObtained, percentage, grade, status, division };
}
