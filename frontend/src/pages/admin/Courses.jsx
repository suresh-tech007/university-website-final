import { useCallback, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { BookOpen, Clock, FileText, Pencil, Plus, Search, Star, Trash2, Users, IndianRupee } from 'lucide-react';
import { coursesApi } from '../../services/endpoints.js';
import { useQuery, useDebounce } from '../../hooks/useQuery.js';
import {
  Button, Input, Select, Textarea, Toggle, Modal, SearchInput, EmptyState, ErrorState, Spinner, ConfirmDialogHost,
} from '../../components/ui/index.jsx';
import { useDispatch } from 'react-redux';
import { openConfirm } from '../../features/ui/uiSlice.js';
import { COURSE_LEVELS, COURSE_STRUCTURES } from '../../utils/constants.js';
import { formatCurrency, getErrorMessage, getFieldErrors } from '../../utils/format.js';

const emptyForm = {
  name: '', code: '', level: 'Diploma', durationMonths: 12, structure: 'semester', totalTerms: 2,
  eligibility: '', description: '', syllabus: '', fees: 0, seats: 40, isActive: true, isFeatured: false, order: 0,
};

function CourseModal({ open, onClose, editing, onSaved }) {
  const [form, setForm] = useState(emptyForm);
  const [file, setFile] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const isEdit = Boolean(editing);

  useEffect(() => {
    if (!open) return;
    setErrors({}); setFile(null);
    if (editing) {
      setForm({
        name: editing.name || '', code: editing.code || '', level: editing.level || 'Diploma',
        durationMonths: editing.durationMonths || 12, structure: editing.structure || 'semester',
        totalTerms: editing.totalTerms || 2, eligibility: editing.eligibility || '', description: editing.description || '',
        syllabus: editing.syllabus || '', fees: editing.fees || 0, seats: editing.seats ?? 40,
        isActive: editing.isActive !== false, isFeatured: Boolean(editing.isFeatured), order: editing.order || 0,
      });
    } else setForm(emptyForm);
  }, [open, editing]);

  const set = (field, value) => setForm((f) => ({ ...f, [field]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors({}); setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        if (k === 'durationMonths' || k === 'totalTerms' || k === 'fees' || k === 'seats' || k === 'order') fd.append(k, String(Number(v) || 0));
        else fd.append(k, typeof v === 'boolean' ? String(v) : (v ?? ''));
      });
      if (file) fd.append('file', file);
      if (isEdit) await coursesApi.update(editing._id, fd);
      else await coursesApi.create(fd);
      toast.success(isEdit ? 'Course updated' : 'Course created');
      onSaved(); onClose();
    } catch (error) {
      setErrors(getFieldErrors(error));
      toast.error(getErrorMessage(error, 'Could not save course'));
    } finally { setSaving(false); }
  };

  return (
    <Modal
      open={open} onClose={onClose} size="lg"
      title={isEdit ? 'Edit Course' : 'Add New Course'}
      description="Programme structure decides how terms are labelled on results — Semester 1, 2… or Year 1, 2…"
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" form="course-form" loading={saving}>{isEdit ? 'Save Changes' : 'Create Course'}</Button></>}
    >
      <form id="course-form" onSubmit={handleSubmit} className="space-y-5" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Course Name" required value={form.name} onChange={(e) => set('name', e.target.value)} error={errors.name} placeholder="e.g. Diploma in Information Technology" wrapperClassName="sm:col-span-2" />
          <Input label="Course Code" required value={form.code} onChange={(e) => set('code', e.target.value.toUpperCase())} error={errors.code} placeholder="e.g. DIT100" className="font-mono uppercase" />
          <Select label="Level" value={form.level} onChange={(e) => set('level', e.target.value)} error={errors.level} options={COURSE_LEVELS} />
          <Input label="Duration (months)" type="number" min="1" max="96" required value={form.durationMonths} onChange={(e) => set('durationMonths', e.target.value)} error={errors.durationMonths} />
          <Select label="Term Structure" value={form.structure} onChange={(e) => set('structure', e.target.value)} error={errors.structure} options={COURSE_STRUCTURES} hint="Semester system labels terms as Semester 1…; yearly labels them as Year 1…" />
          <Input label="Number of Semesters / Years" type="number" min="1" max="12" required value={form.totalTerms} onChange={(e) => set('totalTerms', e.target.value)} error={errors.totalTerms} />
          <Input label="Programme Fee (₹)" type="number" min="0" step="500" value={form.fees} onChange={(e) => set('fees', e.target.value)} error={errors.fees} />
          <Input label="Seats per Centre" type="number" min="0" value={form.seats} onChange={(e) => set('seats', e.target.value)} error={errors.seats} />
          <Input label="Display Order" type="number" value={form.order} onChange={(e) => set('order', e.target.value)} hint="Lower numbers appear first" />
          <Input label="Eligibility Criteria" required value={form.eligibility} onChange={(e) => set('eligibility', e.target.value)} error={errors.eligibility} placeholder="e.g. Passed Class 10 or equivalent" wrapperClassName="sm:col-span-2" />
          <Textarea label="Description" required rows={3} value={form.description} onChange={(e) => set('description', e.target.value)} error={errors.description} placeholder="What the programme covers and the careers it prepares for" wrapperClassName="sm:col-span-2" />
          <Textarea label="Syllabus / Curriculum (optional)" rows={5} value={form.syllabus} onChange={(e) => set('syllabus', e.target.value)} placeholder={'Semester 1\n- Subject A\n- Subject B\nSemester 2\n- Subject C'} hint="Shown on the public course page. Start a line with '-' for bullet points." wrapperClassName="sm:col-span-2" />
        </div>
        <div className="rounded-lg border border-line bg-cream-50 p-4">
          <label className="label" htmlFor="course-file">Syllabus PDF (optional)</label>
          <input id="course-file" type="file" accept=".pdf" onChange={(e) => setFile(e.target.files?.[0] || null)} className="block w-full text-sm text-ink-light file:mr-3 file:rounded-md file:border-0 file:bg-maroon-700 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white" />
          <p className="label-hint">{file ? `Selected: ${file.name}` : editing?.syllabusFile?.url ? 'A syllabus PDF is already attached. Choose a file to replace it.' : 'PDF only, up to 10 MB.'}</p>
        </div>
        <div className="flex flex-wrap gap-x-8 gap-y-3">
          <Toggle checked={form.isActive} onChange={(v) => set('isActive', v)} label="Active" description="Visible on the public website and selectable for admissions" />
          <Toggle checked={form.isFeatured} onChange={(v) => set('isFeatured', v)} label="Featured" description="Highlighted on the homepage" />
        </div>
      </form>
    </Modal>
  );
}

export default function Courses() {
  const dispatch = useDispatch();
  const perms = useSelector((state) => state.auth.user?.permissions || []);
  const canWrite = perms.includes('courses:write');
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search, 400);
  const [level, setLevel] = useState('');
  const [status, setStatus] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const params = { limit: 100, ...(debounced ? { search: debounced } : {}), ...(level ? { level } : {}), ...(status ? { status } : {}) };
  const fetcher = useCallback(() => coursesApi.list(params), [debounced, level, status]);
  const { data, loading, error, refetch } = useQuery(fetcher, [debounced, level, status]);
  const courses = data?.courses || [];

  const handleDelete = (course) => {
    dispatch(openConfirm({
      title: `Delete "${course.name}"?`,
      message: 'If students are enrolled in this course, it will be deactivated instead of deleted to protect academic records.',
      confirmLabel: 'Delete Course', tone: 'danger',
      onConfirm: async () => {
        try {
          const res = await coursesApi.remove(course._id);
          toast.success(res.message || 'Course removed');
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
          <h1 className="mt-1 font-display text-2xl font-bold text-ink sm:text-3xl">Courses & Programs</h1>
          <p className="mt-1 text-sm text-ink-light">Manage programme details, eligibility, fees, duration and syllabus.</p>
        </div>
        {canWrite && <Button icon={Plus} onClick={() => { setEditing(null); setModalOpen(true); }}>Add Course</Button>}
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row">
          <SearchInput value={search} onChange={setSearch} placeholder="Search courses by name, code or eligibility…" className="flex-1" />
          <Select aria-label="Filter by level" value={level} onChange={(e) => setLevel(e.target.value)} placeholder="All levels" options={COURSE_LEVELS} wrapperClassName="sm:w-44" />
          <Select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)} placeholder="All statuses" options={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]} wrapperClassName="sm:w-40" />
        </div>

        {loading && !data && <div className="flex justify-center py-16"><Spinner className="h-8 w-8" label="Loading courses…" /></div>}
        {error && !data && <ErrorState message="Could not load courses." onRetry={refetch} />}
        {!loading && !error && courses.length === 0 && (
          <EmptyState icon={BookOpen} title="No courses found" description={debounced || level || status ? 'Try changing the filters.' : 'Create your first programme to start accepting admissions.'} action={canWrite ? <Button icon={Plus} onClick={() => { setEditing(null); setModalOpen(true); }}>Add Course</Button> : null} />
        )}

        {courses.length > 0 && (
          <div className="table-wrap">
            <table className="table min-w-[940px]">
              <thead>
                <tr><th>Course</th><th>Level</th><th>Duration</th><th>Fee</th><th>Students</th><th>Status</th><th className="text-right">Actions</th></tr>
              </thead>
              <tbody>
                {courses.map((c) => (
                  <tr key={c._id}>
                    <td>
                      <div className="flex items-start gap-3">
                        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-maroon-50 text-maroon-700"><BookOpen className="h-4 w-4" /></span>
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 font-semibold text-ink">{c.name}{c.isFeatured && <Star className="h-3.5 w-3.5 fill-gold-400 text-gold-500" title="Featured" />}</p>
                          <p className="mt-0.5 font-mono text-[11px] text-ink-muted">{c.code} {c.syllabusFile?.url ? '· Syllabus PDF attached' : ''}</p>
                        </div>
                      </div>
                    </td>
                    <td><span className="badge bg-cream-200 text-ink-light">{c.level}</span></td>
                    <td className="whitespace-nowrap text-ink-light"><Clock className="mr-1 inline h-3.5 w-3.5 text-gold-600" />{c.durationMonths} mo · {c.totalTerms} {c.structure === 'year' ? 'yr' : 'sem'}</td>
                    <td className="whitespace-nowrap font-medium text-ink">{formatCurrency(c.fees)}</td>
                    <td className="text-ink-light"><Users className="mr-1 inline h-3.5 w-3.5 text-gold-600" />{c.studentCount ?? 0}</td>
                    <td><span className={`badge ${c.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{c.isActive ? 'Active' : 'Inactive'}</span></td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        {canWrite && (
                          <>
                            <button type="button" className="btn-icon" title="Edit course" onClick={() => { setEditing(c); setModalOpen(true); }}><Pencil className="h-4 w-4" /></button>
                            <button type="button" className="btn-icon hover:bg-red-50 hover:text-red-600" title="Delete course" onClick={() => handleDelete(c)}><Trash2 className="h-4 w-4" /></button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <CourseModal open={modalOpen} onClose={() => setModalOpen(false)} editing={editing} onSaved={refetch} />
      <ConfirmDialogHost />
    </div>
  );
}
