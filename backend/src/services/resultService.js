import crypto from 'node:crypto';
import mongoose from 'mongoose';
import QRCode from 'qrcode';
import Result from '../models/Result.js';
import Student from '../models/Student.js';
import Subject from '../models/Subject.js';
import ExamSession from '../models/ExamSession.js';
import Course from '../models/Course.js';
import ApiError from '../utils/ApiError.js';
import { computeSubjectResult, computeOverall, round2 } from '../utils/grades.js';
import { getGradeScale } from './settingsService.js';
import config from '../config/env.js';

const VERIFY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateVerificationId() {
  const bytes = crypto.randomBytes(10);
  let body = '';
  for (let i = 0; i < 10; i += 1) body += VERIFY_ALPHABET[bytes[i] % VERIFY_ALPHABET.length];
  return `WBBVET-${body.slice(0, 5)}-${body.slice(5)}`;
}

export async function uniqueVerificationId() {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const id = generateVerificationId();
    // eslint-disable-next-line no-await-in-loop
    const exists = await Result.exists({ verificationId: id });
    if (!exists) return id;
  }
  throw new ApiError(500, 'Could not generate a unique verification ID');
}

export const termLabelFor = (course, term) => {
  if (!course) return `Term ${term}`;
  return course.structure === 'year' ? `Year ${term}` : `Semester ${term}`;
};

const summarize = (sheet) => ({
  subjects: (sheet.subjects || []).map((s) => ({
    subjectCode: s.subjectCode, subjectName: s.subjectName, maxMarks: s.maxMarks,
    internalMarks: s.internalMarks, externalMarks: s.externalMarks,
    obtainedMarks: s.obtainedMarks, grade: s.grade, status: s.status,
  })),
  totalMax: sheet.totalMax,
  totalObtained: sheet.totalObtained,
  percentage: sheet.percentage,
  grade: sheet.grade,
  status: sheet.status,
  isPublished: sheet.isPublished,
  marksheetNumber: sheet.marksheetNumber,
  marksheetVersion: sheet.marksheetVersion,
});

/** Standard Indian university division from the overall percentage. */
export function computeDivision(percentage) {
  const pct = Number(percentage) || 0;
  if (pct >= 60) return 'First Division';
  if (pct >= 45) return 'Second Division';
  if (pct >= 33) return 'Third Division';
  return '';
}

/** Human-readable, unique-per-version marksheet number. */
export function buildMarksheetNumber({ enrollmentNo, termLabel, academicYear, version }) {
  const clean = (v) => String(v || '').toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `WBBVET/MS/${clean(academicYear) || 'NA'}/${clean(enrollmentNo)}/${clean(termLabel) || 'T0'}/V${version || 1}`;
}

export async function uniqueMarksheetNumber(sheet) {
  const base = { enrollmentNo: sheet.enrollmentNo, termLabel: sheet.termLabel, academicYear: sheet.academicYear };
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const candidate = attempt === 0
      ? buildMarksheetNumber({ ...base, version: sheet.marksheetVersion || 1 })
      : `${buildMarksheetNumber({ ...base, version: sheet.marksheetVersion || 1 })}-${attempt}`;
    // eslint-disable-next-line no-await-in-loop
    const exists = await Result.exists({ marksheetNumber: candidate, _id: { $ne: sheet._id } });
    if (!exists) return candidate;
  }
  throw new ApiError(500, 'Could not generate a unique marksheet number');
}

/**
 * Shared marksheet DTO used by the browser template and the PDF generator so
 * both always show identical data.
 */
export async function buildMarksheetData(result, { qr = true } = {}) {
  const student = await Student.findById(result.student).select('fullName fatherName motherName').lean();
  const verifyUrl = result.verificationId ? `${config.clientUrl}/verify-result/${result.verificationId}` : '';
  let qrDataUrl = '';
  if (qr && verifyUrl) {
    qrDataUrl = await QRCode.toDataURL(verifyUrl, { width: 240, margin: 1, color: { dark: '#6E1423', light: '#FFFFFF' } });
  }
  const subjects = (result.subjects || []).map((s, i) => ({
    sNo: i + 1,
    subjectCode: s.subjectCode,
    subjectName: s.subjectName,
    maxMarks: s.maxMarks,
    minMarks: s.minMarks,
    internalMax: s.internalMax || 0,
    externalMax: s.externalMax || 0,
    internalMarks: s.internalMarks,
    externalMarks: s.externalMarks,
    obtainedMarks: s.obtainedMarks,
    grade: s.grade,
    status: s.status,
  }));
  return {
    university: {
      name: config.university.name,
      boardName: config.university.tagline,
      address: config.university.address,
      email: config.university.email,
    },
    title: 'STATEMENT OF MARKS',
    examDepartment: 'Examination Department',
    student: {
      name: result.studentName || student?.fullName || '',
      fatherName: result.fatherName || student?.fatherName || '',
      motherName: student?.motherName || '',
      enrollmentNo: result.enrollmentNo,
    },
    courseName: result.courseName,
    centreName: result.centreName || '',
    examSessionName: result.examSessionName,
    academicYear: result.academicYear,
    term: result.term,
    termLabel: result.termLabel || `Term ${result.term}`,
    subjects,
    summary: {
      totalMax: result.totalMax,
      totalObtained: result.totalObtained,
      percentage: result.percentage,
      grade: result.grade,
      status: result.status,
      division: computeDivision(result.percentage),
    },
    verification: {
      marksheetNumber: result.marksheetNumber || '',
      verificationId: result.verificationId || '',
      version: result.marksheetVersion || 1,
      issueDate: result.issueDate || result.publishedAt || null,
      verifyUrl,
      qrDataUrl,
      isPublished: Boolean(result.isPublished),
    },
  };
}

/**
 * Builds a validated subject row for a Result sheet from a Subject master doc
 * and raw marks input. Throws ApiError(422) on invalid marks.
 */
export function buildSubjectRow(subject, input, scale) {
  try {
    const computed = computeSubjectResult(
      {
        maxMarks: input.maxMarks ?? subject.maxMarks,
        minMarks: input.minMarks ?? subject.minMarks,
        internalMax: input.internalMax ?? (subject.internalMax || undefined),
        externalMax: input.externalMax ?? (subject.externalMax || undefined),
        internalMarks: input.internalMarks,
        externalMarks: input.externalMarks,
        obtainedMarks: input.obtainedMarks,
        absent: input.absent,
        withheld: input.withheld,
      },
      scale
    );
    return {
      subject: subject._id,
      subjectName: subject.name,
      subjectCode: subject.code,
      internalMax: subject.internalMax || 0,
      externalMax: subject.externalMax || 0,
      ...computed,
    };
  } catch (error) {
    throw new ApiError(422, `${subject.code}: ${error.message}`);
  }
}

/** Recomputes totals, grade and status on a Result document in place. */
export function recalculateSheet(sheet, scale) {
  const overall = computeOverall(sheet.subjects, scale);
  sheet.totalMax = overall.totalMax;
  sheet.totalObtained = overall.totalObtained;
  sheet.percentage = overall.percentage;
  sheet.grade = overall.grade;
  sheet.gradePoint = overall.gradePoint;
  sheet.status = sheet.withheld && overall.status !== 'WITHHELD' ? 'WITHHELD' : overall.status;
  return sheet;
}

/**
 * Creates or updates a result sheet for one student + exam session + term.
 * Editing is blocked while a result is published.
 */
export async function saveResultSheet({ student, examSession, term, subjects, user, note = '', source = 'manual', entryMode = 'manual' }) {
  const scale = await getGradeScale();
  const course = await Course.findById(student.course);
  if (!course) throw ApiError.badRequest('Student course not found');
  if (!subjects?.length) throw ApiError.badRequest('At least one subject is required');
  if (term < 1 || term > course.totalTerms) {
    throw ApiError.badRequest(`Term must be between 1 and ${course.totalTerms} for ${course.name}`);
  }

  const existing = await Result.findOne({ student: student._id, examSession: examSession._id, term });
  if (existing?.isPublished) {
    throw ApiError.conflict('Result is already published. Unpublish it before editing.');
  }

  const subjectIds = subjects.map((s) => s.subjectId);
  if (new Set(subjectIds).size !== subjectIds.length) throw ApiError.badRequest('Duplicate subjects in the result entry');
  const subjectDocs = await Subject.find({ _id: { $in: subjectIds }, course: student.course });
  const subjectMap = new Map(subjectDocs.map((s) => [String(s._id), s]));

  const rows = subjects.map((entry) => {
    const doc = subjectMap.get(String(entry.subjectId));
    if (!doc) throw ApiError.badRequest(`Subject ${entry.subjectId} does not belong to ${course.name}`);
    if (doc.term !== Number(term)) throw ApiError.badRequest(`Subject ${doc.code} is not part of term ${term}`);
    return buildSubjectRow(doc, entry, scale);
  });

  const before = existing ? summarize(existing) : null;
  const sheet = existing || new Result({
    student: student._id,
    enrollmentNo: student.enrollmentNo,
    studentName: student.fullName,
    fatherName: student.fatherName,
    course: student.course,
    courseName: course.name,
    centre: student.centre?._id || student.centre,
    centreName: student.centre?.name || '',
    examSession: examSession._id,
    examSessionName: examSession.name,
    academicYear: examSession.academicYear,
    term: Number(term),
    termLabel: termLabelFor(course, Number(term)),
    enteredBy: user?._id,
    verificationId: existing?.verificationId || await uniqueVerificationId(),
    revisions: [],
  });

  // Keep centre/course snapshots current
  sheet.studentName = student.fullName;
  sheet.fatherName = student.fatherName;
  sheet.courseName = course.name;
  sheet.centreName = student.centre?.name || sheet.centreName;
  sheet.enrollmentNo = student.enrollmentNo;
  sheet.termLabel = termLabelFor(course, Number(term));
  if (entryMode) sheet.entryMode = entryMode;
  if (!sheet.marksheetNumber) sheet.marksheetNumber = await uniqueMarksheetNumber(sheet);

  // Merge: replace rows for submitted subjects, keep other previously entered subjects
  const incomingCodes = new Set(rows.map((r) => r.subjectCode));
  const retained = (existing?.subjects || []).filter((s) => !incomingCodes.has(s.subjectCode));
  sheet.subjects = [...retained, ...rows].sort((a, b) => a.subjectCode.localeCompare(b.subjectCode));
  recalculateSheet(sheet, scale);
  sheet.lastEditedBy = user?._id;
  sheet.withheld = sheet.subjects.length > 0 && sheet.subjects.every((s) => s.status === 'WITHHELD');

  sheet.revisions.push({
    action: existing ? (source === 'import' ? 'bulk_import_update' : 'updated') : (source === 'import' ? 'bulk_import_created' : 'created'),
    changedBy: user?._id,
    changedByName: user?.name || '',
    before,
    after: summarize(sheet),
    note,
  });

  await sheet.save();
  return sheet;
}

/**
 * Publishes the given result documents. All sheets must have at least one subject.
 */
export async function publishSheets(sheets, user, note = '') {
  if (!sheets.length) throw ApiError.badRequest('No results selected for publication');
  const incomplete = sheets.filter((s) => !s.subjects?.length);
  if (incomplete.length) {
    throw ApiError.badRequest(`${incomplete.length} result(s) have no subject entries and cannot be published`);
  }
  const unverified = sheets.filter((s) => !s.verified);
  if (unverified.length) {
    const list = unverified.slice(0, 5).map((s) => s.enrollmentNo).join(', ');
    throw ApiError.badRequest(
      `${unverified.length} result sheet(s) are not verified against approved examination records and cannot be published (${list}${unverified.length > 5 ? ', …' : ''}). Verify them first.`
    );
  }
  const now = new Date();
  for (const sheet of sheets) {
    if (sheet.isPublished) continue;
    if (!sheet.verificationId) {
      // eslint-disable-next-line no-await-in-loop
      sheet.verificationId = await uniqueVerificationId();
    }
    if (!sheet.marksheetNumber) {
      // eslint-disable-next-line no-await-in-loop
      sheet.marksheetNumber = await uniqueMarksheetNumber(sheet);
    }
    sheet.isPublished = true;
    sheet.publishedAt = now;
    sheet.publishedBy = user?._id;
    sheet.issueDate = now;
    sheet.revisions.push({
      action: 'published', changedBy: user?._id, changedByName: user?.name || '', at: now, note,
    });
    // eslint-disable-next-line no-await-in-loop
    await sheet.save();
  }
  return { published: sheets.filter((s) => s.isPublished).length, publishedAt: now };
}

export async function unpublishSheets(sheets, user, note = '') {
  if (!sheets.length) throw ApiError.badRequest('No results selected');
  const now = new Date();
  for (const sheet of sheets) {
    if (!sheet.isPublished) continue;
    sheet.isPublished = false;
    sheet.publishedAt = undefined;
    sheet.publishedBy = undefined;
    sheet.revisions.push({
      action: 'unpublished', changedBy: user?._id, changedByName: user?.name || '', at: now, note,
    });
    // eslint-disable-next-line no-await-in-loop
    await sheet.save();
  }
  return { unpublished: sheets.length };
}

/**
 * Resolves raw imported rows (already mapped to field names) into validated
 * groups. Throws ApiError(422) with a list of row errors when anything is invalid.
 * No database writes happen here.
 */
export async function validateResultRowsDetailed(rows) {
  const errors = [];
  if (!rows?.length) throw ApiError.badRequest('The uploaded file contains no data rows');

  const scale = await getGradeScale();
  const enrollmentNos = [...new Set(rows.map((r) => String(r.enrollmentNo || '').trim().toUpperCase()).filter(Boolean))];
  const sessionCodes = [...new Set(rows.map((r) => String(r.examSessionCode || '').trim().toUpperCase()).filter(Boolean))];

  const [students, sessions] = await Promise.all([
    Student.find({ enrollmentNo: { $in: enrollmentNos } }).populate('centre', 'name').populate('course', 'name code totalTerms structure'),
    ExamSession.find({ code: { $in: sessionCodes } }),
  ]);
  const studentMap = new Map(students.map((s) => [s.enrollmentNo, s]));
  const sessionMap = new Map(sessions.map((s) => [s.code, s]));

  const courseIds = [...new Set(students.map((s) => String(s.course?._id || s.course)))];
  const subjects = await Subject.find({ course: { $in: courseIds } });
  const subjectKey = (courseId, code) => `${courseId}::${String(code).toUpperCase()}`;
  const subjectMap = new Map(subjects.map((s) => [subjectKey(s.course, s.code), s]));

  const groups = new Map();
  const seen = new Set();

  rows.forEach((raw, index) => {
    const rowNo = raw.__row || index + 2;
    const enrollmentNo = String(raw.enrollmentNo || '').trim().toUpperCase();
    const sessionCode = String(raw.examSessionCode || '').trim().toUpperCase();
    const subjectCode = String(raw.subjectCode || '').trim().toUpperCase();
    const term = Number(raw.term);

    const rowErrors = [];
    if (!enrollmentNo) rowErrors.push('Enrollment number is required');
    if (!sessionCode) rowErrors.push('Exam session code is required');
    if (!subjectCode) rowErrors.push('Subject code is required');
    if (!Number.isInteger(term) || term < 1) rowErrors.push('Term must be a positive integer');

    const student = studentMap.get(enrollmentNo);
    const session = sessionMap.get(sessionCode);
    if (enrollmentNo && !student) rowErrors.push(`Student ${enrollmentNo} not found`);
    if (sessionCode && !session) rowErrors.push(`Exam session ${sessionCode} not found`);

    let subject = null;
    if (student && subjectCode) {
      const courseId = String(student.course?._id || student.course);
      subject = subjectMap.get(subjectKey(courseId, subjectCode));
      if (!subject) rowErrors.push(`Subject ${subjectCode} is not defined for ${student.course?.code || 'the student course'}`);
      else if (subject.term !== term) rowErrors.push(`Subject ${subjectCode} belongs to term ${subject.term}, not ${term}`);
    }
    if (student && Number.isInteger(term) && (term < 1 || term > (student.course?.totalTerms || 12))) {
      rowErrors.push(`Term ${term} is out of range for ${student.course?.name || 'the course'}`);
    }

    let computed = null;
    if (subject && rowErrors.length === 0) {
      try {
        computed = buildSubjectRow(subject, {
          internalMarks: raw.internalMarks,
          externalMarks: raw.externalMarks,
          obtainedMarks: raw.obtainedMarks,
          absent: raw.absent,
          withheld: raw.withheld,
        }, scale);
      } catch (error) {
        rowErrors.push(error.message);
      }
    }

    if (rowErrors.length) {
      errors.push({ row: rowNo, enrollmentNo, message: rowErrors.join('; ') });
      return;
    }

    const dupKey = `${student._id}::${session._id}::${term}::${subject.code}`;
    if (seen.has(dupKey)) {
      errors.push({ row: rowNo, enrollmentNo, message: `Duplicate row for ${subject.code} in the same session and term` });
      return;
    }
    seen.add(dupKey);

    const groupKey = `${student._id}::${session._id}::${term}`;
    if (!groups.has(groupKey)) {
      groups.set(groupKey, { student, session, term, rows: [] });
    }
    groups.get(groupKey).rows.push({ subject, computed, rowNo });
  });

  if (errors.length) {
    return { groups: [], errors };
  }
  return { groups: [...groups.values()], errors };
}

export async function validateResultRows(rows) {
  const { groups, errors } = await validateResultRowsDetailed(rows);
  if (errors.length) {
    throw new ApiError(422, `Import validation failed with ${errors.length} error(s)`, errors.slice(0, 200));
  }
  return groups;
}

/**
 * Marks selected result sheets as verified against approved examination
 * records. Verification is recorded in the revision history.
 */
export async function verifySheets(sheets, user, note = '') {
  if (!sheets.length) throw ApiError.badRequest('No results selected for verification');
  const now = new Date();
  for (const sheet of sheets) {
    sheet.verified = true;
    sheet.verifiedAt = now;
    sheet.verifiedBy = user?._id;
    sheet.revisions.push({
      action: 'verified', changedBy: user?._id, changedByName: user?.name || '', at: now,
      note: note || 'Verified against approved examination records',
    });
    // eslint-disable-next-line no-await-in-loop
    await sheet.save();
  }
  return { verified: sheets.length, verifiedAt: now };
}

/**
 * Authorized correction of an already-published result.
 * - requires a reason
 * - snapshots the previous version (marks, totals, verification ID, marksheet number)
 * - invalidates the previous verification reference
 * - issues a new marksheet version + verification ID
 * - returns the sheet to draft so the corrected marksheet is reviewed and republished explicitly
 */
export async function correctPublishedResult({ result, subjects, user, reason }) {
  const correctionReason = String(reason || '').trim();
  if (correctionReason.length < 5) throw ApiError.badRequest('A correction reason (at least 5 characters) is required');
  if (!subjects?.length) throw ApiError.badRequest('At least one subject is required');
  if (!result) throw ApiError.notFound('Result not found');

  const scale = await getGradeScale();
  const course = await Course.findById(result.course);
  if (!course) throw ApiError.badRequest('Result course not found');
  const student = await Student.findById(result.student).populate('centre', 'name');
  if (!student) throw ApiError.badRequest('Result student not found');

  const subjectIds = subjects.map((s) => s.subjectId);
  if (new Set(subjectIds).size !== subjectIds.length) throw ApiError.badRequest('Duplicate subjects in the correction');
  const subjectDocs = await Subject.find({ _id: { $in: subjectIds }, course: student.course });
  const subjectMap = new Map(subjectDocs.map((s) => [String(s._id), s]));
  const rows = subjects.map((entry) => {
    const doc = subjectMap.get(String(entry.subjectId));
    if (!doc) throw ApiError.badRequest(`Subject ${entry.subjectId} does not belong to ${course.name}`);
    if (doc.term !== Number(result.term)) throw ApiError.badRequest(`Subject ${doc.code} is not part of term ${result.term}`);
    return buildSubjectRow(doc, entry, scale);
  });

  const before = summarize(result);
  const oldVersion = result.marksheetVersion || 1;
  result.previousVersions.push({
    version: oldVersion,
    marksheetNumber: result.marksheetNumber || '',
    verificationId: result.verificationId || '',
    subjects: result.subjects.map((s) => s.toObject ? s.toObject() : s),
    totalMax: result.totalMax,
    totalObtained: result.totalObtained,
    percentage: result.percentage,
    grade: result.grade,
    status: result.status,
    isPublished: result.isPublished,
    publishedAt: result.publishedAt,
    issueDate: result.issueDate,
    reason: correctionReason,
    changedBy: user?._id,
    changedByName: user?.name || '',
    at: new Date(),
  });
  if (result.verificationId) result.supersededVerificationIds.push(result.verificationId);

  result.subjects = [...rows].sort((a, b) => a.subjectCode.localeCompare(b.subjectCode));
  recalculateSheet(result, scale);
  result.withheld = result.subjects.length > 0 && result.subjects.every((s) => s.status === 'WITHHELD');
  result.marksheetVersion = oldVersion + 1;
  result.marksheetNumber = await uniqueMarksheetNumber(result);
  result.verificationId = await uniqueVerificationId();
  result.isPublished = false;
  result.publishedAt = undefined;
  result.publishedBy = undefined;
  result.issueDate = undefined;
  result.verified = false;
  result.verifiedAt = undefined;
  result.verifiedBy = undefined;
  result.lastEditedBy = user?._id;

  result.revisions.push({
    action: 'corrected',
    changedBy: user?._id,
    changedByName: user?.name || '',
    before,
    after: summarize(result),
    note: correctionReason,
  });
  await result.save();
  return result;
}


/**
 * Applies validated groups. Uses snapshot-based rollback so a failure part-way
 * through leaves the database exactly as it was before the import.
 */
export async function applyResultImport(groups, user, note = '') {
  const snapshots = [];
  const applied = [];
  try {
    for (const group of groups) {
      const { student, session, term, rows } = group;
      const filter = { student: student._id, examSession: session._id, term };
      // eslint-disable-next-line no-await-in-loop
      let existing = await Result.findOne(filter);
      if (existing?.isPublished) {
        throw ApiError.conflict(`Result for ${student.enrollmentNo} (${session.code}, term ${term}) is published. Unpublish before importing.`);
      }
      snapshots.push({ filter, existing: existing ? existing.toObject() : null });

      const course = student.course;
      if (!existing) {
        // eslint-disable-next-line no-await-in-loop
        existing = new Result({
          student: student._id,
          enrollmentNo: student.enrollmentNo,
          studentName: student.fullName,
          fatherName: student.fatherName,
          course: course._id || course,
          courseName: course.name,
          centre: student.centre?._id || student.centre,
          centreName: student.centre?.name || '',
          examSession: session._id,
          examSessionName: session.name,
          academicYear: session.academicYear,
          term,
          termLabel: termLabelFor(course, term),
          enteredBy: user?._id,
          verificationId: await uniqueVerificationId(),
          revisions: [],
        });
      } else {
        existing.studentName = student.fullName;
        existing.fatherName = student.fatherName;
        existing.courseName = course.name;
        existing.centreName = student.centre?.name || existing.centreName;
        existing.termLabel = termLabelFor(course, term);
      }

      const before = existing.isNew ? null : summarize(existing);
      const incoming = rows.map((r) => r.computed);
      const incomingCodes = new Set(incoming.map((r) => r.subjectCode));
      const retained = existing.isNew ? [] : existing.subjects.filter((s) => !incomingCodes.has(s.subjectCode));
      existing.subjects = [...retained, ...incoming].sort((a, b) => a.subjectCode.localeCompare(b.subjectCode));
      recalculateSheet(existing, await getGradeScale());
      existing.withheld = existing.subjects.length > 0 && existing.subjects.every((s) => s.status === 'WITHHELD');
      existing.entryMode = 'quick';
      existing.lastEditedBy = user?._id;
      if (!existing.marksheetNumber) {
        // eslint-disable-next-line no-await-in-loop
        existing.marksheetNumber = await uniqueMarksheetNumber(existing);
      }
      existing.revisions.push({
        action: existing.isNew ? 'bulk_import_created' : 'bulk_import_update',
        changedBy: user?._id, changedByName: user?.name || '', before, after: summarize(existing), note,
      });
      // eslint-disable-next-line no-await-in-loop
      await existing.save();
      applied.push({ enrollmentNo: student.enrollmentNo, sessionCode: session.code, term, subjects: rows.length });
    }
  } catch (error) {
    // Compensating rollback
    for (const snap of snapshots.reverse()) {
      try {
        if (snap.existing) {
          // eslint-disable-next-line no-await-in-loop
          await Result.replaceOne(snap.filter, snap.existing);
        } else {
          // eslint-disable-next-line no-await-in-loop
          await Result.deleteOne(snap.filter);
        }
      } catch (rollbackError) {
        // eslint-disable-next-line no-console
        console.error('[result-import] rollback failed', rollbackError.message);
      }
    }
    if (error instanceof ApiError) throw error;
    throw new ApiError(500, `Bulk import failed and was rolled back: ${error.message}`);
  }
  return { sheets: applied.length, subjects: applied.reduce((n, a) => n + a.subjects, 0), applied };
}

/**
 * Saves several result sheets (quick entry review step) with snapshot-based
 * rollback so a failure part-way leaves the database unchanged.
 */
export async function saveManyResultSheets(entries, user, note = '') {
  if (!entries?.length) throw ApiError.badRequest('No result entries submitted');
  const snapshots = [];
  const saved = [];
  try {
    for (const entry of entries) {
      // eslint-disable-next-line no-await-in-loop
      const [student, session] = await Promise.all([
        Student.findById(entry.studentId).populate('centre', 'name'),
        ExamSession.findById(entry.examSessionId),
      ]);
      if (!student) throw ApiError.badRequest(`Student ${entry.studentId} not found`);
      if (!session) throw ApiError.badRequest(`Examination session ${entry.examSessionId} not found`);
      const filter = { student: student._id, examSession: session._id, term: Number(entry.term) };
      // eslint-disable-next-line no-await-in-loop
      const existing = await Result.findOne(filter);
      if (existing?.isPublished) {
        throw ApiError.conflict(`Result for ${student.enrollmentNo} is published. Use the correction workflow instead.`);
      }
      snapshots.push({ filter, existing: existing ? existing.toObject() : null });
      // eslint-disable-next-line no-await-in-loop
      const sheet = await saveResultSheet({
        student, examSession: session, term: Number(entry.term), subjects: entry.subjects,
        user, note: entry.note || note, source: 'import', entryMode: entry.entryMode || 'quick',
      });
      saved.push(sheet);
    }
  } catch (error) {
    for (const snap of snapshots.reverse()) {
      try {
        if (snap.existing) {
          // eslint-disable-next-line no-await-in-loop
          await Result.replaceOne(snap.filter, snap.existing);
        } else {
          // eslint-disable-next-line no-await-in-loop
          await Result.deleteOne(snap.filter);
        }
      } catch (rollbackError) {
        // eslint-disable-next-line no-console
        console.error('[result-bulk-save] rollback failed', rollbackError.message);
      }
    }
    if (error instanceof ApiError) throw error;
    throw new ApiError(500, `Bulk save failed and was rolled back: ${error.message}`);
  }
  return {
    sheets: saved.length,
    results: saved.map((s) => ({
      _id: s._id, enrollmentNo: s.enrollmentNo, termLabel: s.termLabel,
      totalObtained: s.totalObtained, totalMax: s.totalMax, percentage: s.percentage,
      grade: s.grade, status: s.status,
    })),
  };
}

export function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

export { round2, summarize };
export default {
  saveResultSheet, publishSheets, unpublishSheets, validateResultRows, applyResultImport,
  recalculateSheet, buildSubjectRow, generateVerificationId, uniqueVerificationId, termLabelFor,
};
