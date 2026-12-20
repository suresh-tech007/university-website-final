import mongoose from 'mongoose';
import Student from '../models/Student.js';
import Centre from '../models/Centre.js';
import Course from '../models/Course.js';
import Result from '../models/Result.js';
import ExamSession from '../models/ExamSession.js';
import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { buildWorkbook } from '../services/excelService.js';
import { generateReportPDF } from '../services/pdfService.js';
import { logActivity } from '../services/auditService.js';
import { isCentreScoped } from '../middleware/authorize.js';

async function centreScope(user) {
  if (!isCentreScoped(user)) return {};
  const centres = await Centre.find({ manager: user._id }).select('_id').lean();
  return { centre: { $in: centres.map((c) => c._id) } };
}

export const centreWiseReport = asyncHandler(async (req, res) => {
  const match = await centreScope(req.user);
  const rows = await Student.aggregate([
    { $match: match },
    {
      $group: {
        _id: '$centre',
        totalStudents: { $sum: 1 },
        active: { $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] } },
        inactive: { $sum: { $cond: [{ $eq: ['$status', 'inactive'] }, 1, 0] } },
        graduated: { $sum: { $cond: [{ $eq: ['$status', 'graduated'] }, 1, 0] } },
      },
    },
    { $lookup: { from: 'centres', localField: '_id', foreignField: '_id', as: 'centre' } },
    { $unwind: { path: '$centre', preserveNullAndEmptyArrays: true } },
    { $project: { _id: 0, centreId: '$_id', name: '$centre.name', code: '$centre.code', city: '$centre.address.city', totalStudents: 1, active: 1, inactive: 1, graduated: 1 } },
    { $sort: { totalStudents: -1 } },
  ]);
  return sendSuccess(res, { data: { rows } });
});

export const centreWiseExport = asyncHandler(async (req, res) => {
  const match = await centreScope(req.user);
  const rows = await Student.aggregate([
    { $match: match },
    { $group: { _id: '$centre', totalStudents: { $sum: 1 }, active: { $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] } } } },
    { $lookup: { from: 'centres', localField: '_id', foreignField: '_id', as: 'centre' } },
    { $unwind: { path: '$centre', preserveNullAndEmptyArrays: true } },
    { $project: { _id: 0, code: '$centre.code', name: '$centre.name', totalStudents: 1, active: 1 } },
    { $sort: { totalStudents: -1 } },
  ]);
  const buffer = await buildWorkbook({
    sheets: [{
      name: 'Centre Report',
      columns: [
        { header: 'Centre Code', key: 'code' }, { header: 'Centre Name', key: 'name' },
        { header: 'Total Students', key: 'totalStudents' }, { header: 'Active Students', key: 'active' },
      ],
      rows,
    }],
  });
  await logActivity(req, { action: 'report_export', module: 'reports', description: 'Exported centre-wise student report' });
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="centre-wise-report.xlsx"');
  return res.send(buffer);
});

function resultFilter(query) {
  // Aggregation pipelines do not cast strings to ObjectIds, so cast explicitly.
  const filter = {};
  if (query.examSession && objectIdSafe(query.examSession)) filter.examSession = objectIdSafe(query.examSession);
  if (query.course && objectIdSafe(query.course)) filter.course = objectIdSafe(query.course);
  if (query.term) filter.term = Number(query.term);
  if (query.centre && objectIdSafe(query.centre)) filter.centre = objectIdSafe(query.centre);
  return filter;
}

export const resultReport = asyncHandler(async (req, res) => {
  const scope = await centreScope(req.user);
  const filter = { ...scope, ...resultFilter(req.query) };
  const [summary, gradeDistribution, subjectStats, toppers, session] = await Promise.all([
    Result.aggregate([
      { $match: filter },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          published: { $sum: { $cond: ['$isPublished', 1, 0] } },
          pass: { $sum: { $cond: [{ $eq: ['$status', 'PASS'] }, 1, 0] } },
          fail: { $sum: { $cond: [{ $eq: ['$status', 'FAIL'] }, 1, 0] } },
          backlog: { $sum: { $cond: [{ $eq: ['$status', 'BACKLOG'] }, 1, 0] } },
          absent: { $sum: { $cond: [{ $eq: ['$status', 'ABSENT'] }, 1, 0] } },
          withheld: { $sum: { $cond: [{ $eq: ['$status', 'WITHHELD'] }, 1, 0] } },
          avgPercentage: { $avg: '$percentage' },
        },
      },
    ]),
    Result.aggregate([
      { $match: filter },
      { $group: { _id: '$grade', count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    Result.aggregate([
      { $match: filter },
      { $unwind: '$subjects' },
      {
        $group: {
          _id: { code: '$subjects.subjectCode', name: '$subjects.subjectName' },
          appeared: { $sum: 1 },
          passed: { $sum: { $cond: [{ $eq: ['$subjects.status', 'PASS'] }, 1, 0] } },
          avgMarks: { $avg: '$subjects.obtainedMarks' },
        },
      },
      { $project: { _id: 0, code: '$_id.code', name: '$_id.name', appeared: 1, passed: 1, avgMarks: { $round: ['$avgMarks', 2] }, passPercentage: { $round: [{ $multiply: [{ $divide: ['$passed', '$appeared'] }, 100] }, 2] } } },
      { $sort: { code: 1 } },
    ]),
    Result.find({ ...filter, isPublished: true })
      .select('enrollmentNo studentName courseName termLabel percentage grade status')
      .sort({ percentage: -1 }).limit(10).lean(),
    req.query.examSession ? ExamSession.findById(req.query.examSession).select('name code academicYear').lean() : null,
  ]);

  const data = summary[0] || { total: 0, published: 0, pass: 0, fail: 0, backlog: 0, absent: 0, withheld: 0, avgPercentage: 0 };
  delete data._id;
  data.passPercentage = data.total ? Math.round((data.pass / data.total) * 10000) / 100 : 0;
  data.avgPercentage = Math.round((data.avgPercentage || 0) * 100) / 100;
  return sendSuccess(res, {
    data: {
      summary: data,
      gradeDistribution: gradeDistribution.map((g) => ({ grade: g._id, count: g.count })),
      subjectStats,
      toppers,
      session,
    },
  });
});

export const resultReportExport = asyncHandler(async (req, res) => {
  const scope = await centreScope(req.user);
  const filter = { ...scope, ...resultFilter(req.query) };
  const results = await Result.find(filter).sort({ enrollmentNo: 1, term: 1 }).limit(10000).lean();
  const rows = results.map((r) => ({
    enrollmentNo: r.enrollmentNo, studentName: r.studentName, courseName: r.courseName, centreName: r.centreName,
    examSessionName: r.examSessionName, term: r.termLabel, totalMax: r.totalMax, totalObtained: r.totalObtained,
    percentage: r.percentage, grade: r.grade, status: r.status, published: r.isPublished ? 'Yes' : 'No',
    verificationId: r.verificationId || '',
  }));
  const buffer = await buildWorkbook({
    sheets: [{
      name: 'Examination Report',
      columns: [
        { header: 'Enrollment No', key: 'enrollmentNo' }, { header: 'Student Name', key: 'studentName' },
        { header: 'Course', key: 'courseName' }, { header: 'Centre', key: 'centreName' },
        { header: 'Session', key: 'examSessionName' }, { header: 'Term', key: 'term' },
        { header: 'Total Max', key: 'totalMax' }, { header: 'Obtained', key: 'totalObtained' },
        { header: 'Percentage', key: 'percentage' }, { header: 'Grade', key: 'grade' },
        { header: 'Status', key: 'status' }, { header: 'Published', key: 'published' },
        { header: 'Verification ID', key: 'verificationId' },
      ],
      rows,
    }],
  });
  await logActivity(req, { action: 'report_export', module: 'reports', description: 'Exported examination report' });
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="examination-report.xlsx"');
  return res.send(buffer);
});

export const resultReportPDF = asyncHandler(async (req, res) => {
  const scope = await centreScope(req.user);
  const filter = { ...scope, ...resultFilter(req.query) };
  const [results, session] = await Promise.all([
    Result.find(filter).sort({ enrollmentNo: 1 }).limit(2000).lean(),
    req.query.examSession ? ExamSession.findById(req.query.examSession).lean() : null,
  ]);
  const rows = results.map((r, i) => [
    i + 1, r.enrollmentNo, r.studentName, r.courseName, r.termLabel,
    `${r.totalObtained}/${r.totalMax}`, `${r.percentage}%`, r.grade, r.status, r.isPublished ? 'Yes' : 'No',
  ]);
  const pdf = await generateReportPDF({
    title: 'Examination Result Report',
    subtitle: session ? `${session.name} • ${session.academicYear}` : 'All examination sessions',
    columns: ['#', 'Enrollment', 'Student', 'Course', 'Term', 'Marks', '%', 'Grade', 'Status', 'Published'],
    rows,
    summary: [
      { label: 'Total result sheets', value: results.length },
      { label: 'Published', value: results.filter((r) => r.isPublished).length },
      { label: 'Pass', value: results.filter((r) => r.status === 'PASS').length },
    ],
  });
  await logActivity(req, { action: 'report_export', module: 'reports', description: 'Downloaded examination report PDF' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="examination-report.pdf"');
  return res.send(pdf);
});

export const admissionReport = asyncHandler(async (req, res) => {
  const scope = await centreScope(req.user);
  const match = { ...scope };
  if (req.query.from || req.query.to) {
    match.admissionDate = {};
    if (req.query.from) match.admissionDate.$gte = new Date(req.query.from);
    if (req.query.to) match.admissionDate.$lte = new Date(req.query.to);
  }
  const [bySession, byCourse, byCentre, total] = await Promise.all([
    Student.aggregate([{ $match: match }, { $group: { _id: '$session', count: { $sum: 1 } } }, { $sort: { _id: -1 } }]),
    Student.aggregate([
      { $match: match }, { $group: { _id: '$course', count: { $sum: 1 } } },
      { $lookup: { from: 'courses', localField: '_id', foreignField: '_id', as: 'c' } },
      { $unwind: { path: '$c', preserveNullAndEmptyArrays: true } },
      { $project: { name: '$c.name', code: '$c.code', count: 1 } }, { $sort: { count: -1 } },
    ]),
    Student.aggregate([
      { $match: match }, { $group: { _id: '$centre', count: { $sum: 1 } } },
      { $lookup: { from: 'centres', localField: '_id', foreignField: '_id', as: 'c' } },
      { $unwind: { path: '$c', preserveNullAndEmptyArrays: true } },
      { $project: { name: '$c.name', code: '$c.code', count: 1 } }, { $sort: { count: -1 } },
    ]),
    Student.countDocuments(match),
  ]);
  return sendSuccess(res, {
    data: {
      total,
      bySession: bySession.map((s) => ({ session: s._id, count: s.count })),
      byCourse, byCentre,
    },
  });
});

export const objectIdSafe = (id) => (mongoose.Types.ObjectId.isValid(String(id || '')) ? new mongoose.Types.ObjectId(String(id)) : null);
