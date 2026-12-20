import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  ArrowLeft, Clock, Eye, History, PencilLine, ShieldCheck, CheckCircle2, BadgeCheck, Search,
} from 'lucide-react';
import { resultsApi } from '../../services/endpoints.js';
import { useQuery, useDebounce } from '../../hooks/useQuery.js';
import {
  Pagination, SearchInput, EmptyState, ErrorState, Spinner, StatCard,
} from '../../components/ui/index.jsx';
import { STATUS_BADGE } from '../../utils/constants.js';
import { formatDate } from '../../utils/format.js';

const TABS = [
  { key: 'published', label: 'Published Results', description: 'Currently published marksheets. Open one to submit a correction.', icon: CheckCircle2, params: { isPublished: 'true' } },
  { key: 'in-correction', label: 'In Correction', description: 'Corrected versions awaiting re-verification and republication.', icon: Clock, params: { isPublished: 'false', corrected: 'true' } },
  { key: 'history', label: 'All Corrected (V2+)', description: 'Every result that has at least one saved correction, including archived versions.', icon: History, params: { corrected: 'true' } },
];

export default function ResultCorrections() {
  const perms = useSelector((state) => state.auth.user?.permissions || []);
  const canWrite = perms.includes('results:write');
  const canPublish = perms.includes('results:publish');
  const [tab, setTab] = useState('published');
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search, 400);
  const [page, setPage] = useState(1);

  const activeTab = TABS.find((t) => t.key === tab) || TABS[0];
  const baseParams = useMemo(() => ({ ...activeTab.params, ...(debounced ? { search: debounced } : {}) }), [activeTab, debounced]);
  const params = useMemo(() => ({ ...baseParams, page, limit: 15 }), [baseParams, page]);
  const fetcher = useCallback(() => resultsApi.list(params), [params]);
  const { data, meta, loading, error, refetch } = useQuery(fetcher, [params]);
  const results = data?.results || [];

  const summaryFetcher = useCallback(() => resultsApi.summary(activeTab.params), [activeTab]);
  const { data: summary } = useQuery(summaryFetcher, [activeTab]);

  const switchTab = (key) => { setTab(key); setPage(1); setSearch(''); };

  return (
    <div className="space-y-5">
      <div>
        <Link to="/admin/results" className="inline-flex items-center gap-1.5 text-sm font-semibold text-maroon-700 hover:text-maroon-900"><ArrowLeft className="h-4 w-4" />Back to results</Link>
        <h1 className="mt-2 flex items-center gap-2 font-display text-2xl font-bold text-ink sm:text-3xl"><PencilLine className="h-7 w-7 text-blue-700" />Result Corrections</h1>
        <p className="mt-1 max-w-3xl text-sm text-ink-light">Published results are never silently overwritten. A correction archives the current marksheet version, requires a mandatory reason, creates a new version, invalidates the previous verification reference and returns the sheet to draft for re-verification and republication. Every change is recorded with the modifier, timestamp and before / after marks.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Currently published" value={summary?.published ?? 0} icon={CheckCircle2} tone="green" hint="Visible to students and the public" loading={!summary} />
        <StatCard label="Corrected (V2+)" value={summary?.corrections ?? 0} icon={History} tone="blue" hint="Results with at least one correction" loading={!summary} />
        <StatCard label="In current view" value={summary?.total ?? 0} icon={ShieldCheck} tone="maroon" hint={`${summary?.verified ?? 0} verified · ${summary?.unverified ?? 0} unverified`} loading={!summary} />
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap gap-1 border-b border-line bg-cream-50 px-3 pt-3">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key} type="button" onClick={() => switchTab(t.key)}
                className={`inline-flex items-center gap-1.5 rounded-t-lg border-b-2 px-3.5 py-2.5 text-sm font-semibold transition ${active ? 'border-maroon-700 bg-white text-maroon-800' : 'border-transparent text-ink-light hover:text-ink'}`}
              >
                <Icon className="h-4 w-4" />{t.label}
              </button>
            );
          })}
        </div>

        <div className="space-y-3 border-b border-line p-4">
          <p className="text-xs text-ink-light">{activeTab.description}</p>
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search by student name, enrollment number or father's name…" />
        </div>

        {loading && !data && <div className="flex justify-center py-16"><Spinner className="h-8 w-8" label="Loading results…" /></div>}
        {error && !data && <ErrorState message="Could not load results." onRetry={refetch} />}
        {!loading && !error && results.length === 0 && (
          <EmptyState
            icon={tab === 'published' ? Search : History}
            title={tab === 'published' ? 'No published results found' : tab === 'in-correction' ? 'No corrected results are awaiting republication' : 'No results have been corrected yet'}
            description={tab === 'published' ? 'Publish verified results first; they will then be listed here for future corrections.' : 'When a published result is corrected, it appears here with its version history.'}
          />
        )}

        {results.length > 0 && (
          <>
            <div className="table-wrap">
              <table className="table min-w-[1040px]">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Course</th>
                    <th>Session / Term</th>
                    <th>Marks</th>
                    <th>%</th>
                    <th>Status</th>
                    <th>Version</th>
                    <th>Verification</th>
                    <th>State</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((r) => (
                    <tr key={r._id}>
                      <td>
                        <Link to={`/admin/results/${r._id}`} className="block max-w-[200px] truncate font-semibold text-ink hover:text-maroon-700">{r.studentName}</Link>
                        <p className="font-mono text-[11px] text-ink-muted">{r.enrollmentNo}</p>
                      </td>
                      <td className="max-w-[170px] truncate text-ink-light">{r.courseName}</td>
                      <td>
                        <p className="max-w-[180px] truncate text-xs text-ink-light">{r.examSessionName}</p>
                        <p className="mt-0.5 text-xs font-semibold text-maroon-700">{r.termLabel || `Term ${r.term}`}</p>
                      </td>
                      <td className="whitespace-nowrap text-ink-light"><span className="font-semibold text-ink">{r.totalObtained}</span> / {r.totalMax}</td>
                      <td className="whitespace-nowrap font-semibold text-ink">{Number(r.percentage || 0).toFixed(2)}%</td>
                      <td><span className={`badge ${STATUS_BADGE[r.status] || 'bg-slate-100 text-slate-600'}`}>{r.status}</span></td>
                      <td>
                        <span className={`badge ${r.marksheetVersion > 1 ? 'bg-blue-50 text-blue-800' : 'bg-cream-200 text-ink-light'}`}>V{r.marksheetVersion || 1}</span>
                        {(r.previousVersions?.length || 0) > 0 && <p className="mt-1 text-[10px] text-ink-muted">{r.previousVersions.length} archived</p>}
                      </td>
                      <td>
                        <p className="font-mono text-[11px] text-ink-light">{r.verificationId || '—'}</p>
                        <p className="mt-0.5 break-all font-mono text-[10px] text-ink-muted">{r.marksheetNumber || '—'}</p>
                      </td>
                      <td>
                        {r.isPublished
                          ? <span className="badge bg-emerald-50 text-emerald-700"><CheckCircle2 className="h-3 w-3" />Published</span>
                          : <span className="badge bg-amber-50 text-amber-800"><Clock className="h-3 w-3" />Draft</span>}
                        <p className="mt-1">
                          {r.verified
                            ? <span className="text-[10px] font-semibold text-emerald-700">Verified</span>
                            : <span className="text-[10px] font-semibold text-amber-700">Not verified</span>}
                        </p>
                        {r.isPublished && r.publishedAt && <p className="text-[10px] text-ink-muted">{formatDate(r.publishedAt)}</p>}
                      </td>
                      <td>
                        <div className="flex items-center justify-end gap-1">
                          <Link to={`/admin/results/${r._id}`} className="btn-icon" title="View result & revision history"><Eye className="h-4 w-4" /></Link>
                          {canWrite && r.isPublished && (
                            <Link to={`/admin/results/${r._id}/correct`} className="btn-icon hover:bg-blue-50 hover:text-blue-700" title="Correct published marks"><PencilLine className="h-4 w-4" /></Link>
                          )}
                          {canPublish && !r.isPublished && r.marksheetVersion > 1 && (
                            <Link to={`/admin/results/${r._id}`} className="btn-icon hover:bg-emerald-50 hover:text-emerald-700" title={r.verified ? 'Republish corrected result' : 'Verify and republish'}><BadgeCheck className="h-4 w-4" /></Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination meta={meta} onPageChange={setPage} />
          </>
        )}
        {loading && data && <div className="flex justify-center py-3"><Spinner label="Updating…" /></div>}
      </div>
    </div>
  );
}
