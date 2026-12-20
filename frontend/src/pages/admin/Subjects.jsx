import { useCallback, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { BookOpen, Pencil, Plus, Trash2, ClipboardList } from 'lucide-react';
import { coursesApi, examsApi } from '../../services/endpoints.js';
import { useQuery, useDebounce } from '../../hooks/useQuery.js';
import { Button, Input, Select, Toggle, Modal, SearchInput, Pagination, EmptyState, ErrorState, Spinner, ConfirmDialogHost } from '../../components/ui/index.jsx';
import { openConfirm } from '../../features/ui/uiSlice.js';
import { getErrorMessage, getFieldErrors } from '../../utils/format.js';

const emptyForm = { name: '', code: '', course: '', term: 1, maxMarks: 100, minMarks: 33, internalMax: 20, externalMax: 80, credits: 4, isActive: true };

function SubjectModal({ open, onClose, editing, courses, onSaved }) {
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const isEdit = Boolean(editing);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (editing) {
      setForm({
        name: editing.name || '', code: editing.code || '', course: editing.course?._id || editing.course || '',
        term: editing.term || 1, maxMarks: editing.maxMarks ?? 100, minMarks: editing.minMarks ?? 33,
        internalMax: editing.internalMax ?? 20, externalMax: editing.externalMax ?? 80,
        credits: editing.credits ?? 4, isActive: editing.isActive !== false,
      });
    } else setForm(emptyForm);
  }, [open, editing]);

  const set = (f, v) => setForm((s) => ({ ...s, [f]: v }));
  const selectedCourse = (courses || []).find((c) => c._id === form.course);

  const handleSubmit = async (e) => {
    e.preventDefault(); setErrors({}); setSaving(true);
    try {
      const payload = {
        ...form,
        term: Number(form.term), maxMarks: Number(form.maxMarks), minMarks: Number(form.minMarks),
        internalMax: Number(form.internalMax), externalMax: Number(form.externalMax), credits: Number(form.credits),
      };
      if (isEdit) await examsApi.updateSubject(editing._id, payload);
      else await examsApi.createSubject(payload);
      toast.success(isEdit ? 'Subject updated' : 'Subject created');
      onSaved(); onClose();
    } catch (error) {
      setErrors(getFieldErrors(error));
      toast.error(getErrorMessage(error, 'Could not save subject'));
    } finally { setSaving(false); }
  };

  return (
    <Modal
      open={open} onClose={onClose} size="lg"
      title={isEdit ? 'Edit Subject' : 'Add Subject'}
      description="Subjects belong to a course and a term. They are used for result entry and marksheets."
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" form="subject-form" loading={saving}>{isEdit ? 'Save Changes' : 'Create Subject'}</Button></>}
    >
      <form id="subject-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Course" required value={form.course} onChange={(e) => set('course', e.target.value)} error={errors.course} placeholder="Select course" options={(courses || []).map((c) => ({ value: c._id, label: `${c.name} (${c.code})` }))} wrapperClassName="sm:col-span-2" />
          <Input label="Subject Name" required value={form.name} onChange={(e) => set('name', e.target.value)} error={errors.name} placeholder="e.g. Programming with Python" />
          <Input label="Subject Code" required value={form.code} onChange={(e) => set('code', e.target.value.toUpperCase())} error={errors.code} placeholder="e.g. DIT102" className="font-mono uppercase" />
          <Select label={`Term (${selectedCourse?.structure === 'year' ? 'Year' : 'Semester'})`} required value={form.term} onChange={(e) => set('term', e.target.value)} error={errors.term} options={Array.from({ length: selectedCourse?.totalTerms || 12 }, (_, i) => ({ value: i + 1, label: `Term ${i + 1}` }))} hint={selectedCourse ? `This course has ${selectedCourse.totalTerms} term(s).` : 'Select a course first.'} />
          <Input label="Credits" type="number" min="0" step="0.5" value={form.credits} onChange={(e) => set('credits', e.target.value)} error={errors.credits} />
          <Input label="Maximum Marks" type="number" min="1" required value={form.maxMarks} onChange={(e) => set('maxMarks', e.target.value)} error={errors.maxMarks} />
          <Input label="Minimum Pass Marks" type="number" min="0" required value={form.minMarks} onChange={(e) => set('minMarks', e.target.value)} error={errors.minMarks} />
          <Input label="Internal (Theory/Practical) Max" type="number" min="0" value={form.internalMax} onChange={(e) => set('internalMax', e.target.value)} error={errors.internalMax} hint="Set 0 if the subject has no internal component" />
          <Input label="External Max" type="number" min="0" value={form.externalMax} onChange={(e) => set('externalMax', e.target.value)} error={errors.externalMax} hint="Internal + External should normally equal Maximum Marks" />
        </div>
        <Toggle checked={form.isActive} onChange={(v) => set('isActive', v)} label="Active Subject" description="Only active subjects are offered for result entry" />
      </form>
    </Modal>
  );
}

export default function Subjects() {
  const dispatch = useDispatch();
  const perms = useSelector((state) => state.auth.user?.permissions || []);
  const canWrite = perms.includes('exams:write');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search, 400);
  const [course, setCourse] = useState('');
  const [term, setTerm] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const coursesFetcher = useCallback(() => coursesApi.list({ limit: 100 }), []);
  const { data: coursesData } = useQuery(coursesFetcher, []);
  const courses = coursesData?.courses || [];

  const params = { page, limit: 15, ...(debounced ? { search: debounced } : {}), ...(course ? { course } : {}), ...(term ? { term } : {}) };
  const fetcher = useCallback(() => examsApi.subjects(params), [page, debounced, course, term]);
  const { data, meta, loading, error, refetch } = useQuery(fetcher, [page, debounced, course, term]);
  const subjects = data?.subjects || [];
  const selectedCourse = courses.find((c) => c._id === course);

  const handleDelete = (subject) => {
    dispatch(openConfirm({
      title: `Delete "${subject.name}"?`,
      message: 'Subjects already referenced by result sheets will be deactivated instead of deleted.',
      confirmLabel: 'Delete Subject', tone: 'danger',
      onConfirm: async () => {
        try { const res = await examsApi.deleteSubject(subject._id); toast.success(res.message || 'Subject removed'); refetch(); }
        catch (err) { toast.error(getErrorMessage(err)); }
      },
    }));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Examination</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-ink sm:text-3xl">Subjects</h1>
          <p className="mt-1 text-sm text-ink-light">Define subjects, codes, terms and maximum / minimum marks for each course.</p>
        </div>
        {canWrite && <Button icon={Plus} onClick={() => { setEditing(null); setModalOpen(true); }}>Add Subject</Button>}
      </div>

      <div className="card overflow-hidden">
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-2 lg:grid-cols-4">
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search by subject name or code…" className="lg:col-span-2" />
          <Select aria-label="Filter by course" value={course} onChange={(e) => { setCourse(e.target.value); setTerm(''); setPage(1); }} placeholder="All courses" options={courses.map((c) => ({ value: c._id, label: `${c.name} (${c.code})` }))} />
          <Select aria-label="Filter by term" value={term} onChange={(e) => { setTerm(e.target.value); setPage(1); }} placeholder="All terms" options={Array.from({ length: selectedCourse?.totalTerms || 12 }, (_, i) => ({ value: i + 1, label: `Term ${i + 1}` }))} />
        </div>
        {loading && !data && <div className="flex justify-center py-16"><Spinner className="h-8 w-8" label="Loading subjects…" /></div>}
        {error && !data && <ErrorState message="Could not load subjects." onRetry={refetch} />}
        {!loading && !error && subjects.length === 0 && (
          <EmptyState icon={ClipboardList} title="No subjects found" description={debounced || course || term ? 'Try changing the filters.' : 'Add subjects to a course before entering results.'} action={canWrite ? <Button icon={Plus} onClick={() => { setEditing(null); setModalOpen(true); }}>Add Subject</Button> : null} />
        )}
        {subjects.length > 0 && (
          <>
            <div className="table-wrap">
              <table className="table min-w-[900px]">
                <thead><tr><th>Code</th><th>Subject</th><th>Course</th><th>Term</th><th>Max / Min</th><th>Internal / External</th><th>Credits</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
                <tbody>
                  {subjects.map((s) => (
                    <tr key={s._id}>
                      <td className="font-mono text-xs font-semibold text-ink-light">{s.code}</td>
                      <td className="font-semibold text-ink">{s.name}</td>
                      <td className="max-w-[220px] truncate text-ink-light">{s.course?.name || '—'}</td>
                      <td><span className="badge bg-cream-200 text-ink-light">{s.course?.structure === 'year' ? 'Year' : 'Sem'} {s.term}</span></td>
                      <td className="whitespace-nowrap text-ink-light"><span className="font-semibold text-ink">{s.maxMarks}</span> / {s.minMarks}</td>
                      <td className="whitespace-nowrap text-ink-light">{s.internalMax || 0} + {s.externalMax || 0}</td>
                      <td className="text-ink-light">{s.credits ?? '—'}</td>
                      <td><span className={`badge ${s.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{s.isActive ? 'Active' : 'Inactive'}</span></td>
                      <td>
                        <div className="flex items-center justify-end gap-1">
                          {canWrite && (
                            <>
                              <button type="button" className="btn-icon" title="Edit subject" onClick={() => { setEditing(s); setModalOpen(true); }}><Pencil className="h-4 w-4" /></button>
                              <button type="button" className="btn-icon hover:bg-red-50 hover:text-red-600" title="Delete subject" onClick={() => handleDelete(s)}><Trash2 className="h-4 w-4" /></button>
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

      <SubjectModal open={modalOpen} onClose={() => setModalOpen(false)} editing={editing} courses={courses} onSaved={refetch} />
      <ConfirmDialogHost />
    </div>
  );
}
