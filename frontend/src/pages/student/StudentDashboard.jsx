import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import {
  Award, Bell, BookOpen, CalendarDays, ChevronRight, Clock, Download, FileText, GraduationCap, IdCard, KeyRound, Newspaper, ShieldAlert, UserRound,
} from 'lucide-react';
import { studentApi } from '../../services/endpoints.js';
import { useQuery } from '../../hooks/useQuery.js';
import { Spinner, ErrorState, EmptyState, Avatar } from '../../components/ui/index.jsx';
import { NoticeItem } from '../../components/public/index.jsx';
import { STATUS_BADGE } from '../../utils/constants.js';
import { formatDate, formatAddress } from '../../utils/format.js';

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function StudentDashboard() {
  const student = useSelector((state) => state.studentAuth.student);

  const resultsFetcher = useCallback(() => studentApi.results(), []);
  const { data: results, loading: resultsLoading, error: resultsError, refetch: refetchResults } = useQuery(resultsFetcher, []);
  const noticesFetcher = useCallback(() => studentApi.notices(), []);
  const { data: notices, loading: noticesLoading, error: noticesError, refetch: refetchNotices } = useQuery(noticesFetcher, []);

  if (!student) return null;
  const course = student.course || {};
  const centre = student.centre || {};
  const published = results || [];
  const latest = published.slice(0, 3);
  const latestNotice = (notices || [])[0];

  return (
    <div className="space-y-5">
      {/* Welcome banner */}
      <div className="card relative overflow-hidden bg-gradient-to-br from-maroon-900 via-maroon-800 to-maroon-700 p-6 text-cream-100 sm:p-7">
        <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full border-[20px] border-gold-400/10" />
        <div className="pointer-events-none absolute -bottom-20 right-24 h-44 w-44 rounded-full border-[14px] border-white/5" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <Avatar name={student.fullName} src={student.photo} size="lg" className="h-16 w-16 border-2 border-gold-400/60 bg-white/10 text-xl" />
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-300">{greeting()}</p>
              <h1 className="mt-0.5 truncate font-display text-2xl font-bold text-white sm:text-3xl">{student.fullName}</h1>
              <p className="mt-1 text-sm text-cream-100/80"><span className="font-mono font-semibold text-gold-300">{student.enrollmentNo}</span> · {course.name || '—'}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/student/results" className="btn-gold btn-sm"><Award className="h-4 w-4" />My Results</Link>
            <Link to="/student/profile" className="btn-sm border border-white/25 bg-white/10 text-white hover:bg-white/20"><UserRound className="h-4 w-4" />My Profile</Link>
          </div>
        </div>
      </div>

      {student.mustChangePassword && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <span className="flex items-center gap-2"><ShieldAlert className="h-4 w-4 shrink-0" />You are using your default date-of-birth password. Please set a new password to keep your account secure.</span>
          <Link to="/student/change-password" className="btn-sm btn-primary"><KeyRound className="h-4 w-4" />Change Password</Link>
        </div>
      )}

      {/* Quick stats */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card flex items-center gap-4 p-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-maroon-50 text-maroon-700"><Award className="h-5 w-5" /></span>
          <div><p className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">Published Results</p><p className="font-display text-2xl font-bold text-ink">{resultsLoading && !results ? '…' : published.length}</p></div>
        </div>
        <div className="card flex items-center gap-4 p-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gold-50 text-gold-700"><Newspaper className="h-5 w-5" /></span>
          <div><p className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">Active Notices</p><p className="font-display text-2xl font-bold text-ink">{noticesLoading && !notices ? '…' : (notices || []).length}</p></div>
        </div>
        <div className="card flex items-center gap-4 p-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700"><BookOpen className="h-5 w-5" /></span>
          <div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">Course</p><p className="truncate font-semibold text-ink">{course.code || '—'} <span className="font-normal text-ink-light">· {course.level || ''}</span></p></div>
        </div>
        <div className="card flex items-center gap-4 p-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><IdCard className="h-5 w-5" /></span>
          <div><p className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">Status</p><p className="font-semibold capitalize text-ink">{student.status}</p></div>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        {/* Latest results */}
        <div className="card overflow-hidden">
          <div className="card-header">
            <div><h2 className="card-title">My Latest Results</h2><p className="text-xs text-ink-light">Only results published by the University are shown here.</p></div>
            <Link to="/student/results" className="text-xs font-semibold text-maroon-700 hover:underline">View all</Link>
          </div>
          {resultsLoading && !results && <div className="flex justify-center py-12"><Spinner label="Loading results…" /></div>}
          {resultsError && !results && <ErrorState message="Could not load your results." onRetry={refetchResults} />}
          {!resultsLoading && !resultsError && latest.length === 0 && (
            <EmptyState icon={Award} title="No published results yet" description="Your results will appear here as soon as the University publishes them." />
          )}
          {latest.length > 0 && (
            <ul className="divide-y divide-line/70">
              {latest.map((r) => (
                <li key={r._id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-ink">{r.termLabel || `Term ${r.term}`} · {r.examSessionName}</p>
                    <p className="mt-0.5 text-xs text-ink-light">{r.courseName} · Issued {formatDate(r.issueDate)}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-sm font-bold text-ink">{r.totalObtained} / {r.totalMax}</p>
                    <p className="text-xs text-ink-light">{Number(r.percentage || 0).toFixed(2)}% · {r.grade}</p>
                  </div>
                  <span className={`badge ${STATUS_BADGE[r.status] || 'bg-slate-100 text-slate-600'}`}>{r.status}</span>
                  <Link to="/student/results" className="btn-icon" title="Open result"><ChevronRight className="h-4 w-4" /></Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Latest notices */}
        <div className="card overflow-hidden">
          <div className="card-header">
            <div><h2 className="card-title">Latest Notices</h2><p className="text-xs text-ink-light">Announcements from the University.</p></div>
            <Link to="/student/notices" className="text-xs font-semibold text-maroon-700 hover:underline">View all</Link>
          </div>
          {noticesLoading && !notices && <div className="flex justify-center py-12"><Spinner label="Loading notices…" /></div>}
          {noticesError && !notices && <ErrorState message="Could not load notices." onRetry={refetchNotices} />}
          {!noticesLoading && !noticesError && (notices || []).length === 0 && (
            <EmptyState icon={Bell} title="No notices right now" description="New announcements from the University will appear here." />
          )}
          {(notices || []).length > 0 && (
            <ul className="divide-y divide-line/70">
              {(notices || []).slice(0, 4).map((n) => (
                <li key={n._id} className="px-5 py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-semibold text-ink">{n.title}</p>
                    {n.isPinned && <span className="badge shrink-0 bg-gold-50 text-gold-800">Pinned</span>}
                  </div>
                  <p className="mt-0.5 text-xs text-ink-muted">{n.category} · {formatDate(n.publishDate)}</p>
                  {n.summary && <p className="mt-1 line-clamp-2 text-xs text-ink-light">{n.summary}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Academic snapshot */}
      <div className="grid gap-5 md:grid-cols-2">
        <div className="card p-5">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-ink-light"><GraduationCap className="h-4 w-4 text-gold-600" />My Course</p>
          <p className="mt-2 font-display text-xl font-bold text-ink">{course.name || '—'}</p>
          <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">Course Code</dt><dd className="font-mono font-semibold text-ink">{course.code || '—'}</dd></div>
            <div><dt className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">Level</dt><dd className="text-ink">{course.level || '—'}</dd></div>
            <div><dt className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">Duration</dt><dd className="text-ink">{course.durationMonths ? `${course.durationMonths} months` : '—'}</dd></div>
            <div><dt className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">Structure</dt><dd className="capitalize text-ink">{course.structure || '—'}</dd></div>
          </dl>
        </div>
        <div className="card p-5">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-ink-light"><CalendarDays className="h-4 w-4 text-gold-600" />My Study Centre</p>
          <p className="mt-2 font-display text-xl font-bold text-ink">{centre.name || '—'}</p>
          <p className="mt-1 text-sm text-ink-light">{formatAddress(centre.address, centre.city || '—')}</p>
          <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">Centre Code</dt><dd className="font-mono font-semibold text-ink">{centre.code || '—'}</dd></div>
            <div><dt className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">Admission Session</dt><dd className="text-ink">{student.session || '—'}</dd></div>
          </dl>
          <Link to="/student/downloads" className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-maroon-700 hover:underline"><FileText className="h-3.5 w-3.5" />Download forms, syllabus and notifications</Link>
        </div>
      </div>
    </div>
  );
}
