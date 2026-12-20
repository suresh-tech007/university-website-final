import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { CalendarClock, Clock, MapPin, Pencil, Plus, Trash2, FileText } from 'lucide-react';
import { examsApi, coursesApi, centresApi } from '../../services/endpoints.js';
import { useQuery } from '../../hooks/useQuery.js';
import {
  Button, Input, Select, Textarea, Modal, Pagination, EmptyState, ErrorState, Spinner, ConfirmDialogHost,
} from '../../components/ui/index.jsx';
import { openConfirm } from '../../features/ui/uiSlice.js';
import { formatDate, toInputDate, getErrorMessage, getFieldErrors } from '../../utils/format.js';

const emptyForm = {
  examSession: '', course: '', term: 1, subject: '', examDate: '', startTime: '10:00', durationMinutes: 120, centre: '', notes: '',
};

function ScheduleModal({ open, onClose, editing, sessions, courses, centres, onSaved }) {
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const isEdit = Boolean(editing);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (editing) {
      setForm({
        examSession: editing.examSession?._id || editing.examSession || '',
        course: editing.course?._id || editing.course || '',
        term: editing.term || 1,
        subject: editing.subject?._id || editing.subject || '',
        examDate: toInputDate(editing.examDate),
        startTime: editing.startTime || '10:00',
        durationMinutes: editing.durationMinutes || 120,
        centre: editing.centre?._id || editing.centre || '',
        notes: editing.notes || '',
      });
    } else setForm(emptyForm);
  }, [open, editing]);

  const set = (f, v) => setForm((s) => ({ ...s, [f]: v }));
  const selectedCourse = (courses || []).find((c) => c._id === form.course);

  const subjectsFetcher = useCallback(
    () => (form.course ? examsApi.subjects({ course: form.course, limit: 200 }) : Promise.resolve({ data: { subjects: [] } })),
    [form.course]
  );
  const { data: subjectsData, loading: subjectsLoading } = useQuery(subjectsFetcher, [form.course], { immediate: Boolean(form.course && open) });
  const subjects = useMemo(
    () => (subjectsData?.subjects || []).filter((s) => !form.term || Number(s.term) === Number(form.term)),
    [subjectsData, form.term]
  );

  const handleSubmit = async (e) => {
    e.preventDefault(); setErrors({}); setSaving(true);
    try {
      const payload = {
        examSession: form.examSession, course: form.course, term: Number(form.term), subject: form.subject,
        examDate: form.examDate, startTime: form.startTime, durationMinutes: Number(form.durationMinutes),
        centre: form.centre || null, notes: form.notes,
      };
      if (isEdit) {
        await examsApi.updateSchedule(editing._id, {
          examDate: payload.examDate, startTime: payload.startTime, durationMinutes: payload.durationMinutes,
          centre: payload.centre, notes: payload.notes,
        });
      } else {
        await examsApi.createSchedule(payload);
      }
      toast.success(isEdit ? 'Schedule updated' : 'Examination schedule created');
      onSaved(); onClose();
    } catch (error) {
      setErrors(getFieldErrors(error));
      toast.error(getErrorMessage(error, 'Could not save schedule'));
    } finally { setSaving(false); }
  };

  return (
    <Modal
      open={open} onClose={onClose} size="lg"
      title={isEdit ? 'Edit Examination Schedule' : 'Add Examination Schedule'}
      description={isEdit ? 'Session, course, term and subject cannot be changed after creation — delete and re-create if needed.' : 'Schedule a paper for an examination session, course and term.'}
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" form="schedule-form" loading={saving}>{isEdit ? 'Save Changes' : 'Add Schedule'}</Button></>}
    >
      <form id="schedule-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Examination Session" required disabled={isEdit} value={form.examSession} onChange={(e) => set('examSession', e.target.value)} error={errors.examSession} placeholder="Select session" options={(sessions || []).map((s) => ({ value: s._id, label: `${s.name} (${s.code})` }))} wrapperClassName="sm:col-span-2" />
          <Select label="Course" required disabled={isEdit} value={form.course} onChange={(e) => { set('course', e.target.value); set('subject', ''); }} error={errors.course} placeholder="Select course" options={(courses || []).map((c) => ({ value: c._id, label: `${c.name} (${c.code})` }))} />
          <Select label={selectedCourse?.structure === 'year' ? 'Year' : 'Semester'} required disabled={isEdit} value={form.term} onChange={(e) => { set('term', e.target.value); set('subject', ''); }} error={errors.term} options={Array.from({ length: selectedCourse?.totalTerms || 12 }, (_, i) => ({ value: i + 1, label: `Term ${i + 1}` }))} />
          <Select label="Subject" required disabled={isEdit} value={form.subject} onChange={(e) => set('subject', e.target.value)} error={errors.subject} placeholder={subjectsLoading ? 'Loading subjects…' : subjects.length ? 'Select subject' : 'No subjects for this course & term'} options={subjects.map((s) => ({ value: s._id, label: `${s.code} — ${s.name}` }))} hint={!form.course ? 'Select a course first' : subjects.length === 0 && !subjectsLoading ? 'Add subjects for this course & term under Subjects first.' : undefined} wrapperClassName="sm:col-span-2" />
          <Input label="Exam Date" type="date" required value={form.examDate} onChange={(e) => set('examDate', e.target.value)} error={errors.examDate} />
          <Input label="Start Time" type="time" required value={form.startTime} onChange={(e) => set('startTime', e.target.value)} error={errors.startTime} />
          <Input label="Duration (minutes)" type="number" min="15" step="5" required value={form.durationMinutes} onChange={(e) => set('durationMinutes', e.target.value)} error={errors.durationMinutes} />
          <Select label="Study Centre (optional)" value={form.centre} onChange={(e) => set('centre', e.target.value)} error={errors.centre} placeholder="All centres / University exam centre" options={(centres || []).map((c) => ({ value: c._id, label: `${c.name} (${c.code})` }))} />
          <Textarea label="Notes (optional)" rows={2} value={form.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Instructions for students / invigilators" wrapperClassName="sm:col-span-2" />
        </div>
      </form>
    </Modal>
  );
}

export default function Schedules() {
  const dispatch = useDispatch();
  const perms = useSelector((state) => state.auth.user?.permissions || []);
  const canWrite = perms.includes('exams:write');
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ examSession: '', course: '', term: '', centre: '' });
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const sessionsFetcher = useCallback(() => examsApi.sessions({ limit: 100 }), []);
  const { data: sessionsData } = useQuery(sessionsFetcher, []);
  const sessions = sessionsData?.sessions || [];
  const coursesFetcher = useCallback(() => coursesApi.list({ limit: 100 }), []);
  const { data: coursesData } = useQuery(coursesFetcher, []);
  const courses = coursesData?.courses || [];
  const centresFetcher = useCallback(() => centresApi.list({ limit: 100 }), []);
  const { data: centresData } = useQuery(centresFetcher, []);
  const centres = centresData?.centres || [];

  const params = useMemo(() => {
    const p = { page, limit: 15 };
    Object.entries(filters).forEach(([k, v]) => { if (v) p[k] = v; });
    return p;
  }, [page, filters]);
  const fetcher = useCallback(() => examsApi.schedules(params), [params]);
  const { data, meta, loading, error, refetch } = useQuery(fetcher, [params]);
  const schedules = data?.schedules || [];

  const setFilter = (key, value) => { setFilters((f) => ({ ...f, [key]: value })); setPage(1); };

  const handleDelete = (schedule) => {
    dispatch(openConfirm({
      title: 'Delete this schedule entry?', message: 'Students will no longer see this paper in the public examination schedule.', confirmLabel: 'Delete Schedule', tone: 'danger',
      onConfirm: async () => {
        try { await examsApi.deleteSchedule(schedule._id); toast.success('Schedule deleted'); refetch(); }
        catch (err) { toast.error(getErrorMessage(err)); }
      },
    }));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Examination</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-ink sm:text-3xl">Examination Schedules</h1>
          <p className="mt-1 text-sm text-ink-light">Publish date, time and duration for each paper. Schedules appear on the public Examinations page.</p>
        </div>
        {canWrite && <Button icon={Plus} onClick={() => { setEditing(null); setModalOpen(true); }}>Add Schedule</Button>}
      </div>

      <div className="card overflow-hidden">
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-2 lg:grid-cols-4">
          <Select aria-label="Filter by session" value={filters.examSession} onChange={(e) => setFilter('examSession', e.target.value)} placeholder="All sessions" options={sessions.map((s) => ({ value: s._id, label: `${s.name} (${s.code})` }))} />
          <Select aria-label="Filter by course" value={filters.course} onChange={(e) => setFilter('course', e.target.value)} placeholder="All courses" options={courses.map((c) => ({ value: c._id, label: c.name }))} />
          <Select aria-label="Filter by term" value={filters.term} onChange={(e) => setFilter('term', e.target.value)} placeholder="All terms" options={Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: `Term ${i + 1}` }))} />
          <Select aria-label="Filter by centre" value={filters.centre} onChange={(e) => setFilter('centre', e.target.value)} placeholder="All centres" options={centres.map((c) => ({ value: c._id, label: c.name }))} />
        </div>

        {loading && !data && <div className="flex justify-center py-16"><Spinner className="h-8 w-8" label="Loading schedules…" /></div>}
        {error && !data && <ErrorState message="Could not load examination schedules." onRetry={refetch} />}
        {!loading && !error && schedules.length === 0 && (
          <EmptyState icon={CalendarClock} title="No schedule entries" description={Object.values(filters).some(Boolean) ? 'No papers match the selected filters.' : 'Add examination dates for your sessions so students know when each paper is held.'} action={canWrite ? <Button icon={Plus} onClick={() => { setEditing(null); setModalOpen(true); }}>Add Schedule</Button> : null} />
        )}

        {schedules.length > 0 && (
          <>
            <div className="table-wrap">
              <table className="table min-w-[1000px]">
                <thead><tr><th>Date & Time</th><th>Session</th><th>Course / Term</th><th>Paper</th><th>Centre</th><th>Duration</th><th className="text-right">Actions</th></tr></thead>
                <tbody>
                  {schedules.map((s) => (
                    <tr key={s._id}>
                      <td className="whitespace-nowrap">
                        <p className="font-semibold text-ink">{formatDate(s.examDate)}</p>
                        <p className="text-xs text-ink-muted"><Clock className="mr-1 inline h-3 w-3" />{s.startTime}</p>
                      </td>
                      <td><p className="max-w-[200px] truncate text-ink-light">{s.examSession?.name || '—'}</p><p className="font-mono text-[11px] text-ink-muted">{s.examSession?.code}</p></td>
                      <td><p className="max-w-[200px] truncate text-ink-light">{s.course?.name || '—'}</p><span className="badge mt-1 bg-cream-200 text-ink-light">{s.course?.structure === 'year' ? 'Year' : 'Sem'} {s.term}</span></td>
                      <td><p className="font-semibold text-ink">{s.subject?.name || '—'}</p><p className="font-mono text-[11px] text-ink-muted">{s.subject?.code}</p></td>
                      <td className="text-ink-light">{s.centre ? <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5 text-gold-600" />{s.centre.name}</span> : <span className="text-ink-muted">All centres</span>}</td>
                      <td className="whitespace-nowrap text-ink-light">{s.durationMinutes} min</td>
                      <td>
                        <div className="flex items-center justify-end gap-1">
                          {canWrite && (
                            <>
                              <button type="button" className="btn-icon" title="Edit schedule" onClick={() => { setEditing(s); setModalOpen(true); }}><Pencil className="h-4 w-4" /></button>
                              <button type="button" className="btn-icon hover:bg-red-50 hover:text-red-600" title="Delete schedule" onClick={() => handleDelete(s)}><Trash2 className="h-4 w-4" /></button>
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

      <ScheduleModal open={modalOpen} onClose={() => setModalOpen(false)} editing={editing} sessions={sessions} courses={courses} centres={centres} onSaved={refetch} />
      <ConfirmDialogHost />
    </div>
  );
}
