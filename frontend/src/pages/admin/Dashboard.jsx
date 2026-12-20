import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import {
  Activity, Award, BookOpen, Building2, CalendarDays, CheckCircle2, ClipboardList, FilePlus2, FileText,
  GraduationCap, Newspaper, Upload, UserPlus, Users, Clock, ArrowRight, TrendingUp,
} from 'lucide-react';
import { dashboardApi } from '../../services/endpoints.js';
import { useQuery } from '../../hooks/useQuery.js';
import { StatCard, ErrorState, EmptyState, Avatar, Spinner } from '../../components/ui/index.jsx';
import { formatDate, formatDateTime, titleCase } from '../../utils/format.js';
import { STATUS_BADGE } from '../../utils/constants.js';

const PIE_COLORS = { PASS: '#059669', FAIL: '#DC2626', BACKLOG: '#D97706', ABSENT: '#64748B', WITHHELD: '#7C3AED' };

const QUICK_ACTIONS = [
  { label: 'Add New Student', to: '/admin/students?new=1', icon: UserPlus, perms: ['students:write'], tone: 'bg-maroon-700' },
  { label: 'Enter Result', to: '/admin/results-entry', icon: FilePlus2, perms: ['results:write'], tone: 'bg-gold-600' },
  { label: 'Import Students', to: '/admin/students?import=1', icon: Upload, perms: ['students:import'], tone: 'bg-sky-700' },
  { label: 'Bulk Import Results', to: '/admin/results?import=1', icon: Upload, perms: ['results:import'], tone: 'bg-emerald-700' },
  { label: 'Publish Notice', to: '/admin/notices?new=1', icon: Newspaper, perms: ['notices:write'], tone: 'bg-violet-700' },
  { label: 'Create Exam Session', to: '/admin/exam-sessions?new=1', icon: CalendarDays, perms: ['exams:write'], tone: 'bg-rose-700' },
];

function ChartCard({ title, subtitle, children, action }) {
  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
        <div>
          <h3 className="font-display text-lg font-bold text-ink">{title}</h3>
          {subtitle && <p className="text-xs text-ink-light">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </div>
  );
}

export default function Dashboard() {
  const user = useSelector((state) => state.auth.user);
  const permissions = user?.permissions || [];
  const fetcher = useCallback(() => dashboardApi.get(), []);
  const { data, loading, error, refetch } = useQuery(fetcher, []);

  if (loading && !data) {
    return (
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => <StatCard key={i} label="Loading" loading />)}
        </div>
        <div className="card flex h-64 items-center justify-center"><Spinner label="Loading dashboard…" /></div>
      </div>
    );
  }
  if (error && !data) return <div className="card"><ErrorState message="Could not load dashboard data." onRetry={refetch} /></div>;

  const stats = data?.stats || {};
  const charts = data?.charts || {};
  const actions = QUICK_ACTIONS.filter((a) => a.perms.every((p) => permissions.includes(p)));

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">University overview</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-ink sm:text-3xl">Welcome back, {user?.name?.split(' ')[0]}.</h1>
          <p className="mt-1 text-sm text-ink-light">Here is a live snapshot of students, examinations and results across the University.</p>
        </div>
        <button type="button" onClick={refetch} className="btn-outline btn-sm">Refresh data</button>
      </div>

      {/* Stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Students" value={stats.totalStudents ?? 0} icon={GraduationCap} tone="maroon" hint={`${stats.activeStudents ?? 0} active students`} />
        <StatCard label="Active Students" value={stats.activeStudents ?? 0} icon={Users} tone="green" hint={stats.totalStudents ? `${Math.round((stats.activeStudents / stats.totalStudents) * 100)}% of all students` : 'No students yet'} />
        <StatCard label="Courses & Programs" value={stats.totalCourses ?? 0} icon={BookOpen} tone="gold" hint={`${stats.activeCourses ?? 0} active programmes`} />
        <StatCard label="Study Centres" value={stats.totalCentres ?? 0} icon={Building2} tone="blue" hint={`${stats.activeCentres ?? 0} active centres`} />
        <StatCard label="Active Exam Sessions" value={stats.totalExaminations ?? 0} icon={CalendarDays} tone="violet" hint="Sessions currently open" />
        <StatCard label="Published Results" value={stats.publishedResults ?? 0} icon={CheckCircle2} tone="green" hint="Visible on the public result portal" />
        <StatCard label="Pending Results" value={stats.pendingResults ?? 0} icon={Clock} tone="gold" hint="Drafts awaiting publication" />
        <StatCard label="Live Notices" value={stats.notices ?? 0} icon={Newspaper} tone="slate" hint="Published and not expired" />
      </div>

      {/* Quick actions */}
      {actions.length > 0 && (
        <div className="card p-5">
          <h3 className="font-display text-lg font-bold text-ink">Quick Actions</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            {actions.map((a) => (
              <Link key={a.label} to={a.to} className="group flex flex-col items-start gap-2.5 rounded-lg border border-line bg-cream-50 p-3.5 transition hover:-translate-y-0.5 hover:border-maroon-200 hover:bg-white hover:shadow-card">
                <span className={`flex h-9 w-9 items-center justify-center rounded-lg text-white ${a.tone}`}><a.icon className="h-4.5 w-4.5 h-[18px] w-[18px]" /></span>
                <span className="text-sm font-semibold leading-snug text-ink group-hover:text-maroon-800">{a.label}</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Charts row */}
      <div className="grid gap-5 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <ChartCard title="Admissions Trend" subtitle="Students admitted over the last six months">
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={charts.admissionsTrend || []} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="admissionsFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6E1423" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#6E1423" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E4DCC9" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#8A7E76' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#8A7E76' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #E4DCC9', fontSize: 12 }} />
                  <Area type="monotone" dataKey="admissions" name="Admissions" stroke="#6E1423" strokeWidth={2.5} fill="url(#admissionsFill)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </ChartCard>
        </div>
        <ChartCard title="Results by Status" subtitle="All result sheets by declaration status">
          <div className="h-64 w-full">
            {(charts.resultsByStatus || []).length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-ink-muted">No results recorded yet</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={charts.resultsByStatus} dataKey="count" nameKey="status" cx="50%" cy="45%" innerRadius={48} outerRadius={82} paddingAngle={2}>
                    {(charts.resultsByStatus || []).map((entry) => <Cell key={entry.status} fill={PIE_COLORS[entry.status] || '#94A3B8'} />)}
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #E4DCC9', fontSize: 12 }} />
                  <Legend verticalAlign="bottom" iconType="circle" wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </ChartCard>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <ChartCard title="Students by Course" subtitle="Top programmes by enrollment">
            <div className="h-64 w-full">
              {(charts.studentsByCourse || []).length === 0 ? (
                <div className="flex h-full items-center justify-center text-sm text-ink-muted">No students enrolled yet</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={charts.studentsByCourse} layout="vertical" margin={{ top: 4, right: 24, left: 8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E4DCC9" horizontal={false} />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#8A7E76' }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="name" width={170} tick={{ fontSize: 11, fill: '#5B5049' }} axisLine={false} tickLine={false} tickFormatter={(v) => (String(v).length > 26 ? `${String(v).slice(0, 26)}…` : v)} />
                    <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #E4DCC9', fontSize: 12 }} />
                    <Bar dataKey="count" name="Students" fill="#C99A3C" radius={[0, 6, 6, 0]} barSize={18} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </ChartCard>
        </div>

        <ChartCard title="Recent Activity" subtitle="Latest actions by staff" action={<Link to="/admin/logs" className="text-xs font-semibold text-maroon-700 hover:text-maroon-900">View all</Link>}>
          <ul className="scrollbar-thin max-h-64 space-y-3 overflow-y-auto pr-1">
            {(data?.recentActivities || []).length === 0 && <li className="py-8 text-center text-sm text-ink-muted">No activity recorded yet.</li>}
            {(data?.recentActivities || []).map((log) => (
              <li key={log._id} className="flex gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cream-200 text-maroon-700"><Activity className="h-3.5 w-3.5" /></span>
                <div className="min-w-0">
                  <p className="text-[13px] leading-snug text-ink">{log.description}</p>
                  <p className="mt-0.5 text-[11px] text-ink-muted">{log.userName || 'System'} · {formatDateTime(log.createdAt)}</p>
                </div>
              </li>
            ))}
          </ul>
        </ChartCard>
      </div>

      {/* Latest admissions + latest published results */}
      <div className="grid gap-5 xl:grid-cols-2">
        <div className="card overflow-hidden">
          <div className="card-header">
            <div>
              <h3 className="card-title">Latest Admissions</h3>
              <p className="text-xs text-ink-light">Most recently enrolled students</p>
            </div>
            <Link to="/admin/students" className="text-xs font-semibold text-maroon-700 hover:text-maroon-900">All students</Link>
          </div>
          {(data?.latestAdmissions || []).length === 0 ? (
            <EmptyState icon={GraduationCap} title="No students yet" description="New admissions will appear here." />
          ) : (
            <ul className="divide-y divide-line/70">
              {data.latestAdmissions.map((s) => (
                <li key={s._id} className="flex items-center gap-3 px-5 py-3">
                  <Avatar name={s.fullName} src={s.photo?.url} size="sm" />
                  <div className="min-w-0 flex-1">
                    <Link to={`/admin/students/${s._id}`} className="block truncate text-sm font-semibold text-ink hover:text-maroon-700">{s.fullName}</Link>
                    <p className="truncate text-xs text-ink-muted"><span className="font-mono">{s.enrollmentNo}</span> · {s.course?.name || '—'} · {s.centre?.name || '—'}</p>
                  </div>
                  <div className="hidden text-right sm:block">
                    <p className="text-xs font-medium text-ink-light">{s.session}</p>
                    <p className="text-[11px] text-ink-muted">{formatDate(s.admissionDate)}</p>
                  </div>
                  <span className={`badge ${STATUS_BADGE[s.status] || 'bg-slate-100 text-slate-600'}`}>{s.status}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card overflow-hidden">
          <div className="card-header">
            <div>
              <h3 className="card-title">Latest Published Results</h3>
              <p className="text-xs text-ink-light">Recently declared result sheets</p>
            </div>
            <Link to="/admin/results" className="text-xs font-semibold text-maroon-700 hover:text-maroon-900">All results</Link>
          </div>
          {(data?.latestResults || []).length === 0 ? (
            <EmptyState icon={Award} title="No published results" description="Publish results to see them here." />
          ) : (
            <ul className="divide-y divide-line/70">
              {data.latestResults.map((r) => (
                <li key={r._id} className="flex items-center gap-3 px-5 py-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold-50 text-gold-700"><Award className="h-4 w-4" /></span>
                  <div className="min-w-0 flex-1">
                    <Link to={`/admin/results/${r._id}`} className="block truncate text-sm font-semibold text-ink hover:text-maroon-700">{r.studentName}</Link>
                    <p className="truncate text-xs text-ink-muted"><span className="font-mono">{r.enrollmentNo}</span> · {r.examSessionName} · {r.termLabel}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold text-ink">{Number(r.percentage || 0).toFixed(1)}%</p>
                    <p className="text-[11px] text-ink-muted">{r.grade} · {formatDate(r.publishedAt)}</p>
                  </div>
                  <span className={`badge ${STATUS_BADGE[r.status] || 'bg-slate-100 text-slate-600'}`}>{r.status}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-line bg-white px-5 py-4 text-xs text-ink-light">
        <span className="inline-flex items-center gap-1.5 font-semibold text-ink"><TrendingUp className="h-4 w-4 text-gold-600" />Tip:</span>
        <Link to="/admin/reports" className="hover:text-maroon-700">Generate examination reports <ArrowRight className="inline h-3 w-3" /></Link>
        <Link to="/admin/results?import=1" className="hover:text-maroon-700">Bulk-import results from Excel <ArrowRight className="inline h-3 w-3" /></Link>
        <Link to="/admin/results-entry" className="hover:text-maroon-700">Enter marks manually <ArrowRight className="inline h-3 w-3" /></Link>
        <Link to="/admin/content/pages" className="hover:text-maroon-700">Update website content <ArrowRight className="inline h-3 w-3" /></Link>
      </div>
    </div>
  );
}
