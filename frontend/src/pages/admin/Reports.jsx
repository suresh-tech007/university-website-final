import { useCallback, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend,
} from 'recharts';
import {
  Award, Building2, Download, FileSpreadsheet, FileText, GraduationCap, Percent, TrendingUp, Users, CheckCircle2, AlertTriangle,
} from 'lucide-react';
import { reportsApi, examsApi, coursesApi, centresApi } from '../../services/endpoints.js';
import { useQuery } from '../../hooks/useQuery.js';
import { Button, Select, Input, StatCard, Tabs, Spinner, ErrorState, EmptyState } from '../../components/ui/index.jsx';
import { formatDate, getErrorMessage, triggerBlobDownload } from '../../utils/format.js';
import { STATUS_BADGE } from '../../utils/constants.js';

const GRADE_COLORS = ['#6E1423', '#8F1D2F', '#B23A48', '#C99A3C', '#D9B25F', '#1E3A5F', '#3B6C9A', '#64748B', '#94A3B8', '#CBD5E1'];

/* ------------------------------ Results report ----------------------------- */

function ResultsReportTab({ sessions, courses, centres }) {
  const [filters, setFilters] = useState({ examSession: '', course: '', term: '', centre: '' });
  const [exporting, setExporting] = useState('');

  const params = useMemo(() => {
    const p = {};
    Object.entries(filters).forEach(([k, v]) => { if (v) p[k] = v; });
    return p;
  }, [filters]);

  const fetcher = useCallback(() => reportsApi.results(params), [params]);
  const { data, loading, error, refetch } = useQuery(fetcher, [params]);
  const summary = data?.summary || {};
  const gradeDistribution = data?.gradeDistribution || [];
  const subjectStats = data?.subjectStats || [];
  const toppers = data?.toppers || [];
  const selectedCourse = courses.find((c) => c._id === filters.course);

  const download = async (kind) => {
    setExporting(kind);
    try {
      const res = kind === 'pdf' ? await reportsApi.resultsPdf(params) : await reportsApi.resultsExport(params);
      const ext = kind === 'pdf' ? 'pdf' : 'xlsx';
      triggerBlobDownload(res.data, `examination-report-${new Date().toISOString().slice(0, 10)}.${ext}`);
      toast.success(kind === 'pdf' ? 'PDF report downloaded' : 'Excel report downloaded');
    } catch (err) { toast.error(getErrorMessage(err, 'Could not generate the report')); }
    finally { setExporting(''); }
  };

  return (
    <div className="space-y-5">
      <div className="card p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Select label="Examination Session" value={filters.examSession} onChange={(e) => setFilters((f) => ({ ...f, examSession: e.target.value }))} placeholder="All sessions" options={sessions.map((s) => ({ value: s._id, label: `${s.name} (${s.code})` }))} />
          <Select label="Course" value={filters.course} onChange={(e) => setFilters((f) => ({ ...f, course: e.target.value, term: '' }))} placeholder="All courses" options={courses.map((c) => ({ value: c._id, label: `${c.name} (${c.code})` }))} />
          <Select label="Term" value={filters.term} onChange={(e) => setFilters((f) => ({ ...f, term: e.target.value }))} placeholder="All terms" options={Array.from({ length: selectedCourse?.totalTerms || 12 }, (_, i) => ({ value: i + 1, label: `Term ${i + 1}` }))} />
          <Select label="Study Centre" value={filters.centre} onChange={(e) => setFilters((f) => ({ ...f, centre: e.target.value }))} placeholder="All centres" options={centres.map((c) => ({ value: c._id, label: c.name }))} />
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-ink-muted">{data?.session ? `Report for ${data.session.name} (${data.session.academicYear})` : 'Consolidated report across all selected sessions'}</p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" icon={FileSpreadsheet} loading={exporting === 'excel'} onClick={() => download('excel')}>Export Excel</Button>
            <Button variant="outline" size="sm" icon={FileText} loading={exporting === 'pdf'} onClick={() => download('pdf')}>Export PDF</Button>
          </div>
        </div>
      </div>

      {loading && !data && <div className="card flex justify-center py-16"><Spinner className="h-8 w-8" label="Building report…" /></div>}
      {error && !data && <div className="card"><ErrorState message="Could not load the examination report." onRetry={refetch} /></div>}

      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Total Result Sheets" value={summary.total ?? 0} icon={Award} tone="maroon" hint={`${summary.published ?? 0} published`} />
            <StatCard label="Pass" value={summary.pass ?? 0} icon={CheckCircle2} tone="green" hint={`${summary.passPercentage ?? 0}% pass percentage`} />
            <StatCard label="Fail / Backlog" value={(summary.fail ?? 0) + (summary.backlog ?? 0)} icon={AlertTriangle} tone="gold" hint={`${summary.fail ?? 0} fail · ${summary.backlog ?? 0} backlog`} />
            <StatCard label="Average Percentage" value={`${summary.avgPercentage ?? 0}%`} icon={Percent} tone="blue" hint={`${summary.absent ?? 0} absent · ${summary.withheld ?? 0} withheld`} />
          </div>

          <div className="grid gap-5 xl:grid-cols-3">
            <div className="card overflow-hidden xl:col-span-2">
              <div className="card-header"><h2 className="card-title">Grade Distribution</h2></div>
              <div className="p-4 sm:p-5">
                {gradeDistribution.length === 0 ? (
                  <p className="py-12 text-center text-sm text-ink-muted">No results available for the selected filters.</p>
                ) : (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={gradeDistribution} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E4DCC9" vertical={false} />
                        <XAxis dataKey="grade" tick={{ fontSize: 12, fill: '#5B5049', fontWeight: 600 }} axisLine={false} tickLine={false} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#8A7E76' }} axisLine={false} tickLine={false} />
                        <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #E4DCC9', fontSize: 12 }} />
                        <Bar dataKey="count" name="Students" radius={[6, 6, 0, 0]} barSize={38}>
                          {gradeDistribution.map((g, i) => <Cell key={g.grade} fill={GRADE_COLORS[i % GRADE_COLORS.length]} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>

            <div className="card overflow-hidden">
              <div className="card-header"><h2 className="card-title">Status Split</h2></div>
              <div className="p-4 sm:p-5">
                {(summary.total ?? 0) === 0 ? (
                  <p className="py-12 text-center text-sm text-ink-muted">No result sheets yet.</p>
                ) : (
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={[
                            { name: 'PASS', value: summary.pass || 0, fill: '#059669' },
                            { name: 'FAIL', value: summary.fail || 0, fill: '#DC2626' },
                            { name: 'BACKLOG', value: summary.backlog || 0, fill: '#D97706' },
                            { name: 'ABSENT', value: summary.absent || 0, fill: '#64748B' },
                            { name: 'WITHHELD', value: summary.withheld || 0, fill: '#7C3AED' },
                          ].filter((d) => d.value > 0)}
                          dataKey="value" nameKey="name" cx="50%" cy="45%" innerRadius={48} outerRadius={82} paddingAngle={2}
                        >
                          {(d) => null}
                        </Pie>
                        <Tooltip contentStyle={{ borderRadius: 10, border: '1px solid #E4DCC9', fontSize: 12 }} />
                        <Legend verticalAlign="bottom" iconType="circle" wrapperStyle={{ fontSize: 11 }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="grid gap-5 xl:grid-cols-2">
            <div className="card overflow-hidden">
              <div className="card-header">
                <div><h2 className="card-title">Subject-wise Performance</h2><p className="text-xs text-ink-light">Appeared, passed and average marks per subject</p></div>
              </div>
              {subjectStats.length === 0 ? (
                <EmptyState icon={FileSpreadsheet} title="No subject data" description="Subject statistics appear once results are recorded for the selected filters." />
              ) : (
                <div className="table-wrap">
                  <table className="table min-w-[560px]">
                    <thead><tr><th>Subject</th><th className="text-center">Appeared</th><th className="text-center">Passed</th><th className="text-center">Pass %</th><th className="text-center">Avg Marks</th></tr></thead>
                    <tbody>
                      {subjectStats.map((s) => (
                        <tr key={s.code}>
                          <td><p className="font-semibold text-ink">{s.name}</p><p className="font-mono text-[11px] text-ink-muted">{s.code}</p></td>
                          <td className="text-center text-ink-light">{s.appeared}</td>
                          <td className="text-center text-ink-light">{s.passed}</td>
                          <td className="text-center"><span className={`font-semibold ${s.passPercentage >= 75 ? 'text-emerald-700' : s.passPercentage >= 50 ? 'text-amber-700' : 'text-red-700'}`}>{s.passPercentage}%</span></td>
                          <td className="text-center text-ink-light">{s.avgMarks}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="card overflow-hidden">
              <div className="card-header">
                <div><h2 className="card-title">Merit List / Toppers</h2><p className="text-xs text-ink-light">Top result sheets by percentage</p></div>
              </div>
              {toppers.length === 0 ? (
                <EmptyState icon={TrendingUp} title="No toppers yet" description="The merit list is generated from recorded results." />
              ) : (
                <div className="table-wrap">
                  <table className="table min-w-[520px]">
                    <thead><tr><th className="w-10">Rank</th><th>Student</th><th>Course / Term</th><th className="text-center">%</th><th className="text-center">Grade</th></tr></thead>
                    <tbody>
                      {toppers.map((t, i) => (
                        <tr key={`${t.enrollmentNo}-${t.term || i}`}>
                          <td><span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${i === 0 ? 'bg-gold-400 text-maroon-950' : i < 3 ? 'bg-cream-200 text-ink' : 'text-ink-muted'}`}>{i + 1}</span></td>
                          <td><p className="font-semibold text-ink">{t.studentName}</p><p className="font-mono text-[11px] text-ink-muted">{t.enrollmentNo}</p></td>
                          <td className="text-xs text-ink-light"><span className="block max-w-[160px] truncate">{t.courseName}</span><span className="text-ink-muted">{t.termLabel || t.term}</span></td>
                          <td className="text-center font-semibold text-ink">{Number(t.percentage || 0).toFixed(2)}%</td>
                          <td className="text-center font-semibold text-gold-700">{t.grade}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/* ------------------------------ Centre report ------------------------------ */

function CentreReportTab() {
  const [exporting, setExporting] = useState(false);
  const fetcher = useCallback(() => reportsApi.centres(), []);
  const { data: rows, loading, error, refetch } = useQuery(fetcher, []);
  const list = rows || [];
  const totals = list.reduce((acc, r) => ({ total: acc.total + (r.totalStudents || 0), active: acc.active + (r.active || 0), graduated: acc.graduated + (r.graduated || 0), inactive: acc.inactive + (r.inactive || 0) }), { total: 0, active: 0, graduated: 0, inactive: 0 });

  const handleExport = async () => {
    setExporting(true);
    try { const res = await reportsApi.centresExport(); triggerBlobDownload(res.data, `centre-wise-report-${new Date().toISOString().slice(0, 10)}.xlsx`); toast.success('Centre-wise report exported'); }
    catch (err) { toast.error(getErrorMessage(err, 'Export failed')); }
    finally { setExporting(false); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-ink-light">Student strength and status by affiliated study centre.</p>
        <Button variant="outline" size="sm" icon={Download} loading={exporting} onClick={handleExport}>Export Excel</Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Students" value={totals.total} icon={Users} tone="maroon" />
        <StatCard label="Active" value={totals.active} icon={CheckCircle2} tone="green" />
        <StatCard label="Graduated" value={totals.graduated} icon={GraduationCap} tone="blue" />
        <StatCard label="Inactive / Cancelled" value={totals.inactive} icon={AlertTriangle} tone="gold" />
      </div>
      <div className="card overflow-hidden">
        {loading && !rows && <div className="flex justify-center py-16"><Spinner className="h-8 w-8" label="Loading centre report…" /></div>}
        {error && !rows && <ErrorState message="Could not load the centre-wise report." onRetry={refetch} />}
        {!loading && !error && list.length === 0 && <EmptyState icon={Building2} title="No centre data" description="Enrol students at study centres to see the report." />}
        {list.length > 0 && (
          <div className="table-wrap">
            <table className="table min-w-[720px]">
              <thead><tr><th>Study Centre</th><th>City</th><th className="text-center">Total Students</th><th className="text-center">Active</th><th className="text-center">Inactive</th><th className="text-center">Graduated</th></tr></thead>
              <tbody>
                {list.map((r) => (
                  <tr key={r.centreId || r.code}>
                    <td><p className="font-semibold text-ink">{r.name || '—'}</p><p className="font-mono text-[11px] text-ink-muted">{r.code}</p></td>
                    <td className="text-ink-light">{r.city || '—'}</td>
                    <td className="text-center font-semibold text-ink">{r.totalStudents}</td>
                    <td className="text-center text-emerald-700">{r.active}</td>
                    <td className="text-center text-ink-light">{r.inactive}</td>
                    <td className="text-center text-sky-700">{r.graduated}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-cream-50 font-semibold">
                  <td colSpan={2} className="px-4 py-3 text-right text-xs font-bold uppercase tracking-wider text-ink-light">All centres</td>
                  <td className="px-4 py-3 text-center text-ink">{totals.total}</td>
                  <td className="px-4 py-3 text-center text-emerald-700">{totals.active}</td>
                  <td className="px-4 py-3 text-center text-ink-light">{totals.inactive}</td>
                  <td className="px-4 py-3 text-center text-sky-700">{totals.graduated}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

/* ----------------------------- Admissions report ---------------------------- */

function BreakdownList({ title, rows, labelKey = 'name', subKey = 'code' }) {
  const max = Math.max(1, ...rows.map((r) => r.count || 0));
  return (
    <div className="card overflow-hidden">
      <div className="card-header"><h2 className="card-title">{title}</h2></div>
      {rows.length === 0 ? <p className="px-5 py-8 text-center text-sm text-ink-light">No admissions in this period.</p> : (
        <ul className="space-y-3 p-5">
          {rows.map((r, i) => (
            <li key={`${r[labelKey] || r.session || i}`}>
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="min-w-0 truncate font-medium text-ink">{r[labelKey] || r.session || '—'} {r[subKey] ? <span className="font-mono text-[11px] text-ink-muted">({r[subKey]})</span> : null}</span>
                <span className="shrink-0 font-semibold text-maroon-800">{r.count}</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-cream-200"><div className="h-full rounded-full bg-gradient-to-r from-maroon-700 to-gold-500" style={{ width: `${Math.round((r.count / max) * 100)}%` }} /></div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AdmissionsReportTab() {
  const [range, setRange] = useState({ from: '', to: '' });
  const params = useMemo(() => ({ ...(range.from ? { from: range.from } : {}), ...(range.to ? { to: range.to } : {}) }), [range]);
  const fetcher = useCallback(() => reportsApi.admissions(params), [params]);
  const { data, loading, error, refetch } = useQuery(fetcher, [params]);

  return (
    <div className="space-y-5">
      <div className="card p-4">
        <div className="grid gap-3 sm:grid-cols-3 sm:items-end">
          <Input label="Admission Date From" type="date" value={range.from} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} />
          <Input label="Admission Date To" type="date" value={range.to} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} />
          <div className="pb-0.5"><Button variant="outline" onClick={() => setRange({ from: '', to: '' })}>Reset Dates</Button></div>
        </div>
      </div>
      {loading && !data && <div className="card flex justify-center py-16"><Spinner className="h-8 w-8" label="Loading admissions report…" /></div>}
      {error && !data && <div className="card"><ErrorState message="Could not load the admissions report." onRetry={refetch} /></div>}
      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Total Admissions" value={data.total ?? 0} icon={GraduationCap} tone="maroon" hint={range.from || range.to ? `${range.from ? formatDate(range.from) : 'Beginning'} to ${range.to ? formatDate(range.to) : 'today'}` : 'All time'} />
            <StatCard label="Admission Sessions" value={data.bySession?.length ?? 0} icon={Users} tone="gold" />
            <StatCard label="Courses with Enrolment" value={data.byCourse?.length ?? 0} icon={Award} tone="blue" />
          </div>
          <div className="grid gap-5 xl:grid-cols-3">
            <BreakdownList title="By Admission Session" rows={data.bySession || []} labelKey="session" />
            <BreakdownList title="By Course" rows={data.byCourse || []} />
            <BreakdownList title="By Study Centre" rows={data.byCentre || []} />
          </div>
        </>
      )}
    </div>
  );
}

/* ---------------------------------- Page ---------------------------------- */

export default function Reports() {
  const [tab, setTab] = useState('results');

  const sessionsFetcher = useCallback(() => examsApi.sessions({ limit: 100 }), []);
  const { data: sessionsData } = useQuery(sessionsFetcher, []);
  const sessions = sessionsData?.sessions || [];
  const coursesFetcher = useCallback(() => coursesApi.list({ limit: 100 }), []);
  const { data: coursesData } = useQuery(coursesFetcher, []);
  const courses = coursesData?.courses || [];
  const centresFetcher = useCallback(() => centresApi.list({ limit: 100 }), []);
  const { data: centresData } = useQuery(centresFetcher, []);
  const centres = centresData?.centres || [];

  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow">Examination</p>
        <h1 className="mt-1 font-display text-2xl font-bold text-ink sm:text-3xl">Reports & Analytics</h1>
        <p className="mt-1 text-sm text-ink-light">Examination performance, centre-wise student strength and admission trends — ready to export for meetings and inspections.</p>
      </div>

      <Tabs
        active={tab}
        onChange={setTab}
        tabs={[
          { value: 'results', label: 'Examination Results' },
          { value: 'centres', label: 'Centre-wise Students' },
          { value: 'admissions', label: 'Admissions' },
        ]}
      />

      {tab === 'results' && <ResultsReportTab sessions={sessions} courses={courses} centres={centres} />}
      {tab === 'centres' && <CentreReportTab />}
      {tab === 'admissions' && <AdmissionsReportTab />}
    </div>
  );
}
