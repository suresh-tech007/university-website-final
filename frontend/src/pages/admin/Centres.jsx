import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { Building2, Eye, GraduationCap, MapPin, Pencil, Phone, Plus, Trash2, Users, Mail, UserRound, BookOpen } from 'lucide-react';
import { centresApi } from '../../services/endpoints.js';
import { useQuery, useDebounce } from '../../hooks/useQuery.js';
import { Button, Input, Select, Toggle, Modal, SearchInput, EmptyState, ErrorState, Spinner, ConfirmDialogHost, Pagination } from '../../components/ui/index.jsx';
import { openConfirm } from '../../features/ui/uiSlice.js';
import { formatDate, getErrorMessage, getFieldErrors, toInputDate } from '../../utils/format.js';
import { STATUS_BADGE } from '../../utils/constants.js';

const emptyForm = {
  name: '', code: '', address: { line1: '', city: '', district: '', state: 'West Bengal', pincode: '' },
  contactPerson: '', phone: '', email: '', manager: '', capacity: 100, establishedAt: '', isActive: true,
};

function CentreModal({ open, onClose, editing, managers, onSaved }) {
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const isEdit = Boolean(editing);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (editing) {
      setForm({
        name: editing.name || '', code: editing.code || '',
        address: { line1: editing.address?.line1 || '', city: editing.address?.city || '', district: editing.address?.district || '', state: editing.address?.state || 'West Bengal', pincode: editing.address?.pincode || '' },
        contactPerson: editing.contactPerson || '', phone: editing.phone || '', email: editing.email || '',
        manager: editing.manager?._id || editing.manager || '', capacity: editing.capacity ?? 100,
        establishedAt: toInputDate(editing.establishedAt), isActive: editing.isActive !== false,
      });
    } else setForm(emptyForm);
  }, [open, editing]);

  const set = (f, v) => setForm((s) => ({ ...s, [f]: v }));
  const setAddr = (f, v) => setForm((s) => ({ ...s, address: { ...s.address, [f]: v } }));

  const handleSubmit = async (e) => {
    e.preventDefault(); setErrors({}); setSaving(true);
    try {
      const payload = { ...form, manager: form.manager || null };
      if (!payload.establishedAt) delete payload.establishedAt;
      if (isEdit) await centresApi.update(editing._id, payload);
      else await centresApi.create(payload);
      toast.success(isEdit ? 'Study centre updated' : 'Study centre created');
      onSaved(); onClose();
    } catch (error) {
      setErrors(getFieldErrors(error));
      toast.error(getErrorMessage(error, 'Could not save study centre'));
    } finally { setSaving(false); }
  };

  return (
    <Modal
      open={open} onClose={onClose} size="lg"
      title={isEdit ? 'Edit Study Centre' : 'Add Study Centre'}
      description="Affiliated centres deliver classes, practical training and examinations in their district."
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" form="centre-form" loading={saving}>{isEdit ? 'Save Changes' : 'Create Centre'}</Button></>}
    >
      <form id="centre-form" onSubmit={handleSubmit} className="space-y-5" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Centre Name" required value={form.name} onChange={(e) => set('name', e.target.value)} error={errors.name} placeholder="e.g. Berhampore Central Study Centre" wrapperClassName="sm:col-span-2" />
          <Input label="Centre Code" required value={form.code} onChange={(e) => set('code', e.target.value.toUpperCase())} error={errors.code} placeholder="e.g. CTR004" className="font-mono uppercase" />
          <Input label="Contact Person" required value={form.contactPerson} onChange={(e) => set('contactPerson', e.target.value)} error={errors.contactPerson} />
          <Input label="Phone" required value={form.phone} onChange={(e) => set('phone', e.target.value)} error={errors.phone} placeholder="e.g. 9830000001" />
          <Input label="Email" type="email" required value={form.email} onChange={(e) => set('email', e.target.value)} error={errors.email} placeholder="centre@wbbvet.ac.in" />
          <Input label="Address Line" required value={form.address.line1} onChange={(e) => setAddr('line1', e.target.value)} error={errors['address.line1']} placeholder="Street, landmark" wrapperClassName="sm:col-span-2" />
          <Input label="City / Town" required value={form.address.city} onChange={(e) => setAddr('city', e.target.value)} error={errors['address.city']} />
          <Input label="District" required value={form.address.district} onChange={(e) => setAddr('district', e.target.value)} error={errors['address.district']} />
          <Input label="State" value={form.address.state} onChange={(e) => setAddr('state', e.target.value)} error={errors['address.state']} />
          <Input label="PIN Code" required value={form.address.pincode} onChange={(e) => setAddr('pincode', e.target.value)} error={errors['address.pincode']} placeholder="6-digit PIN" />
          <Select label="Assign Centre Manager" value={form.manager} onChange={(e) => set('manager', e.target.value)} error={errors.manager} placeholder="No manager assigned" options={(managers || []).map((m) => ({ value: m._id, label: `${m.name} (${m.email})` }))} />
          <Input label="Student Capacity" type="number" min="0" value={form.capacity} onChange={(e) => set('capacity', e.target.value)} error={errors.capacity} />
          <Input label="Established On" type="date" value={form.establishedAt} onChange={(e) => set('establishedAt', e.target.value)} error={errors.establishedAt} />
        </div>
        <Toggle checked={form.isActive} onChange={(v) => set('isActive', v)} label="Active Study Centre" description="Active centres are shown on the public website and can receive new admissions" />
      </form>
    </Modal>
  );
}

function CentreDetailModal({ centreId, onClose }) {
  const fetcher = useCallback(() => (centreId ? centresApi.get(centreId) : Promise.resolve(null)), [centreId]);
  const { data, loading, error, refetch } = useQuery(fetcher, [centreId], { immediate: Boolean(centreId) });
  const centre = data?.centre;
  const students = data?.students || [];
  const stats = (data?.results || []).reduce((acc, r) => {
    const key = r._id.published ? 'published' : 'draft';
    acc[key] = (acc[key] || 0) + r.count;
    acc.total = (acc.total || 0) + r.count;
    return acc;
  }, {});

  return (
    <Modal open={Boolean(centreId)} onClose={onClose} title={centre?.name || 'Study Centre'} description={centre ? `${centre.code} · ${centre.address?.city}, ${centre.address?.district}` : ''} size="xl" footer={<Button variant="outline" onClick={onClose}>Close</Button>}>
      {loading && <div className="flex justify-center py-10"><Spinner label="Loading centre…" /></div>}
      {error && <ErrorState message="Could not load centre details." onRetry={refetch} />}
      {centre && (
        <div className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-4">
            {[
              ['Total Students', students.length, Users, 'bg-maroon-50 text-maroon-700'],
              ['Courses Offered', data?.courses?.length || 0, BookOpen, 'bg-gold-50 text-gold-700'],
              ['Result Sheets', stats.total || 0, GraduationCap, 'bg-sky-50 text-sky-700'],
              ['Published Results', stats.published || 0, Eye, 'bg-emerald-50 text-emerald-700'],
            ].map(([label, value, Icon, tone]) => (
              <div key={label} className="rounded-xl border border-line bg-white p-4">
                <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${tone}`}><Icon className="h-4 w-4" /></span>
                <p className="mt-2 font-display text-2xl font-bold text-ink">{value}</p>
                <p className="text-xs text-ink-light">{label}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-4 rounded-xl border border-line bg-cream-50 p-4 text-sm sm:grid-cols-2">
            <p className="flex items-start gap-2.5 text-ink-light"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold-600" />{[centre.address?.line1, centre.address?.city, centre.address?.district, centre.address?.state, centre.address?.pincode].filter(Boolean).join(', ')}</p>
            <p className="flex items-start gap-2.5 text-ink-light"><UserRound className="mt-0.5 h-4 w-4 shrink-0 text-gold-600" />Manager: <span className="font-semibold text-ink">{centre.manager?.name || 'Not assigned'}</span>{centre.manager?.email ? ` · ${centre.manager.email}` : ''}</p>
            <p className="flex items-start gap-2.5 text-ink-light"><Phone className="mt-0.5 h-4 w-4 shrink-0 text-gold-600" />{centre.contactPerson} · {centre.phone}</p>
            <p className="flex items-start gap-2.5 text-ink-light"><Mail className="mt-0.5 h-4 w-4 shrink-0 text-gold-600" />{centre.email} · Capacity {centre.capacity || '—'}</p>
          </div>

          <div>
            <h3 className="font-display text-lg font-bold text-ink">Courses at this centre ({data?.courses?.length || 0})</h3>
            <div className="mt-2 flex flex-wrap gap-2">
              {(data?.courses || []).length === 0 && <p className="text-sm text-ink-light">No students enrolled yet.</p>}
              {(data?.courses || []).map((c) => <span key={c._id} className="badge bg-maroon-50 px-3 py-1 text-maroon-800">{c.name} ({c.code})</span>)}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-bold text-ink">Enrolled Students</h3>
              <Link to="/admin/students" className="text-xs font-semibold text-maroon-700 hover:text-maroon-900">Manage students</Link>
            </div>
            {students.length === 0 ? (
              <p className="mt-2 rounded-lg bg-cream-100 p-4 text-sm text-ink-light">No students are enrolled at this centre yet.</p>
            ) : (
              <div className="mt-2 max-h-72 overflow-auto rounded-lg border border-line">
                <table className="table min-w-[560px]">
                  <thead><tr><th>Student</th><th>Enrollment</th><th>Course</th><th>Session</th><th>Status</th></tr></thead>
                  <tbody>
                    {students.map((s) => (
                      <tr key={s._id}>
                        <td className="font-medium text-ink">{s.fullName}</td>
                        <td className="font-mono text-xs">{s.enrollmentNo}</td>
                        <td className="text-ink-light">{s.course?.name || '—'}</td>
                        <td className="text-ink-light">{s.session}</td>
                        <td><span className={`badge ${STATUS_BADGE[s.status] || 'bg-slate-100 text-slate-600'}`}>{s.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

export default function Centres() {
  const dispatch = useDispatch();
  const perms = useSelector((state) => state.auth.user?.permissions || []);
  const canWrite = perms.includes('centres:write');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search, 400);
  const [status, setStatus] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [viewingId, setViewingId] = useState(null);

  const params = { page, limit: 12, ...(debounced ? { search: debounced } : {}), ...(status ? { status } : {}) };
  const fetcher = useCallback(() => centresApi.list(params), [page, debounced, status]);
  const { data, meta, loading, error, refetch } = useQuery(fetcher, [page, debounced, status]);
  const managersFetcher = useCallback(() => centresApi.managers(), []);
  const { data: managers } = useQuery(managersFetcher, []);
  const centres = data?.centres || [];

  const handleDelete = (centre) => {
    dispatch(openConfirm({
      title: `Delete "${centre.name}"?`,
      message: 'Centres with enrolled students cannot be deleted and will be deactivated instead.',
      confirmLabel: 'Delete Centre', tone: 'danger',
      onConfirm: async () => {
        try {
          const res = await centresApi.remove(centre._id);
          toast.success(res.message || 'Study centre removed');
          refetch();
        } catch (err) { toast.error(getErrorMessage(err)); }
      },
    }));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Academics</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-ink sm:text-3xl">Study Centres</h1>
          <p className="mt-1 text-sm text-ink-light">Manage affiliated study centres, assign centre managers and review enrolment.</p>
        </div>
        {canWrite && <Button icon={Plus} onClick={() => { setEditing(null); setModalOpen(true); }}>Add Study Centre</Button>}
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row">
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search by centre name, code, city, district or contact…" className="flex-1" />
          <Select aria-label="Filter by status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} placeholder="All statuses" options={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]} wrapperClassName="sm:w-40" />
        </div>

        {loading && !data && <div className="flex justify-center py-16"><Spinner className="h-8 w-8" label="Loading study centres…" /></div>}
        {error && !data && <ErrorState message="Could not load study centres." onRetry={refetch} />}
        {!loading && !error && centres.length === 0 && (
          <EmptyState icon={Building2} title="No study centres found" description={debounced || status ? 'Try changing the filters.' : 'Add your first affiliated study centre.'} action={canWrite ? <Button icon={Plus} onClick={() => { setEditing(null); setModalOpen(true); }}>Add Study Centre</Button> : null} />
        )}

        {centres.length > 0 && (
          <>
            <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
              {centres.map((c) => (
                <article key={c._id} className="flex flex-col rounded-xl border border-line bg-white p-5 transition hover:shadow-card">
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-maroon-700 text-gold-300"><Building2 className="h-5 w-5" /></span>
                    <div className="flex items-center gap-1.5">
                      <span className={`badge ${c.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{c.isActive ? 'Active' : 'Inactive'}</span>
                      <span className="badge bg-cream-200 font-mono text-ink-light">{c.code}</span>
                    </div>
                  </div>
                  <h2 className="mt-3 font-display text-lg font-bold leading-snug text-ink">{c.name}</h2>
                  <p className="mt-1.5 flex items-start gap-2 text-xs leading-relaxed text-ink-light"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-600" />{[c.address?.city, c.address?.district, c.address?.pincode].filter(Boolean).join(', ')}</p>
                  <p className="mt-1.5 flex items-center gap-2 text-xs text-ink-light"><UserRound className="h-3.5 w-3.5 shrink-0 text-gold-600" />{c.manager?.name ? `Manager: ${c.manager.name}` : 'No manager assigned'}</p>
                  <div className="mt-3 flex items-center gap-4 border-t border-line pt-3 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-ink"><Users className="h-3.5 w-3.5 text-maroon-700" />{c.studentCount ?? 0} students</span>
                    <span className="text-ink-muted">Since {c.establishedAt ? formatDate(c.establishedAt) : '—'}</span>
                  </div>
                  <div className="mt-4 flex items-center gap-2">
                    <Button variant="outline" size="sm" icon={Eye} onClick={() => setViewingId(c._id)} className="flex-1">View Details</Button>
                    {canWrite && (
                      <>
                        <button type="button" className="btn-icon" title="Edit centre" onClick={() => { setEditing(c); setModalOpen(true); }}><Pencil className="h-4 w-4" /></button>
                        <button type="button" className="btn-icon hover:bg-red-50 hover:text-red-600" title="Delete centre" onClick={() => handleDelete(c)}><Trash2 className="h-4 w-4" /></button>
                      </>
                    )}
                  </div>
                </article>
              ))}
            </div>
            <Pagination meta={meta} onPageChange={setPage} />
          </>
        )}
      </div>

      <CentreModal open={modalOpen} onClose={() => setModalOpen(false)} editing={editing} managers={managers} onSaved={refetch} />
      <CentreDetailModal centreId={viewingId} onClose={() => setViewingId(null)} />
      <ConfirmDialogHost />
    </div>
  );
}
