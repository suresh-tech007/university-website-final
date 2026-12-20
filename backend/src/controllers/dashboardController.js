import Student from '../models/Student.js';
import Course from '../models/Course.js';
import Centre from '../models/Centre.js';
import ExamSession from '../models/ExamSession.js';
import Result from '../models/Result.js';
import Notice from '../models/Notice.js';
import ActivityLog from '../models/ActivityLog.js';
import asyncHandler from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { isCentreScoped } from '../middleware/authorize.js';

async function scopeFor(user) {
  if (!isCentreScoped(user)) return {};
  const centres = await Centre.find({ manager: user._id }).select('_id').lean();
  return { centre: { $in: centres.map((c) => c._id) } };
}

export const dashboard = asyncHandler(async (req, res) => {
  const scope = await scopeFor(req.user);
  const now = new Date();
  const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

  const [
    totalStudents, activeStudents, totalCourses, activeCourses, totalCentres, activeCentres,
    totalExaminations, publishedResults, pendingResults, latestAdmissions, recentActivities,
    latestResults, admissionsTrend, studentsByCourse, resultsByStatus, noticesCount,
  ] = await Promise.all([
    Student.countDocuments(scope),
    Student.countDocuments({ ...scope, status: 'active' }),
    Course.countDocuments(),
    Course.countDocuments({ isActive: true }),
    Centre.countDocuments(isCentreScoped(req.user) ? { manager: req.user._id } : {}),
    Centre.countDocuments(isCentreScoped(req.user) ? { manager: req.user._id, isActive: true } : { isActive: true }),
    ExamSession.countDocuments({ isActive: true }),
    Result.countDocuments({ ...scope, isPublished: true }),
    Result.countDocuments({ ...scope, isPublished: false }),
    Student.find(scope).populate('course', 'name code').populate('centre', 'name code')
      .sort({ createdAt: -1 }).limit(6).lean(),
    ActivityLog.find(isCentreScoped(req.user) ? { user: req.user._id } : {})
      .sort({ createdAt: -1 }).limit(10).lean(),
    Result.find({ ...scope, isPublished: true })
      .select('enrollmentNo studentName courseName examSessionName termLabel percentage grade status publishedAt')
      .sort({ publishedAt: -1 }).limit(6).lean(),
    Student.aggregate([
      { $match: { ...scope, admissionDate: { $gte: sixMonthsAgo } } },
      {
        $group: {
          _id: { year: { $year: '$admissionDate' }, month: { $month: '$admissionDate' } },
          count: { $sum: 1 },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]),
    Student.aggregate([
      { $match: scope },
      { $group: { _id: '$course', count: { $sum: 1 } } },
      { $lookup: { from: 'courses', localField: '_id', foreignField: '_id', as: 'course' } },
      { $unwind: { path: '$course', preserveNullAndEmptyArrays: true } },
      { $project: { name: '$course.name', code: '$course.code', count: 1 } },
      { $sort: { count: -1 } }, { $limit: 6 },
    ]),
    Result.aggregate([
      { $match: scope },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Notice.countDocuments({ isPublished: true, publishDate: { $lte: now }, $or: [{ expiryDate: null }, { expiryDate: { $gt: now } }] }),
  ]);

  // Fill missing months for a stable chart
  const months = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const match = admissionsTrend.find((t) => t._id.year === d.getFullYear() && t._id.month === d.getMonth() + 1);
    months.push({
      label: d.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' }),
      admissions: match?.count || 0,
    });
  }

  return sendSuccess(res, {
    data: {
      stats: {
        totalStudents, activeStudents, totalCourses, activeCourses, totalCentres, activeCentres,
        totalExaminations, publishedResults, pendingResults, notices: noticesCount,
      },
      latestAdmissions,
      recentActivities,
      latestResults,
      charts: {
        admissionsTrend: months,
        studentsByCourse,
        resultsByStatus: resultsByStatus.map((r) => ({ status: r._id, count: r.count })),
      },
    },
  });
});
