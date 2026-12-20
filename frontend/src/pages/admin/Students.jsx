import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import {
  Download, Eye, FileDown, FileSpreadsheet, Pencil, Plus, Trash2, Upload, UserPlus, Users, AlertTriangle, CheckCircle2, X,
} from 'lucide-react';
import { studentsApi } from '../../services/endpoints.js';
import { useQuery, useDebounce } from '../../hooks/useQuery.js';
import {
  Button, Input, Select, Modal, Pagination, SearchInput, Badge, EmptyState, ErrorState, Spinner, ConfirmDialogHost, Field,
} from '../../components/ui/index.jsx';
import { openConfirm } from '../../features/ui/uiSlice.js';
import { STATUS_BADGE, STUDENT_STATUSES, GENDERS } from '../../utils/constants.js';
import { formatDate, toInputDate, getErrorMessage, getFieldErrors, triggerBlobDownload } from '../../utils/format.js';

const emptyForm = {
  enrollmentNo: '', fullName: '', fatherName: '', motherName: '', dob: '', gender: 'Male', email: '', mobile: '',
  address: { line1: '', city: '', district: '', state: 'West Bengal', pincode: '' },
  course: '', centre: '', session: '', admissionDate: toInputDate(new Date()), status: 'active',
};

export function StudentFormModal({ open, onClose, editing, options, onSaved }) {
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const isEdit = Boolean(editing);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (editing) {
      setForm({
        enrollmentNo: editing.enrollmentNo || '', fullName: editing.fullName || '', fatherName: editing.fatherName || '',
        motherName: editing.motherName || '', dob: toInputDate(editing.dob), gender: editing.gender || 'Male',
        email: editing.email || '', mobile: editing.mobile || '',
        address: {
          line1: editing.address?.line1 || '', city: editing.address?.city || '', district: editing.address?.district || '',
          state: editing.address?.state || 'West Bengal', pincode: editing.address?.pincode || '',
        },
        course: editing.course?._id || editing.course || '', centre: editing.centre?._id || editing.centre || '',
        session: editing.session || '', admissionDate: toInputDate(editing.admissionDate), status: editing.status || 'active',
      });
    } else {
      setForm(emptyForm);
    }
  }, [open, editing]);

  const set = (field, value) => setForm((f) => ({ ...f, [field]: value }));
  const setAddress = (field, value) => setForm((f) => ({ ...f, address: { ...f.address, [field]: value } }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors({});
    setSaving(true);
    try {
      const payload = { ...form, enrollmentNo: form.enrollmentNo.trim().toUpperCase() };
      if (isEdit) await studentsApi.update(editing._id, payload);
      else await studentsApi.create(payload);
      toast.success(isEdit ? 'Student updated successfully' : 'Student added successfully');
      onSaved();
      onClose();
    } catch (error) {
      setErrors(getFieldErrors(error));
      toast.error(getErrorMessage(error, 'Could not save student'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Edit Student' : 'Add New Student'}
      description={isEdit ? `Update details for ${editing?.enrollmentNo}` : 'Enrollment number is the unique identifier for the student.'}
      size="lg"
      footer={(
        <>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="student-form" loading={saving}>{isEdit ? 'Save Changes' : 'Add Student'}</Button>
        </>
      )}
    >
      <form id="student-form" onSubmit={handleSubmit} className="space-y-5" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Enrollment Number" required value={form.enrollmentNo} onChange={(e) => set('enrollmentNo', e.target.value.toUpperCase())} error={errors.enrollmentNo} placeholder="e.g. WBB2026009" className="font-mono uppercase" />
          <Input label="Full Name" required value={form.fullName} onChange={(e) => set('fullName', e.target.value)} error={errors.fullName} placeholder="Student's full name" />
          <Input label="Father's Name" required value={form.fatherName} onChange={(e) => set('fatherName', e.target.value)} error={errors.fatherName} />
          <Input label="Mother's Name" required value={form.motherName} onChange={(e) => set('motherName', e.target.value)} error={errors.motherName} />
          <Input label="Date of Birth" type="date" required value={form.dob} onChange={(e) => set('dob', e.target.value)} error={errors.dob} max={toInputDate(new Date())} hint="Used as the default portal password (DDMMYYYY)" />
          <Select label="Gender" required value={form.gender} onChange={(e) => set('gender', e.target.value)} error={errors.gender} options={GENDERS} />
          <Input label="Email" type="email" required value={form.email} onChange={(e) => set('email', e.target.value)} error={errors.email} placeholder="student@example.com" />
          <Input label="Mobile Number" required value={form.mobile} onChange={(e) => set('mobile', e.target.value)} error={errors.mobile} placeholder="10-digit mobile number" />
          <Select label="Course" required value={form.course} onChange={(e) => set('course', e.target.value)} error={errors.course} placeholder="Select course" options={(options?.courses || []).map((c) => ({ value: c._id, label: `${c.name} (${c.code})` }))} />
          <Select label="Study Centre" required value={form.centre} onChange={(e) => set('centre', e.target.value)} error={errors.centre} placeholder="Select study centre" options={(options?.centres || []).map((c) => ({ value: c._id, label: `${c.name} (${c.code})` }))} />
          <Input label="Admission Session" required value={form.session} onChange={(e) => set('session', e.target.value)} error={errors.session} placeholder="e.g. July 2026" list="session-suggestions" />
          <datalist id="session-suggestions">
            {[...new Set([...(options?.sessions || []), 'July 2026', 'January 2027'])].map((s) => <option key={s} value={s} />)}
          </datalist>
          <Input label="Admission Date" type="date" value={form.admissionDate} onChange={(e) => set('admissionDate', e.target.value)} error={errors.admissionDate} />
          <Select label="Status" value={form.status} onChange={(e) => set('status', e.target.value)} error={errors.status} options={STUDENT_STATUSES.map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) }))} />
        </div>

        <div>
          <p className="label">Address</p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Input value={form.address.line1} onChange={(e) => setAddress('line1', e.target.value)} placeholder="House / Village / Street" aria-label="Address line" wrapperClassName="sm:col-span-2 lg:col-span-3" />
            <Input value={form.address.city} onChange={(e) => setAddress('city', e.target.value)} placeholder="City / Town" aria-label="City" />
            <Input value={form.address.district} onChange={(e) => setAddress('district', e.target.value)} placeholder="District" aria-label="District" />
            <Input value={form.address.state} onChange={(e) => setAddress('state', e.target.value)} placeholder="State" aria-label="State" />
            <Input value={form.address.pincode} onChange={(e) => setAddress('pincode', e.target.value)} placeholder="PIN code" aria-label="PIN code" wrapperClassName="sm:col-span-2 lg:col-span-1" />
          </div>
        </div>
      </form>
    </Modal>
  );
}

function ImportStudentsModal({ open, onClose, onImported }) {
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => { if (open) { setFile(null); setResult(null); setError(null); } }, [open]);

  const downloadTemplate = async () => {
    setDownloading(true);
    try {
      const res = await studentsApi.downloadTemplate();
      triggerBlobDownload(res.data, 'student-import-template.xlsx');
    } catch {
      toast.error('Could not download the template');
    } finally { setDownloading(false); }
  };

  const handleUpload = async () => {
    if (!file) { toast.error('Please choose a CSV or Excel file'); return; }
    setUploading(true);
    setError(null);
    setResult(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await studentsApi.importFile(fd);
      setResult(res);
      toast.success(res.message || 'Students imported');
      onImported();
    } catch (err) {
      setError({ message: getErrorMessage(err, 'Import failed'), details: err.response?.data?.errors || [] });
    } finally {
      setUploading(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Import Students from Excel / CSV"
      description="Upload a file with student details. Rows are validated before anything is saved — if any row has an error, no students are created."
      size="lg"
      footer={<Button variant="outline" onClick={onClose}>Close</Button>}
    >
      <div className="space-y-5">
        <div className="flex flex-col gap-3 rounded-xl border border-line bg-cream-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-ink">1. Download the import template</p>
            <p className="mt-0.5 text-xs text-ink-light">Columns: Enrollment No, Full Name, Father&apos;s Name, Mother&apos;s Name, Date of Birth, Gender, Email, Mobile, Course Code, Centre Code, Session, Admission Date, Status, Address fields.</p>
          </div>
          <Button variant="outline" size="sm" icon={FileDown} loading={downloading} onClick={downloadTemplate} className="shrink-0">Template</Button>
        </div>

        <div>
          <p className="text-sm font-semibold text-ink">2. Choose your filled file</p>
          <label className="mt-2 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-line bg-white px-4 py-7 text-center transition hover:border-maroon-300 hover:bg-maroon-50/40">
            <Upload className="h-6 w-6 text-maroon-700" />
            <span className="mt-2 text-sm font-semibold text-ink">{file ? file.name : 'Click to select a .xlsx, .xls or .csv file'}</span>
            <span className="mt-0.5 text-xs text-ink-muted">Maximum file size: 10 MB</span>
            <input type="file" accept=".xlsx,.xls,.csv" className="sr-only" onChange={(e) => { setFile(e.target.files?.[0] || null); setError(null); setResult(null); }} />
          </label>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-red-800"><AlertTriangle className="h-4 w-4" />{error.message}</p>
            {error.details.length > 0 && (
              <div className="scrollbar-thin mt-3 max-h-56 overflow-y-auto rounded-lg border border-red-200 bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="bg-red-50 text-[10px] uppercase tracking-wider text-red-700"><tr><th className="px-3 py-2">Row</th><th className="px-3 py-2">Enrollment</th><th className="px-3 py-2">Problem</th></tr></thead>
                  <tbody>
                    {error.details.map((d, i) => (
                      <tr key={i} className="border-t border-red-100"><td className="px-3 py-1.5 font-mono">{d.row ?? '—'}</td><td className="px-3 py-1.5 font-mono">{d.enrollmentNo || '—'}</td><td className="px-3 py-1.5 text-red-800">{d.message}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="mt-2 text-xs text-red-700">No students were created. Fix the rows above in your file and upload again.</p>
          </div>
        )}

        {result && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-emerald-900"><CheckCircle2 className="h-4 w-4" />{result.message}</p>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-lg bg-white p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">Rows processed</p><p className="mt-0.5 font-display text-xl font-bold text-ink">{result.data?.total ?? result.data?.created ?? 0}</p></div>
              <div className="rounded-lg bg-white p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">Students created</p><p className="mt-0.5 font-display text-xl font-bold text-emerald-700">{result.data?.created ?? 0}</p></div>
              {result.data?.skipped !== undefined && <div className="rounded-lg bg-white p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">Skipped</p><p className="mt-0.5 font-display text-xl font-bold text-amber-700">{result.data.skipped}</p></div>}
            </div>
          </div>
        )}

        <div className="flex justify-end">
          <Button icon={Upload} loading={uploading} onClick={handleUpload} disabled={!file}>Upload & Import</Button>
        </div>
      </div>
    </Modal>
  );
}

export default function Students() {
  const dispatch = useDispatch();
  const user = useSelector((state) => state.auth.user);
  const perms = user?.permissions || [];
  const [searchParams, setSearchParams] = useSearchParams();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 400);
  const [filters, setFilters] = useState({ course: '', centre: '', session: '', status: '' });
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [importOpen, setImportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (searchParams.get('new') === '1' && perms.includes('students:write')) {
      setEditing(null); setFormOpen(true);
      const next = new URLSearchParams(searchParams); next.delete('new'); setSearchParams(next, { replace: true });
    }
    if (searchParams.get('import') === '1' && perms.includes('students:import')) {
      setImportOpen(true);
      const next = new URLSearchParams(searchParams); next.delete('import'); setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams, perms]);

  const params = useMemo(() => {
    const p = { page, limit: 10 };
    if (debouncedSearch) p.search = debouncedSearch;
    Object.entries(filters).forEach(([k, v]) => { if (v) p[k] = v; });
    return p;
  }, [page, debouncedSearch, filters]);

  const fetcher = useCallback(() => studentsApi.list(params), [params]);
  const { data, meta, loading, error, refetch } = useQuery(fetcher, [params]);
  const optionsFetcher = useCallback(() => studentsApi.filterOptions(), []);
  const { data: options } = useQuery(optionsFetcher, []);
  const students = data?.students || [];

  const setFilter = (key, value) => { setFilters((f) => ({ ...f, [key]: value })); setPage(1); };

  const handleDelete = (student) => {
    dispatch(openConfirm({
      title: 'Delete this student?',
      message: `This will permanently remove ${student.fullName} (${student.enrollmentNo}) and their uploaded files. Students with existing result records are deactivated instead of deleted.`,
      confirmLabel: 'Delete Student',
      tone: 'danger',
      onConfirm: async () => {
        try {
          const res = await studentsApi.remove(student._id);
          toast.success(res.message || 'Student deleted');
          refetch();
        } catch (err) { toast.error(getErrorMessage(err)); }
      },
    }));
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const paramsForExport = {};
      if (debouncedSearch) paramsForExport.search = debouncedSearch;
      Object.entries(filters).forEach(([k, v]) => { if (v) paramsForExport[k] = v; });
      const res = await studentsApi.exportFile(paramsForExport);
      triggerBlobDownload(res.data, `students-${new Date().toISOString().slice(0, 10)}.xlsx`);
      toast.success('Student list exported');
    } catch (err) { toast.error(getErrorMessage(err, 'Export failed')); }
    finally { setExporting(false); }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Academics</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-ink sm:text-3xl">Student Management</h1>
          <p className="mt-1 text-sm text-ink-light">Search, filter, add, import and export student records. Enrollment number is the unique identifier.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {perms.includes('students:import') && <Button variant="outline" icon={Upload} onClick={() => setImportOpen(true)}>Import</Button>}
          {perms.includes('students:export') && <Button variant="outline" icon={Download} loading={exporting} onClick={handleExport}>Export</Button>}
          {perms.includes('students:write') && <Button icon={UserPlus} onClick={() => { setEditing(null); setFormOpen(true); }}>Add Student</Button>}
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-2 lg:grid-cols-5">
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search name, enrollment, email, mobile…" className="lg:col-span-2" />
          <Select aria-label="Filter by course" value={filters.course} onChange={(e) => setFilter('course', e.target.value)} placeholder="All courses" options={(options?.courses || []).map((c) => ({ value: c._id, label: c.name }))} />
          <Select aria-label="Filter by centre" value={filters.centre} onChange={(e) => setFilter('centre', e.target.value)} placeholder="All centres" options={(options?.centres || []).map((c) => ({ value: c._id, label: c.name }))} />
          <div className="grid grid-cols-2 gap-3">
            <Select aria-label="Filter by session" value={filters.session} onChange={(e) => setFilter('session', e.target.value)} placeholder="All sessions" options={(options?.sessions || []).map((s) => ({ value: s, label: s }))} />
            <Select aria-label="Filter by status" value={filters.status} onChange={(e) => setFilter('status', e.target.value)} placeholder="All statuses" options={STUDENT_STATUSES.map((s) => ({ value: s, label: s[0].toUpperCase() + s.slice(1) }))} />
          </div>
        </div>

        {loading && !data && <div className="flex justify-center py-16"><Spinner className="h-8 w-8" label="Loading students…" /></div>}
        {error && !data && <ErrorState message="Could not load students." onRetry={refetch} />}
        {!loading && !error && students.length === 0 && (
          <EmptyState
            icon={Users}
            title={debouncedSearch || Object.values(filters).some(Boolean) ? 'No students match your filters' : 'No students yet'}
            description={debouncedSearch || Object.values(filters).some(Boolean) ? 'Try clearing the search or filters.' : 'Add your first student or import a list from Excel/CSV.'}
            action={perms.includes('students:write') ? <Button icon={Plus} onClick={() => { setEditing(null); setFormOpen(true); }}>Add Student</Button> : null}
          />
        )}

        {students.length > 0 && (
          <>
            <div className="table-wrap">
              <table className="table min-w-[900px]">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Enrollment No.</th>
                    <th>Course</th>
                    <th>Study Centre</th>
                    <th>Session</th>
                    <th>Status</th>
                    <th className="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((s) => (
                    <tr key={s._id}>
                      <td>
                        <div className="flex items-center gap-3">
                          {s.photo?.url ? (
                            <img src={s.photo.url} alt="" className="h-9 w-9 rounded-full object-cover" />
                          ) : (
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-maroon-50 text-xs font-bold text-maroon-700">
                              {(s.fullName || '?').split(' ').slice(0, 2).map((w) => w[0]?.toUpperCase()).join('')}
                            </span>
                          )}
                          <div className="min-w-0">
                            <Link to={`/admin/students/${s._id}`} className="block max-w-[220px] truncate font-semibold text-ink hover:text-maroon-700">{s.fullName}</Link>
                            <p className="max-w-[220px] truncate text-xs text-ink-muted">{s.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="font-mono text-xs font-semibold text-ink-light">{s.enrollmentNo}</td>
                      <td className="max-w-[200px] truncate text-ink-light">{s.course?.name || '—'}</td>
                      <td className="max-w-[180px] truncate text-ink-light">{s.centre?.name || '—'}</td>
                      <td className="whitespace-nowrap text-ink-light">{s.session}</td>
                      <td><span className={`badge ${STATUS_BADGE[s.status] || 'bg-slate-100 text-slate-600'}`}>{s.status}</span></td>
                      <td>
                        <div className="flex items-center justify-end gap-1">
                          <Link to={`/admin/students/${s._id}`} className="btn-icon" title="View student"><Eye className="h-4 w-4" /></Link>
                          {perms.includes('students:write') && (
                            <>
                              <button type="button" className="btn-icon" title="Edit student" onClick={() => { setEditing(s); setFormOpen(true); }}><Pencil className="h-4 w-4" /></button>
                              <button type="button" className="btn-icon hover:bg-red-50 hover:text-red-600" title="Delete student" onClick={() => handleDelete(s)}><Trash2 className="h-4 w-4" /></button>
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
        {loading && data && <div className="flex justify-center py-3"><Spinner label="Updating…" /></div>}
      </div>

      <StudentFormModal open={formOpen} onClose={() => setFormOpen(false)} editing={editing} options={options} onSaved={refetch} />
      <ImportStudentsModal open={importOpen} onClose={() => setImportOpen(false)} onImported={refetch} />
      <ConfirmDialogHost />
    </div>
  );
}
