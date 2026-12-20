import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { CalendarDays, Pencil, Plus, Trash2, CheckCircle2, Clock } from 'lucide-react';
import { examsApi } from '../../services/endpoints.js';
import { useQuery, useDebounce } from '../../hooks/useQuery.js';
import { Button, Input, Toggle, Modal, SearchInput, Pagination, EmptyState, ErrorState, Spinner, ConfirmDialogHost, Select } from '../../components/ui/index.jsx';
import { openConfirm } from '../../features/ui/uiSlice.js';
import { formatDate, toInputDate, getErrorMessage, getFieldErrors } from '../../utils/format.js';

const emptyForm = { name: '', code: '', academicYear: '', startDate: '', endDate: '', resultPublishDate: '', isActive: true };

function SessionModal({ open, onClose, editing, onSaved }) {
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const isEdit = Boolean(editing);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (editing) {
      setForm({
        name: editing.name || '', code: editing.code || '', academicYear: editing.academicYear || '',
        startDate: toInputDate(editing.startDate), endDate: toInputDate(editing.endDate),
        resultPublishDate: toInputDate(editing.resultPublishDate), isActive: editing.isActive !== false,
      });
    } else setForm(emptyForm);
  }, [open, editing]);

  const set = (f, v) => setForm((s) => ({ ...s, [f]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault(); setErrors({}); setSaving(true);
    try {
      const payload = { ...form };
      if (!payload.resultPublishDate) delete payload.resultPublishDate;
      if (isEdit) await examsApi.updateSession(editing._id, payload);
      else await examsApi.createSession(payload);
      toast.success(isEdit ? 'Examination session updated' : 'Examination session created');
      onSaved(); onClose();
    } catch (error) {
      setErrors(getFieldErrors(error));
      toast.error(getErrorMessage(error, 'Could not save examination session'));
    } finally { setSaving(false); }
  };

  return (
    <Modal
      open={open} onClose={onClose} size="md"
      title={isEdit ? 'Edit Examination Session' : 'Create Examination Session'}
      description="A session groups all result sheets for a term of examinations (e.g. December 2026)."
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" form="session-form" loading={saving}>{isEdit ? 'Save Changes' : 'Create Session'}</Button></>}
    >
      <form id="session-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input label="Session Name" required value={form.name} onChange={(e) => set('name', e.target.value)} error={errors.name} placeholder="e.g. Semester Examination — December 2026" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Session Code" required value={form.code} onChange={(e) => set('code', e.target.value.toUpperCase())} error={errors.code} placeholder="e.g. DEC2026" className="font-mono uppercase" />
          <Input label="Academic Year" required value={form.academicYear} onChange={(e) => set('academicYear', e.target.value)} error={errors.academicYear} placeholder="e.g. 2026-27" />
          <Input label="Start Date" type="date" required value={form.startDate} onChange={(e) => set('startDate', e.target.value)} error={errors.startDate} />
          <Input label="End Date" type="date" required value={form.endDate} onChange={(e) => set('endDate', e.target.value)} error={errors.endDate} />
          <Input label="Result Publication Date (tentative)" type="date" value={form.resultPublishDate} onChange={(e) => set('resultPublishDate', e.target.value)} error={errors.resultPublishDate} wrapperClassName="sm:col-span-2" />
        </div>
        <Toggle checked={form.isActive} onChange={(v) => set('isActive', v)} label="Active Session" description="Active sessions are listed on the public website and selectable for result entry" />
      </form>
    </Modal>
  );
}

export default function ExamSessions() {
  const dispatch = useDispatch();
  const perms = useSelector((state) => state.auth.user?.permissions || []);
  const canWrite = perms.includes('exams:write');
  const [searchParams, setSearchParams] = useSearchParams();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search, 400);
  const [status, setStatus] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  useEffect(() => {
    if (searchParams.get('new') === '1' && canWrite) {
      setEditing(null); setModalOpen(true);
      const next = new URLSearchParams(searchParams); next.delete('new'); setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams, canWrite]);

  const params = { page, limit: 10, ...(debounced ? { search: debounced } : {}), ...(status ? { status } : {}) };
  const fetcher = useCallback(() => examsApi.sessions(params), [page, debounced, status]);
  const { data, meta, loading, error, refetch } = useQuery(fetcher, [page, debounced, status]);
  const sessions = data?.sessions || [];

  const handleDelete = (session) => {
    dispatch(openConfirm({
      title: `Delete "${session.name}"?`,
      message: 'Sessions with existing result records will be deactivated instead of deleted. Schedules linked to a deleted session are removed.',
      confirmLabel: 'Delete Session', tone: 'danger',
      onConfirm: async () => {
        try {
          const res = await examsApi.deleteSession(session._id);
          toast.success(res.message || 'Session removed');
          refetch();
        } catch (err) { toast.error(getErrorMessage(err)); }
      },
    }));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Examination</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-ink sm:text-3xl">Examination Sessions</h1>
          <p className="mt-1 text-sm text-ink-light">Create and manage examination sessions, academic years and result publication dates.</p>
        </div>
        {canWrite && <Button icon={Plus} onClick={() => { setEditing(null); setModalOpen(true); }}>Create Session</Button>}
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row">
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search sessions by name, code or academic year…" className="flex-1" />
          <Select aria-label="Filter by status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} placeholder="All statuses" options={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]} wrapperClassName="sm:w-40" />
        </div>
        {loading && !data && <div className="flex justify-center py-16"><Spinner className="h-8 w-8" label="Loading sessions…" /></div>}
        {error && !data && <ErrorState message="Could not load examination sessions." onRetry={refetch} />}
        {!loading && !error && sessions.length === 0 && (
          <EmptyState icon={CalendarDays} title="No examination sessions" description="Create a session before entering or importing results." action={canWrite ? <Button icon={Plus} onClick={() => { setEditing(null); setModalOpen(true); }}>Create Session</Button> : null} />
        )}
        {sessions.length > 0 && (
          <>
            <div className="table-wrap">
              <table className="table min-w-[900px]">
                <thead><tr><th>Session</th><th>Code</th><th>Academic Year</th><th>Examination Dates</th><th>Results</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
                <tbody>
                  {sessions.map((s) => (
                    <tr key={s._id}>
                      <td>
                        <p className="font-semibold text-ink">{s.name}</p>
                        {s.resultPublishDate && <p className="mt-0.5 text-[11px] text-ink-muted">Result publication: {formatDate(s.resultPublishDate)}</p>}
                      </td>
                      <td className="font-mono text-xs font-semibold text-ink-light">{s.code}</td>
                      <td className="text-ink-light">{s.academicYear}</td>
                      <td className="whitespace-nowrap text-xs text-ink-light">{formatDate(s.startDate)} → {formatDate(s.endDate)}</td>
                      <td>
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-light"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />{s.publishedCount || 0} published</span>
                        <span className="ml-3 inline-flex items-center gap-1.5 text-xs font-medium text-ink-light"><Clock className="h-3.5 w-3.5 text-amber-600" />{Math.max(0, (s.resultCount || 0) - (s.publishedCount || 0))} draft</span>
                      </td>
                      <td><span className={`badge ${s.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{s.isActive ? 'Active' : 'Inactive'}</span></td>
                      <td>
                        <div className="flex items-center justify-end gap-1">
                          {canWrite && (
                            <>
                              <button type="button" className="btn-icon" title="Edit session" onClick={() => { setEditing(s); setModalOpen(true); }}><Pencil className="h-4 w-4" /></button>
                              <button type="button" className="btn-icon hover:bg-red-50 hover:text-red-600" title="Delete session" onClick={() => handleDelete(s)}><Trash2 className="h-4 w-4" /></button>
                            </>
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
      </div>

      <SessionModal open={modalOpen} onClose={() => setModalOpen(false)} editing={editing} onSaved={refetch} />
      <ConfirmDialogHost />
    </div>
  );
}
