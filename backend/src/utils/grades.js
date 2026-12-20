import { DEFAULT_GRADE_SCALE, DEFAULT_PASS_PERCENTAGE } from '../config/constants.js';

export const round2 = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

/**
 * Finds the grade for a percentage using a configurable grade scale.
 */
export function gradeForPercentage(percentage, scale = DEFAULT_GRADE_SCALE) {
  const pct = round2(percentage);
  const sorted = [...scale].sort((a, b) => b.minPercentage - a.minPercentage);
  const match = sorted.find((row) => pct >= row.minPercentage && pct <= row.maxPercentage);
  return match || sorted[sorted.length - 1] || { grade: 'F', gradePoint: 0, label: 'Fail' };
}

/**
 * Normalises a subject mark row and computes totals, grade and status.
 * Rules:
 *  - internal + external must equal obtained when both are supplied
 *  - obtained cannot exceed maxMarks or be negative
 *  - status is ABSENT when absent flag is set, WITHHELD when withheld flag is set
 *  - PASS when obtained >= minMarks (pass marks), otherwise FAIL
 */
export function computeSubjectResult(input, scale = DEFAULT_GRADE_SCALE, defaultPassPct = DEFAULT_PASS_PERCENTAGE) {
  const maxMarks = Number(input.maxMarks);
  if (!Number.isFinite(maxMarks) || maxMarks <= 0) {
    throw new Error('Maximum marks must be a positive number');
  }
  const minMarks = input.minMarks === undefined || input.minMarks === null || input.minMarks === ''
    ? round2((maxMarks * defaultPassPct) / 100)
    : Number(input.minMarks);
  if (!Number.isFinite(minMarks) || minMarks < 0 || minMarks > maxMarks) {
    throw new Error('Minimum marks must be between 0 and maximum marks');
  }

  const hasInternal = input.internalMarks !== undefined && input.internalMarks !== null && input.internalMarks !== '';
  const hasExternal = input.externalMarks !== undefined && input.externalMarks !== null && input.externalMarks !== '';
  const internalMax = input.internalMax !== undefined && input.internalMax !== null && input.internalMax !== ''
    ? Number(input.internalMax) : undefined;
  const externalMax = input.externalMax !== undefined && input.externalMax !== null && input.externalMax !== ''
    ? Number(input.externalMax) : undefined;

  let internalMarks;
  let externalMarks;
  let obtainedMarks;

  const absent = Boolean(input.absent);
  const withheld = Boolean(input.withheld);

  if (absent) {
    internalMarks = hasInternal ? Number(input.internalMarks) : 0;
    externalMarks = hasExternal ? Number(input.externalMarks) : 0;
    obtainedMarks = 0;
  } else {
    if (hasInternal) {
      internalMarks = Number(input.internalMarks);
      if (!Number.isFinite(internalMarks) || internalMarks < 0) throw new Error('Internal marks must be a non-negative number');
      if (internalMax !== undefined && internalMarks > internalMax) throw new Error(`Internal marks cannot exceed internal maximum (${internalMax})`);
    }
    if (hasExternal) {
      externalMarks = Number(input.externalMarks);
      if (!Number.isFinite(externalMarks) || externalMarks < 0) throw new Error('External marks must be a non-negative number');
      if (externalMax !== undefined && externalMarks > externalMax) throw new Error(`External marks cannot exceed external maximum (${externalMax})`);
    }

    if (hasInternal || hasExternal) {
      obtainedMarks = (internalMarks || 0) + (externalMarks || 0);
      if (input.obtainedMarks !== undefined && input.obtainedMarks !== null && input.obtainedMarks !== '') {
        const supplied = Number(input.obtainedMarks);
        if (!Number.isFinite(supplied) || Math.abs(supplied - obtainedMarks) > 0.001) {
          throw new Error('Obtained marks must equal internal marks + external marks');
        }
      }
    } else {
      if (input.obtainedMarks === undefined || input.obtainedMarks === null || input.obtainedMarks === '') {
        throw new Error('Obtained marks are required');
      }
      obtainedMarks = Number(input.obtainedMarks);
    }

    if (!Number.isFinite(obtainedMarks) || obtainedMarks < 0) throw new Error('Obtained marks must be a non-negative number');
    if (obtainedMarks > maxMarks) throw new Error(`Obtained marks (${obtainedMarks}) cannot exceed maximum marks (${maxMarks})`);
  }

  obtainedMarks = round2(obtainedMarks);
  const percentage = round2((obtainedMarks / maxMarks) * 100);
  const gradeInfo = gradeForPercentage(percentage, scale);
  let status;
  if (withheld) status = 'WITHHELD';
  else if (absent) status = 'ABSENT';
  else status = obtainedMarks >= minMarks ? 'PASS' : 'FAIL';

  const row = {
    internalMarks: internalMarks ?? null,
    externalMarks: externalMarks ?? null,
    obtainedMarks,
    maxMarks,
    minMarks,
    percentage,
    grade: status === 'PASS' ? gradeInfo.grade : (status === 'FAIL' ? 'F' : gradeInfo.grade),
    gradePoint: status === 'PASS' ? gradeInfo.gradePoint : 0,
    status,
  };
  if (internalMax !== undefined) row.internalMax = internalMax;
  if (externalMax !== undefined) row.externalMax = externalMax;
  return row;
}

/**
 * Aggregates subject rows into an overall result.
 */
export function computeOverall(subjects, scale = DEFAULT_GRADE_SCALE) {
  const totalMax = round2(subjects.reduce((sum, s) => sum + Number(s.maxMarks || 0), 0));
  const totalObtained = round2(subjects.reduce((sum, s) => sum + (s.status === 'ABSENT' || s.status === 'WITHHELD' ? 0 : Number(s.obtainedMarks || 0)), 0));
  const percentage = totalMax > 0 ? round2((totalObtained / totalMax) * 100) : 0;

  let status;
  if (subjects.some((s) => s.status === 'WITHHELD')) {
    status = 'WITHHELD';
  } else if (subjects.length === 0) {
    status = 'FAIL';
  } else if (subjects.every((s) => s.status === 'ABSENT')) {
    status = 'ABSENT';
  } else {
    const failed = subjects.filter((s) => s.status !== 'PASS');
    if (failed.length === 0) status = 'PASS';
    else if (failed.length <= 2) status = 'BACKLOG';
    else status = 'FAIL';
  }

  const gradeInfo = gradeForPercentage(percentage, scale);
  const grade = status === 'PASS' || status === 'BACKLOG' ? gradeInfo.grade : (status === 'FAIL' ? 'F' : gradeInfo.grade);
  const gradePoint = status === 'PASS' || status === 'BACKLOG' ? gradeInfo.gradePoint : 0;

  return {
    totalMax,
    totalObtained,
    percentage,
    grade,
    gradePoint,
    status,
  };
}

export default { gradeForPercentage, computeSubjectResult, computeOverall, round2 };
