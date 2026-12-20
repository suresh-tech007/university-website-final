import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import PublicLayout from './layouts/PublicLayout.jsx';
import AdminLayout from './layouts/AdminLayout.jsx';
import StudentLayout from './layouts/StudentLayout.jsx';
import { AdminGuard, StudentGuard } from './routes/guards.jsx';
import { Spinner } from './components/ui/index.jsx';

import Home from './pages/public/Home.jsx';
import { About, History, VisionMission, Admissions, Examinations, Contact, NotFound } from './pages/public/ContentPages.jsx';
import { Administration, Chancellor, AcademicCouncil } from './pages/public/People.jsx';
import { Courses, CourseDetail } from './pages/public/Courses.jsx';
import { Centres } from './pages/public/Centres.jsx';
import { AcademicCalendar, Downloads, Gallery, Faq } from './pages/public/Resources.jsx';
import { Notices, NoticeDetail } from './pages/public/Notices.jsx';
import Results from './pages/public/Results.jsx';
import VerifyResult from './pages/public/VerifyResult.jsx';
import { AdminLogin, StudentLogin, ForgotPassword, ResetPassword } from './pages/auth/AuthPages.jsx';

const Dashboard = lazy(() => import('./pages/admin/Dashboard.jsx'));
const Students = lazy(() => import('./pages/admin/Students.jsx'));
const StudentDetail = lazy(() => import('./pages/admin/StudentDetail.jsx'));
const AdminCourses = lazy(() => import('./pages/admin/Courses.jsx'));
const AdminCentres = lazy(() => import('./pages/admin/Centres.jsx'));
const ExamSessions = lazy(() => import('./pages/admin/ExamSessions.jsx'));
const Subjects = lazy(() => import('./pages/admin/Subjects.jsx'));
const Schedules = lazy(() => import('./pages/admin/Schedules.jsx'));
const AdminResults = lazy(() => import('./pages/admin/Results.jsx'));
const ResultEntry = lazy(() => import('./pages/admin/ResultEntry.jsx'));
const QuickResultEntry = lazy(() => import('./pages/admin/QuickResultEntry.jsx'));
const ResultCorrections = lazy(() => import('./pages/admin/ResultCorrections.jsx'));
const ResultCorrection = lazy(() => import('./pages/admin/ResultCorrection.jsx'));
const ResultDetail = lazy(() => import('./pages/admin/ResultDetail.jsx'));
const AdminNotices = lazy(() => import('./pages/admin/Notices.jsx'));
const AdminDocuments = lazy(() => import('./pages/admin/Documents.jsx'));
import { PagesAdmin, PeopleAdmin, GalleryAdmin, CalendarAdmin, FaqAdmin, LinksAdmin } from './pages/admin/Content.jsx';
const Users = lazy(() => import('./pages/admin/Users.jsx'));
const Logs = lazy(() => import('./pages/admin/Logs.jsx'));
const Reports = lazy(() => import('./pages/admin/Reports.jsx'));
const Settings = lazy(() => import('./pages/admin/Settings.jsx'));
const Profile = lazy(() => import('./pages/admin/Profile.jsx'));

const StudentDashboard = lazy(() => import('./pages/student/StudentDashboard.jsx'));
const StudentProfile = lazy(() => import('./pages/student/StudentProfile.jsx'));
const StudentResults = lazy(() => import('./pages/student/StudentResults.jsx'));
const StudentNotices = lazy(() => import('./pages/student/StudentNotices.jsx'));
const StudentDownloads = lazy(() => import('./pages/student/StudentDownloads.jsx'));
const StudentChangePassword = lazy(() => import('./pages/student/StudentChangePassword.jsx'));

function Lazy({ children }) {
  return (
    <Suspense fallback={<div className="flex min-h-[50vh] items-center justify-center"><Spinner className="h-8 w-8" label="Loading…" /></div>}>
      {children}
    </Suspense>
  );
}

export default function App() {
  return (
    <Routes>
      {/* Public website */}
      <Route element={<PublicLayout />}>
        <Route index element={<Home />} />
        <Route path="about" element={<About />} />
        <Route path="history" element={<History />} />
        <Route path="vision-mission" element={<VisionMission />} />
        <Route path="administration" element={<Administration />} />
        <Route path="chancellor" element={<Chancellor />} />
        <Route path="academic-council" element={<AcademicCouncil />} />
        <Route path="courses" element={<Courses />} />
        <Route path="courses/:id" element={<CourseDetail />} />
        <Route path="centres" element={<Centres />} />
        <Route path="admissions" element={<Admissions />} />
        <Route path="examinations" element={<Examinations />} />
        <Route path="results" element={<Results />} />
        <Route path="verify-result" element={<VerifyResult />} />
        <Route path="verify-result/:verificationId" element={<VerifyResult />} />
        <Route path="notices" element={<Notices />} />
        <Route path="notices/:idOrSlug" element={<NoticeDetail />} />
        <Route path="academic-calendar" element={<AcademicCalendar />} />
        <Route path="downloads" element={<Downloads />} />
        <Route path="gallery" element={<Gallery />} />
        <Route path="contact" element={<Contact />} />
        <Route path="faq" element={<Faq />} />
        <Route path="*" element={<NotFound />} />
      </Route>

      {/* Auth pages */}
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/student/login" element={<StudentLogin />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password/:token" element={<ResetPassword />} />

      {/* Admin dashboard */}
      <Route path="/admin" element={<AdminGuard />}>
        <Route element={<AdminLayout />}>
          <Route index element={<Lazy><Dashboard /></Lazy>} />
          <Route element={<AdminGuard permissions={['students:read']} />}>
            <Route path="students" element={<Lazy><Students /></Lazy>} />
            <Route path="students/:id" element={<Lazy><StudentDetail /></Lazy>} />
          </Route>
          <Route element={<AdminGuard permissions={['courses:read']} />}>
            <Route path="courses" element={<Lazy><AdminCourses /></Lazy>} />
          </Route>
          <Route element={<AdminGuard permissions={['centres:read']} />}>
            <Route path="centres" element={<Lazy><AdminCentres /></Lazy>} />
          </Route>
          <Route element={<AdminGuard permissions={['exams:read']} />}>
            <Route path="exam-sessions" element={<Lazy><ExamSessions /></Lazy>} />
            <Route path="subjects" element={<Lazy><Subjects /></Lazy>} />
            <Route path="schedules" element={<Lazy><Schedules /></Lazy>} />
            <Route path="settings" element={<Lazy><Settings /></Lazy>} />
          </Route>
          <Route element={<AdminGuard permissions={['results:read']} />}>
            <Route path="results" element={<Lazy><AdminResults /></Lazy>} />
            <Route path="results/corrections" element={<Lazy><ResultCorrections /></Lazy>} />
            <Route path="results/:id" element={<Lazy><ResultDetail /></Lazy>} />
            <Route path="results/:id/correct" element={<Lazy><ResultCorrection /></Lazy>} />
          </Route>
          <Route element={<AdminGuard permissions={['results:write']} />}>
            <Route path="results-entry" element={<Lazy><ResultEntry /></Lazy>} />
            <Route path="results-quick-entry" element={<Lazy><QuickResultEntry /></Lazy>} />
          </Route>
          <Route element={<AdminGuard permissions={['notices:read']} />}>
            <Route path="notices" element={<Lazy><AdminNotices /></Lazy>} />
          </Route>
          <Route element={<AdminGuard permissions={['documents:read']} />}>
            <Route path="documents" element={<Lazy><AdminDocuments /></Lazy>} />
          </Route>
          <Route element={<AdminGuard permissions={['content:read']} />}>
            <Route path="content/pages" element={<Lazy><PagesAdmin /></Lazy>} />
            <Route path="content/people" element={<Lazy><PeopleAdmin /></Lazy>} />
            <Route path="content/gallery" element={<Lazy><GalleryAdmin /></Lazy>} />
            <Route path="content/calendar" element={<Lazy><CalendarAdmin /></Lazy>} />
            <Route path="content/faqs" element={<Lazy><FaqAdmin /></Lazy>} />
            <Route path="content/links" element={<Lazy><LinksAdmin /></Lazy>} />
          </Route>
          <Route element={<AdminGuard permissions={['users:read']} />}>
            <Route path="users" element={<Lazy><Users /></Lazy>} />
          </Route>
          <Route element={<AdminGuard permissions={['logs:read']} />}>
            <Route path="logs" element={<Lazy><Logs /></Lazy>} />
          </Route>
          <Route element={<AdminGuard permissions={['reports:read']} />}>
            <Route path="reports" element={<Lazy><Reports /></Lazy>} />
          </Route>
          <Route path="profile" element={<Lazy><Profile /></Lazy>} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>
      </Route>

      {/* Student portal */}
      <Route path="/student" element={<StudentGuard />}>
        <Route element={<StudentLayout />}>
          <Route index element={<Lazy><StudentDashboard /></Lazy>} />
          <Route path="profile" element={<Lazy><StudentProfile /></Lazy>} />
          <Route path="results" element={<Lazy><StudentResults /></Lazy>} />
          <Route path="notices" element={<Lazy><StudentNotices /></Lazy>} />
          <Route path="downloads" element={<Lazy><StudentDownloads /></Lazy>} />
          <Route path="change-password" element={<Lazy><StudentChangePassword /></Lazy>} />
        </Route>
      </Route>
    </Routes>
  );
}
