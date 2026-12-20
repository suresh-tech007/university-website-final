import { useCallback, useMemo, useState } from 'react';
import { Activity, RotateCcw } from 'lucide-react';
import { logsApi } from '../../services/endpoints.js';
import { useQuery, useDebounce } from '../../hooks/useQuery.js';
import { Input, Select, Pagination, SearchInput, EmptyState, ErrorState, Spinner, Button } from '../../components/ui/index.jsx';
import { formatDateTime } from '../../utils/format.js';

const ACTION_TONE = {
  login: 'bg-sky-50 text-sky-700', logout: 'bg-slate-100 text-slate-600', create: 'bg-emerald-50 text-emerald-700',
  update: 'bg-amber-50 text-amber-800', delete: 'bg-red-50 text-red-700', publish: 'bg-emerald-50 text-emerald-700',
  unpublish: 'bg-amber-50 text-amber-800', import: 'bg-violet-50 text-violet-700', export: 'bg-sky-50 text-sky-700',
};

const toneFor = (action = '') => {
  const key = Object.keys(ACTION_TONE).find((k) => action.toLowerCase().includes(k));
  return ACTION_TONE[key] || 'bg-cream-200 text-ink-light';
};

const emptyFilters = { module: '', action: '', from: '', to: '' };

export default function Logs() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search, 400);
  const [filters, setFilters] = useState(emptyFilters);

  const filterOptionsFetcher = useCallback(() => logsApi.filters(), []);
  const { data: filterOptions } = useQuery(filterOptionsFetcher, []);

  const params = useMemo(() => {
    const p = { page, limit: 20 };
    if (debounced) p.search = debounced;
    Object.entries(filters).forEach(([k, v]) => { if (v) p[k] = v; });
    return p;
  }, [page, debounced, filters]);

  const fetcher = useCallback(() => logsApi.list(params), [params]);
  const { data, meta, loading, error, refetch } = useQuery(fetcher, [params]);
  const logs = data?.logs || [];

  const setFilter = (k, v) => { setFilters((f) => ({ ...f, [k]: v })); setPage(1); };
  const hasFilters = Boolean(debounced) || Object.values(filters).some(Boolean);
  const clear = () => { setFilters(emptyFilters); setSearch(''); setPage(1); };

  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow">Administration</p>
        <h1 className="mt-1 font-display text-2xl font-bold text-ink sm:text-3xl">Activity Logs</h1>
        <p className="mt-1 text-sm text-ink-light">Audit trail of sign-ins, record changes, result publications, imports and content updates performed by staff.</p>
      </div>

      <div className="card overflow-hidden">
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search description, user, action…" className="xl:col-span-2" />
          <Select aria-label="Filter by module" value={filters.module} onChange={(e) => setFilter('module', e.target.value)} placeholder="All modules" options={(filterOptions?.modules || []).map((m) => ({ value: m, label: m }))} />
          <Select aria-label="Filter by action" value={filters.action} onChange={(e) => setFilter('action', e.target.value)} placeholder="All actions" options={(filterOptions?.actions || []).map((a) => ({ value: a, label: a }))} />
          <Input aria-label="From date" type="date" value={filters.from} onChange={(e) => setFilter('from', e.target.value)} />
          <Input aria-label="To date" type="date" value={filters.to} onChange={(e) => setFilter('to', e.target.value)} />
        </div>
        {hasFilters && (
          <div className="flex items-center gap-2 border-b border-line bg-cream-50 px-4 py-2 text-xs text-ink-light">
            Filters active
            <Button size="sm" variant="ghost" icon={RotateCcw} onClick={clear}>Clear filters</Button>
          </div>
        )}

        {loading && !data && <div className="flex justify-center py-16"><Spinner className="h-8 w-8" label="Loading activity logs…" /></div>}
        {error && !data && <ErrorState message="Could not load activity logs." onRetry={refetch} />}
        {!loading && !error && logs.length === 0 && (
          <EmptyState icon={Activity} title="No activity recorded" description={hasFilters ? 'No log entries match the current filters.' : 'Actions performed in the dashboard will be recorded here.'} />
        )}

        {logs.length > 0 && (
          <>
            <div className="table-wrap">
              <table className="table min-w-[920px]">
                <thead><tr><th>Date & Time</th><th>User</th><th>Action</th><th>Module</th><th>Description</th><th>IP Address</th></tr></thead>
                <tbody>
                  {logs.map((log) => (
                    <tr key={log._id}>
                      <td className="whitespace-nowrap text-xs text-ink-light">{formatDateTime(log.createdAt)}</td>
                      <td>
                        <p className="text-sm font-semibold text-ink">{log.userName || 'System'}</p>
                        {log.userRole && <p className="text-[11px] text-ink-muted">{log.userRole}</p>}
                      </td>
                      <td><span className={`badge font-mono text-[10px] ${toneFor(log.action)}`}>{log.action}</span></td>
                      <td><span className="badge bg-cream-200 text-ink-light">{log.module}</span></td>
                      <td className="max-w-[380px] text-[13px] text-ink-light">{log.description}</td>
                      <td className="whitespace-nowrap font-mono text-[11px] text-ink-muted">{log.ip || '—'}</td>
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
