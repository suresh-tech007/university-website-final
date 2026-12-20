import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import {
  Award, BadgeCheck, CheckCircle2, Download, Eye, FileDown, FilePlus2, FileSpreadsheet, Lock, Pencil, PencilLine, Plus, Send, Undo2, Upload, AlertTriangle, X, Filter, Clock, Zap, ShieldCheck, BarChart3, History,
} from 'lucide-react';
import { resultsApi, examsApi, coursesApi, centresApi } from '../../services/endpoints.js';
import { useQuery, useDebounce } from '../../hooks/useQuery.js';
import {
  Button, Select, Modal, Pagination, SearchInput, EmptyState, ErrorState, Spinner, ConfirmDialogHost, Textarea, StatCard,
} from '../../components/ui/index.jsx';
import ResultImportModal from '../../components/admin/ResultImportModal.jsx';
import { openConfirm } from '../../features/ui/uiSlice.js';
import { STATUS_BADGE, RESULT_STATUSES } from '../../utils/constants.js';
import { formatDate, getErrorMessage, triggerBlobDownload } from '../../utils/format.js';

/* ------------------------------ Publish dialog ----------------------------- */

function PublishDialog({ open, onClose, mode, targets, sessions, courses, onDone }) {
  const isPublish = mode === 'publish';
  const [form, setForm] = useState({ examSession: '', course: '', term: '', note: '' });
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => { if (open) { setForm({ examSession: '', course: '', term: '', note: '' }); setErrors({}); } }, [open]);
  const set = (f, v) => setForm((s) => ({ ...s, [f]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!targets) {
      if (!form.examSession) { setErrors({ examSession: 'Choose an examination session' }); return; }
    }
    setBusy(true); setErrors({});
    try {
      const payload = targets || {
        examSession: form.examSession,
        ...(form.course ? { course: form.course } : {}),
        ...(form.term ? { term: Number(form.term) } : {}),
        note: form.note,
      };
      const res = isPublish ? await resultsApi.publish(payload) : await resultsApi.unpublish(payload);
      toast.success(res.message || (isPublish ? 'Results published' : 'Results unpublished'));
      onDone(); onClose();
    } catch (err) {
      toast.error(getErrorMessage(err, isPublish ? 'Could not publish results' : 'Could not unpublish results'));
    } finally { setBusy(false); }
  };

  const selectedCourse = courses.find((c) => c._id === form.course);

  return (
    <Modal
      open={open} onClose={onClose} size="md"
      title={isPublish ? 'Publish Results' : 'Unpublish Results'}
      description={isPublish ? 'Only verified sheets can be published. Published results become visible on the public result portal and student portal, and a marksheet can be generated.' : 'Unpublished results are hidden from students and the public portal. Existing verification IDs stay reserved.'}
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button variant={isPublish ? 'primary' : 'danger'} loading={busy} onClick={handleSubmit} icon={isPublish ? Send : Undo2}>{isPublish ? 'Publish' : 'Unpublish'}</Button></>}
    >
      {targets ? (
        <div className="space-y-3">
          <div className={`rounded-lg border p-4 text-sm ${isPublish ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
            You have selected <strong>{targets.ids.length}</strong> result sheet(s). Only {isPublish ? 'unpublished, verified drafts' : 'published results'} among them will be affected.
          </div>
          {isPublish && (
            <p className="text-xs text-ink-light">Sheets that have not been verified against approved examination records will block publication — verify them first.</p>
          )}
          <Textarea label="Note (optional, stored in revision history)" rows={2} value={form.note} onChange={(e) => set('note', e.target.value)} placeholder={isPublish ? 'e.g. Results declared by the Examination Committee' : 'Reason for unpublishing'} />
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="rounded-lg border border-line bg-cream-50 p-4 text-sm text-ink-light">
            {isPublish ? 'Publish all verified, unpublished drafts' : 'Unpublish all published results'} matching the selection below. Leave course and term empty to apply to the whole session.
          </div>
          <Select label="Examination Session" required value={form.examSession} onChange={(e) => set('examSession', e.target.value)} error={errors.examSession} placeholder="Select session" options={sessions.map((s) => ({ value: s._id, label: `${s.name} (${s.code})` }))} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Course (optional)" value={form.course} onChange={(e) => { set('course', e.target.value); set('term', ''); }} placeholder="All courses" options={courses.map((c) => ({ value: c._id, label: `${c.name} (${c.code})` }))} />
            <Select label="Term (optional)" value={form.term} onChange={(e) => set('term', e.target.value)} placeholder="All terms" options={Array.from({ length: selectedCourse?.totalTerms || 12 }, (_, i) => ({ value: i + 1, label: `Term ${i + 1}` }))} />
          </div>
          <Textarea label="Note (optional, stored in revision history)" rows={2} value={form.note} onChange={(e) => set('note', e.target.value)} />
        </form>
      )}
    </Modal>
  );
}

/* --------------------------------- Page ---------------------------------- */

const EMPTY_FILTERS = { examSession: '', course: '', centre: '', term: '', status: '', isPublished: '', verified: '', corrected: '' };

export default function Results() {
  const dispatch = useDispatch();
  const perms = useSelector((state) => state.auth.user?.permissions || []);
  const canWrite = perms.includes('results:write');
  const canPublish = perms.includes('results:publish');
  const canImport = perms.includes('results:import');
  const canDelete = perms.includes('results:delete');
  const [searchParams, setSearchParams] = useSearchParams();
  const statsRef = useRef(null);

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search, 400);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [selected, setSelected] = useState([]);
  const [importOpen, setImportOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [publishMode, setPublishMode] = useState('publish');
  const [publishTargets, setPublishTargets] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [verifying, setVerifying] = useState(false);

  useEffect(() => {
    if (searchParams.get('import') === '1' && canImport) {
      setImportOpen(true);
      const next = new URLSearchParams(searchParams); next.delete('import'); setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams, canImport]);

  const sessionsFetcher = useCallback(() => examsApi.sessions({ limit: 100 }), []);
  const { data: sessionsData } = useQuery(sessionsFetcher, []);
  const sessions = sessionsData?.sessions || [];
  const coursesFetcher = useCallback(() => coursesApi.list({ limit: 100 }), []);
  const { data: coursesData } = useQuery(coursesFetcher, []);
  const courses = coursesData?.courses || [];
  const centresFetcher = useCallback(() => centresApi.list({ limit: 100 }), []);
  const { data: centresData } = useQuery(centresFetcher, []);
  const centres = centresData?.centres || [];

  const baseParams = useMemo(() => {
    const p = {};
    if (debounced) p.search = debounced;
    Object.entries(filters).forEach(([k, v]) => { if (v !== '') p[k] = v; });
    return p;
  }, [debounced, filters]);

  const params = useMemo(() => ({ ...baseParams, page, limit: 15 }), [baseParams, page]);
  const fetcher = useCallback(() => resultsApi.list(params), [params]);
  const { data, meta, loading, error, refetch } = useQuery(fetcher, [params]);
  const results = data?.results || [];

  const summaryFetcher = useCallback(() => resultsApi.summary(baseParams), [baseParams]);
  const { data: summary, refetch: refetchSummary } = useQuery(summaryFetcher, [baseParams]);

  const refreshAll = useCallback(() => { refetch(); refetchSummary(); }, [refetch, refetchSummary]);

  const setFilter = (key, value) => { setFilters((f) => ({ ...f, [key]: value })); setPage(1); setSelected([]); };
  const clearFilters = () => { setFilters(EMPTY_FILTERS); setSearch(''); setPage(1); setSelected([]); };
  const hasFilters = Boolean(debounced) || Object.values(filters).some((v) => v !== '');
  const selectedCourse = courses.find((c) => c._id === filters.course);

  const toggleSelect = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const allOnPageSelected = results.length > 0 && results.every((r) => selected.includes(r._id));
  const toggleSelectAll = () => setSelected(allOnPageSelected ? [] : results.map((r) => r._id));

  const openBulk = (mode) => { setPublishMode(mode); setPublishTargets(selected.length ? { ids: selected } : null); setPublishOpen(true); };
  const openByFilter = (mode) => { setPublishMode(mode); setPublishTargets(null); setPublishOpen(true); };

  const handleBulkVerify = () => {
    if (!selected.length) return;
    dispatch(openConfirm({
      title: `Verify ${selected.length} result sheet(s)?`,
      message: 'Confirm that every selected sheet has been checked against the approved examination records. Verification is recorded in each sheet\'s revision history and is required before publication. Unpublished drafts only.',
      confirmLabel: 'Mark as Verified', tone: 'primary',
      onConfirm: async () => {
        setVerifying(true);
        try {
          const res = await resultsApi.verify({ ids: selected, note: 'Verified against approved examination records' });
          toast.success(res.message || 'Results verified');
          setSelected([]);
          refreshAll();
        } catch (err) { toast.error(getErrorMessage(err, 'Could not verify the selected results')); }
        finally { setVerifying(false); }
      },
    }));
  };

  const handleQuickToggle = (result) => {
    const isPublish = !result.isPublished;
    dispatch(openConfirm({
      title: isPublish ? `Publish result for ${result.studentName}?` : `Unpublish result for ${result.studentName}?`,
      message: isPublish
        ? `This ${result.termLabel || `Term ${result.term}`} result (${result.examSessionName}) will become visible to the student and on the public result portal. Marksheets can then be downloaded.`
        : 'The result will be hidden from students and the public portal. The verification ID remains reserved and the action is recorded in revision history.',
      confirmLabel: isPublish ? 'Publish Result' : 'Unpublish Result',
      tone: isPublish ? 'primary' : 'danger',
      onConfirm: async () => {
        try {
          const payload = { ids: [result._id] };
          const res = isPublish ? await resultsApi.publish(payload) : await resultsApi.unpublish(payload);
          toast.success(res.message || (isPublish ? 'Result published' : 'Result unpublished'));
          setSelected((s) => s.filter((id) => id !== result._id));
          refreshAll();
        } catch (err) { toast.error(getErrorMessage(err)); }
      },
    }));
  };

  const handleDelete = (result) => {
    dispatch(openConfirm({
      title: 'Delete this result sheet?',
      message: `The ${result.termLabel || `Term ${result.term}`} result for ${result.studentName} (${result.enrollmentNo}) will be permanently removed along with its revision history. Published results must be unpublished first.`,
      confirmLabel: 'Delete Result', tone: 'danger',
      onConfirm: async () => {
        try { await resultsApi.remove(result._id); toast.success('Result deleted'); refreshAll(); }
        catch (err) { toast.error(getErrorMessage(err)); }
      },
    }));
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await resultsApi.exportFile(baseParams);
      triggerBlobDownload(res.data, `results-${new Date().toISOString().slice(0, 10)}.xlsx`);
      toast.success('Results exported');
    } catch (err) { toast.error(getErrorMessage(err, 'Export failed')); }
    finally { setExporting(false); }
  };

  const tiles = [
    { label: 'Quick Result Entry', hint: 'Class-wise assisted entry', icon: Zap, to: canWrite ? '/admin/results-quick-entry' : null, tone: 'bg-maroon-700 text-white' },
    { label: 'Manual Result Entry', hint: 'Subject-wise entry for one student', icon: FilePlus2, to: canWrite ? '/admin/results-entry' : null, tone: 'bg-gold-600 text-white' },
    { label: 'Bulk Import', hint: 'Excel / CSV with preview', icon: Upload, onClick: canImport ? () => setImportOpen(true) : null, tone: 'bg-emerald-700 text-white' },
    { label: 'Published Results', hint: 'Visible to students & public', icon: CheckCircle2, onClick: () => setFilter('isPublished', 'true'), tone: 'bg-white text-emerald-700 border border-emerald-200' },
    { label: 'Draft Results', hint: 'Unpublished / awaiting verification', icon: Clock, onClick: () => setFilter('isPublished', 'false'), tone: 'bg-white text-amber-700 border border-amber-200' },
    { label: 'Result Corrections', hint: 'Versioned corrections & audit', icon: PencilLine, to: '/admin/results/corrections', tone: 'bg-white text-blue-700 border border-blue-200' },
    { label: 'Result Statistics', hint: 'Pass rate & status breakdown', icon: BarChart3, onClick: () => statsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), tone: 'bg-white text-ink border border-line' },
  ];

  const statBars = [
    { label: 'Pass', value: summary?.pass ?? 0, cls: 'bg-emerald-500' },
    { label: 'Backlog', value: summary?.backlog ?? 0, cls: 'bg-amber-500' },
    { label: 'Fail', value: summary?.fail ?? 0, cls: 'bg-red-500' },
    { label: 'Absent', value: summary?.absent ?? 0, cls: 'bg-slate-400' },
    { label: 'Withheld', value: summary?.withheld ?? 0, cls: 'bg-purple-500' },
  ];
  const statTotal = Math.max(1, statBars.reduce((n, b) => n + b.value, 0));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Examination</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-ink sm:text-3xl">Results</h1>
          <p className="mt-1 text-sm text-ink-light">Enter, import, verify, review, publish and export examination results. Results stay as drafts until they are verified against approved examination records and published.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canWrite && <Link to="/admin/results-quick-entry" className="btn-primary"><Zap className="h-4 w-4" />Quick Entry</Link>}
          {canWrite && <Link to="/admin/results-entry" className="btn-outline"><Plus className="h-4 w-4" />Manual Entry</Link>}
          {canImport && <Button variant="outline" icon={Upload} onClick={() => setImportOpen(true)}>Bulk Import</Button>}
          <Button variant="outline" icon={Download} loading={exporting} onClick={handleExport}>Export</Button>
        </div>
      </div>

      {/* Result dashboard tiles */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        {tiles.map((t) => {
          const Icon = t.icon;
          const cls = `flex items-start gap-3 rounded-xl p-3.5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${t.tone} ${!t.to && !t.onClick ? 'cursor-not-allowed opacity-50' : ''}`;
          const inner = (
            <>
              <span className="mt-0.5 shrink-0"><Icon className="h-5 w-5" /></span>
              <span className="min-w-0">
                <span className="block text-[13px] font-bold leading-tight">{t.label}</span>
                <span className="mt-0.5 block text-[10.5px] leading-snug opacity-80">{t.hint}</span>
              </span>
            </>
          );
          if (t.to) return <Link key={t.label} to={t.to} className={cls}>{inner}</Link>;
          return <button key={t.label} type="button" onClick={t.onClick} disabled={!t.onClick} className={cls}>{inner}</button>;
        })}
      </div>

      {/* Summary + statistics */}
      <div ref={statsRef} className="scroll-mt-24 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Result Sheets" value={summary?.total ?? 0} icon={Award} tone="maroon" hint={`${summary?.published ?? 0} published · ${summary?.unpublished ?? 0} drafts`} loading={!summary} />
          <StatCard label="Pass" value={summary?.pass ?? 0} icon={CheckCircle2} tone="green" hint={`${summary?.passPercentage ?? 0}% pass rate`} loading={!summary} />
          <StatCard label="Fail / Backlog" value={(summary?.fail ?? 0) + (summary?.backlog ?? 0)} icon={AlertTriangle} tone="gold" hint={`${summary?.fail ?? 0} fail · ${summary?.backlog ?? 0} backlog`} loading={!summary} />
          <StatCard label="Average Percentage" value={`${summary?.avgPercentage ?? 0}%`} icon={FileSpreadsheet} tone="blue" hint={`${summary?.absent ?? 0} absent · ${summary?.withheld ?? 0} withheld`} loading={!summary} />
        </div>
        <div className="card grid gap-5 p-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-ink">Result Statistics — Status Breakdown</h2>
              <span className="text-xs text-ink-muted">{statTotal} sheet(s) in current scope</span>
            </div>
            <div className="mt-3 space-y-2.5">
              {statBars.map((b) => (
                <div key={b.label} className="flex items-center gap-3 text-xs">
                  <span className="w-16 shrink-0 font-medium text-ink-light">{b.label}</span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-cream-200">
                    <div className={`h-full rounded-full ${b.cls}`} style={{ width: `${Math.round((b.value / statTotal) * 100)}%` }} />
                  </div>
                  <span className="w-14 shrink-0 text-right font-mono font-semibold text-ink">{b.value}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:border-l lg:border-line lg:pl-5">
            {[
              ['Verified', summary?.verified ?? 0, 'text-emerald-700', BadgeCheck],
              ['Unverified drafts', summary?.unverified ?? 0, 'text-amber-700', Clock],
              ['Published', summary?.published ?? 0, 'text-emerald-700', CheckCircle2],
              ['Corrected (V2+)', summary?.corrections ?? 0, 'text-blue-700', History],
            ].map(([label, value, cls, Icon]) => (
              <div key={label} className="rounded-lg border border-line bg-cream-50 p-3">
                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-ink-muted"><Icon className="h-3.5 w-3.5" />{label}</p>
                <p className={`mt-1 font-display text-2xl font-bold ${cls}`}>{summary ? value : '—'}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="space-y-3 border-b border-line p-4">
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); setSelected([]); }} placeholder="Search by student name, enrollment number or father's name…" />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Select aria-label="Filter by session" value={filters.examSession} onChange={(e) => setFilter('examSession', e.target.value)} placeholder="All sessions" options={sessions.map((s) => ({ value: s._id, label: `${s.name} (${s.code})` }))} />
            <Select aria-label="Filter by course" value={filters.course} onChange={(e) => { setFilter('course', e.target.value); setFilters((f) => ({ ...f, course: e.target.value, term: '' })); }} placeholder="All courses" options={courses.map((c) => ({ value: c._id, label: c.name }))} />
            <Select aria-label="Filter by centre" value={filters.centre} onChange={(e) => setFilter('centre', e.target.value)} placeholder="All centres" options={centres.map((c) => ({ value: c._id, label: c.name }))} />
            <Select aria-label="Filter by term" value={filters.term} onChange={(e) => setFilter('term', e.target.value)} placeholder="All terms" options={Array.from({ length: selectedCourse?.totalTerms || 12 }, (_, i) => ({ value: i + 1, label: `Term ${i + 1}` }))} />
            <Select aria-label="Filter by status" value={filters.status} onChange={(e) => setFilter('status', e.target.value)} placeholder="All statuses" options={RESULT_STATUSES} />
            <Select aria-label="Filter by publication" value={filters.isPublished} onChange={(e) => setFilter('isPublished', e.target.value)} placeholder="Published & drafts" options={[{ value: 'true', label: 'Published only' }, { value: 'false', label: 'Drafts only' }]} />
            <Select aria-label="Filter by verification" value={filters.verified} onChange={(e) => setFilter('verified', e.target.value)} placeholder="Any verification" options={[{ value: 'true', label: 'Verified only' }, { value: 'false', label: 'Unverified only' }]} />
            <Select aria-label="Filter by version" value={filters.corrected} onChange={(e) => setFilter('corrected', e.target.value)} placeholder="All versions" options={[{ value: 'true', label: 'Corrected (V2+)' }]} />
          </div>
          {hasFilters && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-light">
              <Filter className="h-3.5 w-3.5" /> Filters active
              <button type="button" onClick={clearFilters} className="font-semibold text-maroon-700 underline underline-offset-2 hover:text-maroon-900">Clear all filters</button>
            </div>
          )}
        </div>

        {/* Bulk actions */}
        {(canPublish || canWrite) && (
          <div className="flex flex-wrap items-center gap-2 border-b border-line bg-cream-50 px-4 py-3">
            {selected.length > 0 ? (
              <>
                <span className="text-xs font-semibold text-ink">{selected.length} selected</span>
                {canPublish && <Button size="sm" variant="outline" icon={BadgeCheck} loading={verifying} onClick={handleBulkVerify}>Verify Selected</Button>}
                {canPublish && <Button size="sm" icon={Send} onClick={() => openBulk('publish')}>Publish Selected</Button>}
                {canPublish && <Button size="sm" variant="outline" icon={Undo2} onClick={() => openBulk('unpublish')}>Unpublish Selected</Button>}
                <Button size="sm" variant="ghost" icon={X} onClick={() => setSelected([])}>Clear</Button>
              </>
            ) : (
              <>
                <span className="text-xs text-ink-light">Bulk actions:</span>
                {canPublish && <Button size="sm" variant="outline" icon={Send} onClick={() => openByFilter('publish')}>Publish by Session</Button>}
                {canPublish && <Button size="sm" variant="outline" icon={Undo2} onClick={() => openByFilter('unpublish')}>Unpublish by Session</Button>}
                {canWrite && <Link to="/admin/results-quick-entry" className="btn-outline btn-sm"><Zap className="h-4 w-4" />Quick Result Entry</Link>}
              </>
            )}
          </div>
        )}

        {loading && !data && <div className="flex justify-center py-16"><Spinner className="h-8 w-8" label="Loading results…" /></div>}
        {error && !data && <ErrorState message="Could not load results." onRetry={refetch} />}
        {!loading && !error && results.length === 0 && (
          <EmptyState
            icon={Award}
            title={hasFilters ? 'No results match your filters' : 'No results recorded yet'}
            description={hasFilters ? 'Try clearing the search or filters.' : 'Enter a result manually, use quick entry for a whole class, or import a batch from Excel/CSV to get started.'}
            action={canWrite ? <Link to="/admin/results-quick-entry" className="btn-primary"><Zap className="h-4 w-4" />Quick Result Entry</Link> : null}
          />
        )}

        {results.length > 0 && (
          <>
            <div className="table-wrap">
              <table className="table min-w-[1180px]">
                <thead>
                  <tr>
                    {canPublish && (
                      <th className="w-10">
                        <input type="checkbox" aria-label="Select all results on this page" checked={allOnPageSelected} onChange={toggleSelectAll} className="h-4 w-4 rounded border-line accent-maroon-700" />
                      </th>
                    )}
                    <th>Student</th>
                    <th>Course</th>
                    <th>Session / Term</th>
                    <th>Marks</th>
                    <th>%</th>
                    <th>Grade</th>
                    <th>Status</th>
                    <th>Publication</th>
                    <th>Verification</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((r) => (
                    <tr key={r._id}>
                      {canPublish && (
                        <td><input type="checkbox" aria-label={`Select result for ${r.studentName}`} checked={selected.includes(r._id)} onChange={() => toggleSelect(r._id)} className="h-4 w-4 rounded border-line accent-maroon-700" /></td>
                      )}
                      <td>
                        <Link to={`/admin/results/${r._id}`} className="block max-w-[200px] truncate font-semibold text-ink hover:text-maroon-700">{r.studentName}</Link>
                        <p className="font-mono text-[11px] text-ink-muted">{r.enrollmentNo}</p>
                      </td>
                      <td className="max-w-[180px] truncate text-ink-light">{r.courseName}</td>
                      <td>
                        <p className="max-w-[190px] truncate text-xs text-ink-light">{r.examSessionName}</p>
                        <p className="mt-0.5 text-xs font-semibold text-maroon-700">{r.termLabel || `Term ${r.term}`}</p>
                      </td>
                      <td className="whitespace-nowrap text-ink-light"><span className="font-semibold text-ink">{r.totalObtained}</span> / {r.totalMax}</td>
                      <td className="whitespace-nowrap font-semibold text-ink">{Number(r.percentage || 0).toFixed(2)}%</td>
                      <td className="font-semibold text-ink-light">{r.grade || '—'}</td>
                      <td><span className={`badge ${STATUS_BADGE[r.status] || 'bg-slate-100 text-slate-600'}`}>{r.status}</span></td>
                      <td>
                        {r.isPublished ? (
                          <span className="badge bg-emerald-50 text-emerald-700"><CheckCircle2 className="h-3 w-3" />Published</span>
                        ) : (
                          <span className="badge bg-amber-50 text-amber-800"><Clock className="h-3 w-3" />Draft</span>
                        )}
                        {r.isPublished && r.publishedAt && <p className="mt-1 whitespace-nowrap text-[10px] text-ink-muted">{formatDate(r.publishedAt)}</p>}
                        {r.marksheetVersion > 1 && <p className="mt-1"><span className="badge bg-blue-50 text-blue-800">Corrected · V{r.marksheetVersion}</span></p>}
                      </td>
                      <td>
                        {r.verified ? (
                          <span className="badge bg-emerald-50 text-emerald-700" title={r.verifiedAt ? `Verified ${formatDate(r.verifiedAt)}` : 'Verified'}><BadgeCheck className="h-3 w-3" />Verified</span>
                        ) : (
                          <span className="badge bg-slate-100 text-slate-600">Not verified</span>
                        )}
                        {r.entryMode === 'quick' && <p className="mt-1 text-[10px] text-ink-muted">Quick entry</p>}
                      </td>
                      <td>
                        <div className="flex items-center justify-end gap-1">
                          <Link to={`/admin/results/${r._id}`} className="btn-icon" title="View result"><Eye className="h-4 w-4" /></Link>
                          {canWrite && !r.isPublished && <Link to={`/admin/results-entry?edit=${r._id}`} className="btn-icon" title="Edit marks"><Pencil className="h-4 w-4" /></Link>}
                          {canWrite && r.isPublished && <Link to={`/admin/results/${r._id}/correct`} className="btn-icon hover:bg-blue-50 hover:text-blue-700" title="Correct published marks"><PencilLine className="h-4 w-4" /></Link>}
                          {canPublish && (
                            <button type="button" className={`btn-icon ${r.isPublished ? 'hover:bg-amber-50 hover:text-amber-700' : 'hover:bg-emerald-50 hover:text-emerald-700'}`} title={r.isPublished ? 'Unpublish result' : r.verified ? 'Publish result' : 'Verify before publishing'} onClick={() => handleQuickToggle(r)}>
                              {r.isPublished ? <Undo2 className="h-4 w-4" /> : <Send className="h-4 w-4" />}
                            </button>
                          )}
                          {canDelete && !r.isPublished && (
                            <button type="button" className="btn-icon hover:bg-red-50 hover:text-red-600" title="Delete result" onClick={() => handleDelete(r)}><X className="h-4 w-4" /></button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination meta={meta} onPageChange={(p) => { setPage(p); setSelected([]); }} />
          </>
        )}
        {loading && data && <div className="flex justify-center py-3"><Spinner label="Updating…" /></div>}
      </div>

      <PublishDialog open={publishOpen} onClose={() => setPublishOpen(false)} mode={publishMode} targets={publishTargets} sessions={sessions} courses={courses} onDone={() => { setSelected([]); refreshAll(); }} />
      <ResultImportModal open={importOpen} onClose={() => setImportOpen(false)} onImported={refreshAll} />
      <ConfirmDialogHost />
    </div>
  );
}
