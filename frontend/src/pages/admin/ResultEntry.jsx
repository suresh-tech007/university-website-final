import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft, CheckCircle2, ClipboardList, Info, Lock, Save, Search, UserRound, X, AlertTriangle, Send,
} from 'lucide-react';
import { resultsApi, studentsApi, examsApi } from '../../services/endpoints.js';
import { useQuery, useDebounce } from '../../hooks/useQuery.js';
import { Button, Input, Select, Textarea, EmptyState, ErrorState, Spinner, Avatar } from '../../components/ui/index.jsx';
import { formatDate, getErrorMessage } from '../../utils/format.js';
import { STATUS_BADGE } from '../../utils/constants.js';
import { computeSubject, computeOverall, DEFAULT_GRADE_SCALE } from '../../utils/grades.js';

const blankRow = (subject) => ({
  subjectId: subject._id, code: subject.code, name: subject.name, maxMarks: subject.maxMarks, minMarks: subject.minMarks,
  internalMax: subject.internalMax || 0, externalMax: subject.externalMax || 0,
  internalMarks: '', externalMarks: '', obtainedMarks: '', absent: false, withheld: false,
});

const rowFromExisting = (subject, existingSubject) => {
  const base = blankRow(subject);
  if (!existingSubject) return base;
  return {
    ...base,
    internalMarks: existingSubject.internalMarks ?? '',
    externalMarks: existingSubject.externalMarks ?? '',
    obtainedMarks: existingSubject.status === 'ABSENT' ? '' : (existingSubject.obtainedMarks ?? ''),
    absent: existingSubject.status === 'ABSENT',
    withheld: existingSubject.status === 'WITHHELD',
  };
};

function StudentPicker({ value, onSelect }) {
  const [term, setTerm] = useState('');
  const debounced = useDebounce(term, 350);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  const fetcher = useCallback(
    () => studentsApi.list({ search: debounced || undefined, limit: 8, status: 'active' }),
    [debounced]
  );
  const { data, loading } = useQuery(fetcher, [debounced]);
  const students = data?.students || [];

  useEffect(() => {
    const onDoc = (e) => { if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  return (
    <div ref={wrapRef} className="relative">
      <label className="label" htmlFor="student-search">Student <span className="text-maroon-600">*</span></label>
      {value ? (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-maroon-200 bg-maroon-50/60 px-3 py-2.5">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar name={value.fullName} src={value.photo?.url} size="sm" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">{value.fullName}</p>
              <p className="truncate text-xs text-ink-muted"><span className="font-mono">{value.enrollmentNo}</span> · {value.course?.name || '—'}</p>
            </div>
          </div>
          <button type="button" className="btn-icon shrink-0" onClick={() => onSelect(null)} aria-label="Change student"><X className="h-4 w-4" /></button>
        </div>
      ) : (
        <>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              id="student-search" className="input pl-9" placeholder="Search student by name or enrollment number…"
              value={term} onChange={(e) => { setTerm(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} autoComplete="off"
            />
          </div>
          {open && (
            <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border border-line bg-white shadow-xl">
              {loading && <p className="px-4 py-3 text-sm text-ink-muted">Searching…</p>}
              {!loading && students.length === 0 && <p className="px-4 py-3 text-sm text-ink-muted">No active students found{debounced ? ` for “${debounced}”` : ''}.</p>}
              {!loading && students.map((s) => (
                <button
                  key={s._id} type="button"
                  className="flex w-full items-center gap-3 border-b border-line/60 px-3 py-2.5 text-left last:border-0 hover:bg-cream-100"
                  onClick={() => { onSelect(s); setOpen(false); setTerm(''); }}
                >
                  <Avatar name={s.fullName} src={s.photo?.url} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">{s.fullName}</span>
                    <span className="block truncate text-xs text-ink-muted"><span className="font-mono">{s.enrollmentNo}</span> · {s.course?.name} · {s.centre?.name}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function ResultEntry() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editId = searchParams.get('edit');

  const [student, setStudent] = useState(null);
  const [studentId, setStudentId] = useState(searchParams.get('studentId') || '');
  const [sessionId, setSessionId] = useState(searchParams.get('sessionId') || '');
  const [term, setTerm] = useState(searchParams.get('term') || '');
  const [rows, setRows] = useState([]);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [initialisedKey, setInitialisedKey] = useState('');
  const [editLoading, setEditLoading] = useState(Boolean(editId));

  const sessionsFetcher = useCallback(() => examsApi.sessions({ limit: 100 }), []);
  const { data: sessionsData } = useQuery(sessionsFetcher, []);
  const sessions = sessionsData?.sessions || [];

  /* Prefill when editing an existing sheet */
  useEffect(() => {
    if (!editId) return undefined;
    let cancelled = false;
    setEditLoading(true);
    resultsApi.get(editId)
      .then((result) => {
        if (cancelled || !result) return;
        setStudentId(result.student);
        setSessionId(result.examSession);
        setTerm(String(result.term));
        return studentsApi.get(result.student).then((detail) => { if (!cancelled) setStudent(detail.student); });
      })
      .catch((err) => { if (!cancelled) toast.error(getErrorMessage(err, 'Could not load the result to edit')); })
      .finally(() => { if (!cancelled) setEditLoading(false); });
    return () => { cancelled = true; };
  }, [editId]);

  const canLoad = Boolean(studentId && sessionId && term);
  const contextFetcher = useCallback(
    () => (canLoad ? resultsApi.entryContext({ studentId, examSessionId: sessionId, term }) : Promise.resolve(null)),
    [canLoad, studentId, sessionId, term]
  );
  const { data: context, loading: contextLoading, error: contextError, refetch } = useQuery(contextFetcher, [canLoad, studentId, sessionId, term]);

  /* Hydrate rows when the context for a new selection arrives */
  useEffect(() => {
    if (!context) return;
    const key = `${studentId}::${sessionId}::${term}`;
    if (key === initialisedKey) return;
    const existingByCode = new Map((context.existing?.subjects || []).map((s) => [s.subjectCode, s]));
    setRows((context.subjects || []).map((subject) => rowFromExisting(subject, existingByCode.get(subject.code))));
    setNote('');
    setInitialisedKey(key);
    if (!student && context.student) setStudent(context.student);
  }, [context, studentId, sessionId, term, initialisedKey, student]);

  const locked = Boolean(context?.existing?.isPublished);
  const existing = context?.existing || null;
  const course = context?.student?.course || student?.course;
  const termCount = course?.totalTerms || 12;

  const updateRow = (index, field, value) => {
    setRows((list) => list.map((r, i) => {
      if (i !== index) return r;
      const next = { ...r, [field]: value };
      if (field === 'absent' && value) { next.internalMarks = ''; next.externalMarks = ''; next.obtainedMarks = ''; }
      if (field === 'absent' && !value) { next.withheld = false; }
      return next;
    }));
  };

  const hasSplit = (r) => r.internalMax > 0 || r.externalMax > 0;

  /* Live preview computed with the same rules as the server (server is authoritative). */
  const computed = useMemo(() => rows.map((r) => ({
    ...r,
    split: hasSplit(r),
    ...computeSubject({
      internalMarks: r.internalMarks, externalMarks: r.externalMarks, obtainedMarks: r.obtainedMarks,
      maxMarks: r.maxMarks, minMarks: r.minMarks, internalMax: r.internalMax, externalMax: r.externalMax,
      absent: r.absent, withheld: r.withheld,
    }, DEFAULT_GRADE_SCALE),
  })), [rows]);
  const overall = useMemo(() => computeOverall(computed, DEFAULT_GRADE_SCALE), [computed]);
  const enteredTotal = overall.totalObtained;
  const totalMax = overall.totalMax;

  const buildPayload = () => rows.map((r) => {
    const base = { subjectId: r.subjectId, absent: Boolean(r.absent), withheld: Boolean(r.withheld) };
    if (r.absent) return { ...base, obtainedMarks: 0, ...(hasSplit(r) ? { internalMarks: 0, externalMarks: 0 } : {}) };
    if (hasSplit(r)) {
      const internal = r.internalMarks === '' ? 0 : Number(r.internalMarks);
      const external = r.externalMarks === '' ? 0 : Number(r.externalMarks);
      return { ...base, internalMarks: internal, externalMarks: external, obtainedMarks: internal + external };
    }
    return { ...base, obtainedMarks: r.obtainedMarks === '' ? '' : Number(r.obtainedMarks) };
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!rows.length) { toast.error('No subjects available for this course and term'); return; }
    const invalid = rows.find((r) => {
      if (r.absent || r.withheld) return false;
      if (hasSplit(r)) {
        if (r.internalMarks === '' && r.externalMarks === '') return true;
        if (Number(r.internalMarks || 0) > r.internalMax || Number(r.externalMarks || 0) > r.externalMax) return true;
        return false;
      }
      if (r.obtainedMarks === '') return true;
      const n = Number(r.obtainedMarks);
      return !Number.isFinite(n) || n < 0 || n > r.maxMarks;
    });
    if (invalid) { toast.error(`Enter valid marks for ${invalid.code} — ${invalid.name}`); return; }
    setSaving(true);
    try {
      const res = await resultsApi.saveEntry({ studentId, examSessionId: sessionId, term: Number(term), subjects: buildPayload(), note: note.trim() });
      toast.success(res.message || 'Result saved successfully');
      const savedId = res.data?.result?._id;
      if (savedId) navigate(`/admin/results/${savedId}`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not save result'));
    } finally { setSaving(false); }
  };

  const changeStudent = (picked) => {
    setStudent(picked);
    setStudentId(picked?._id || '');
    setTerm('');
    setRows([]);
    setInitialisedKey('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/admin/results" className="inline-flex items-center gap-1.5 text-sm font-semibold text-maroon-700 hover:text-maroon-900"><ArrowLeft className="h-4 w-4" />Back to results</Link>
          <h1 className="mt-2 font-display text-2xl font-bold text-ink sm:text-3xl">Manual Result Entry</h1>
          <p className="mt-1 text-sm text-ink-light">Select the student, examination session and term. Marks are validated, totals, percentage, grade and pass status are computed automatically.</p>
        </div>
      </div>

      {/* Selection card */}
      <div className="card p-5">
        <div className="grid gap-4 lg:grid-cols-3">
          <StudentPicker value={student || context?.student || null} onSelect={changeStudent} />
          <Select
            label="Examination Session" required value={sessionId}
            onChange={(e) => { setSessionId(e.target.value); setRows([]); setInitialisedKey(''); }}
            placeholder={sessions.length ? 'Select session' : 'No examination sessions yet'}
            options={sessions.map((s) => ({ value: s._id, label: `${s.name} (${s.code})` }))}
            disabled={Boolean(editId)}
          />
          <Select
            label={course?.structure === 'year' ? 'Year' : 'Semester'} required value={term}
            onChange={(e) => { setTerm(e.target.value); setRows([]); setInitialisedKey(''); }}
            placeholder={studentId || student ? 'Select term' : 'Select a student first'}
            options={Array.from({ length: termCount }, (_, i) => ({ value: i + 1, label: `${course?.structure === 'year' ? 'Year' : 'Semester'} ${i + 1}` }))}
            disabled={!studentId || Boolean(editId)}
            hint={course ? `${course.name} has ${termCount} ${course.structure === 'year' ? 'year(s)' : 'semester(s)'}.` : undefined}
          />
        </div>
      </div>

      {editLoading && <div className="card flex justify-center py-12"><Spinner label="Loading result…" /></div>}

      {canLoad && !editLoading && contextLoading && !context && (
        <div className="card flex justify-center py-16"><Spinner className="h-8 w-8" label="Preparing entry sheet…" /></div>
      )}

      {canLoad && contextError && (
        <div className="card"><ErrorState message={getErrorMessage(contextError, 'Could not load the result entry context.')} onRetry={refetch} /></div>
      )}

      {!canLoad && !editLoading && (
        <div className="card">
          <EmptyState
            icon={ClipboardList} title="Choose a student, session and term"
            description="The subject list for the student's course and term will load here. If a result already exists for the selection it will be opened for editing (unless published)."
          />
        </div>
      )}

      {context && !contextLoading && (
        <>
          {/* Student / session summary */}
          <div className="card overflow-hidden">
            <div className="flex flex-col gap-4 bg-gradient-to-r from-maroon-900 to-maroon-800 p-5 text-cream-100 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-3.5">
                <Avatar name={context.student.fullName} src={context.student.photo?.url} size="lg" className="border-2 border-gold-400/60 bg-white/10" />
                <div className="min-w-0">
                  <p className="truncate font-display text-xl font-bold text-white">{context.student.fullName}</p>
                  <p className="mt-0.5 text-xs text-cream-100/80"><span className="font-mono font-semibold text-gold-300">{context.student.enrollmentNo}</span> · {context.student.course?.name}</p>
                  <p className="mt-0.5 text-xs text-cream-100/70">{context.student.centre?.name} · {context.session.name} · <span className="font-semibold text-white">{context.termLabel}</span></p>
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {existing && (
                  existing.isPublished
                    ? <span className="badge bg-emerald-500/20 px-3 py-1 text-emerald-100"><Lock className="h-3.5 w-3.5" />Published — locked</span>
                    : <span className="badge bg-amber-400/20 px-3 py-1 text-amber-100"><Info className="h-3.5 w-3.5" />Editing existing draft</span>
                )}
                {existing && <Link to={`/admin/results/${existing._id}`} className="btn-gold btn-sm">View Result</Link>}
              </div>
            </div>

            {locked && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-5 py-3 text-xs text-amber-900">
                <span className="flex items-center gap-2"><Lock className="h-4 w-4 shrink-0" />This result is published and cannot be edited. Unpublish it from the result page to make changes; all edits are tracked in revision history.</span>
                <Link to={`/admin/results/${existing._id}`} className="font-bold underline underline-offset-2">Open result</Link>
              </div>
            )}

            {context.subjects.length === 0 ? (
              <EmptyState
                icon={ClipboardList} title="No subjects configured for this term"
                description={`${context.student.course?.name} — ${context.termLabel} has no active subjects. Ask an administrator to add subjects under Examinations → Subjects, or use bulk import if the subjects exist for another term.`}
                action={<Link to="/admin/subjects" className="btn-outline btn-sm">Manage Subjects</Link>}
              />
            ) : (
              <form onSubmit={handleSubmit}>
                <div className="table-wrap">
                  <table className="table min-w-[1060px]">
                    <thead>
                      <tr>
                        <th className="w-12">#</th>
                        <th>Subject</th>
                        <th className="text-center">Max / Min</th>
                        <th className="text-center">Internal</th>
                        <th className="text-center">External</th>
                        <th className="text-center">Marks Obtained</th>
                        <th className="text-center">Grade</th>
                        <th className="text-center">Status</th>
                        <th className="text-center">Absent</th>
                        <th className="text-center">Withheld</th>
                      </tr>
                    </thead>
                    <tbody>
                      {computed.map((r, i) => {
                        const split = r.split;
                        const disabled = locked || r.absent || r.withheld;
                        const rowTotal = r.total;
                        const pending = r.status === 'PENDING';
                        const failed = !disabled && !pending && r.status === 'FAIL';
                        return (
                          <tr key={r.subjectId} className={r.absent || r.withheld ? 'bg-cream-50' : undefined}>
                            <td className="text-xs text-ink-muted">{i + 1}</td>
                            <td>
                              <p className="font-semibold text-ink">{r.name}</p>
                              <p className="font-mono text-[11px] text-ink-muted">{r.code}</p>
                            </td>
                            <td className="whitespace-nowrap text-center text-xs text-ink-light"><span className="font-semibold text-ink">{r.maxMarks}</span> / {r.minMarks}</td>
                            <td className="text-center">
                              {split && r.internalMax > 0 ? (
                                <input type="number" step="0.01" min="0" max={r.internalMax} disabled={disabled} value={r.internalMarks}
                                  onChange={(e) => updateRow(i, 'internalMarks', e.target.value)} placeholder={`/ ${r.internalMax}`}
                                  className="input h-9 w-24 text-center" aria-label={`${r.code} internal marks`} />
                              ) : <span className="text-ink-muted">—</span>}
                            </td>
                            <td className="text-center">
                              {split && r.externalMax > 0 ? (
                                <input type="number" step="0.01" min="0" max={r.externalMax} disabled={disabled} value={r.externalMarks}
                                  onChange={(e) => updateRow(i, 'externalMarks', e.target.value)} placeholder={`/ ${r.externalMax}`}
                                  className="input h-9 w-24 text-center" aria-label={`${r.code} external marks`} />
                              ) : <span className="text-ink-muted">—</span>}
                            </td>
                            <td className="text-center">
                              {split ? (
                                <span className={`inline-flex min-w-[64px] items-center justify-center rounded-md px-2 py-1 font-mono text-sm font-semibold ${failed ? 'bg-red-50 text-red-700' : 'bg-cream-100 text-ink'}`}>
                                  {(r.absent || r.withheld) ? '—' : rowTotal}
                                </span>
                              ) : (
                                <input type="number" step="0.01" min="0" max={r.maxMarks} disabled={disabled} value={r.obtainedMarks}
                                  onChange={(e) => updateRow(i, 'obtainedMarks', e.target.value)} placeholder={`/ ${r.maxMarks}`}
                                  className={`input h-9 w-28 text-center font-mono font-semibold ${failed ? 'border-red-300 text-red-700' : ''}`} aria-label={`${r.code} obtained marks`} />
                              )}
                              {failed && <p className="mt-1 text-[10px] font-semibold text-red-600">Below pass marks ({r.minMarks})</p>}
                            </td>
                            <td className="text-center">
                              {pending ? <span className="text-xs text-ink-muted">—</span> : <span className={`badge ${r.status === 'PASS' ? 'bg-emerald-50 text-emerald-700' : r.status === 'FAIL' ? 'bg-red-50 text-red-700' : 'bg-slate-100 text-slate-600'}`}>{r.grade || '—'}</span>}
                            </td>
                            <td className="text-center">
                              {pending
                                ? <span className="badge bg-slate-100 text-slate-500">Pending</span>
                                : <span className={`badge ${STATUS_BADGE[r.status] || 'bg-slate-100 text-slate-600'}`}>{r.status}</span>}
                            </td>
                            <td className="text-center">
                              <input type="checkbox" checked={r.absent} disabled={locked} onChange={(e) => updateRow(i, 'absent', e.target.checked)} className="h-4 w-4 rounded border-line accent-maroon-700" aria-label={`${r.code} absent`} />
                            </td>
                            <td className="text-center">
                              <input type="checkbox" checked={r.withheld} disabled={locked || r.absent} onChange={(e) => updateRow(i, 'withheld', e.target.checked)} className="h-4 w-4 rounded border-line accent-purple-700" aria-label={`${r.code} withheld`} />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="bg-cream-50">
                        <td colSpan={5} className="px-4 py-3 text-right text-xs font-bold uppercase tracking-wider text-ink-light">Live total · {Number(overall.percentage || 0).toFixed(2)}% · server recalculates on save</td>
                        <td className="px-4 py-3 text-center font-mono text-sm font-bold text-ink">{enteredTotal} / {totalMax}</td>
                        <td className="px-4 py-3 text-center font-semibold text-gold-700">{overall.status === 'DRAFT' ? '—' : overall.grade}</td>
                        <td className="px-4 py-3 text-center">
                          {overall.status === 'DRAFT'
                            ? <span className="badge bg-slate-100 text-slate-500">Pending</span>
                            : <span className={`badge ${STATUS_BADGE[overall.status] || 'bg-slate-100 text-slate-600'}`}>{overall.status}</span>}
                        </td>
                        <td colSpan={2} />
                      </tr>
                    </tfoot>
                  </table>
                </div>

                <div className="space-y-4 border-t border-line p-5">
                  {existing && (
                    <div className="flex flex-wrap gap-x-6 gap-y-2 rounded-lg bg-cream-50 px-4 py-3 text-xs text-ink-light">
                      <span>Current saved total: <strong className="text-ink">{existing.totalObtained} / {existing.totalMax}</strong></span>
                      <span>Percentage: <strong className="text-ink">{Number(existing.percentage || 0).toFixed(2)}%</strong></span>
                      <span>Grade: <strong className="text-ink">{existing.grade}</strong></span>
                      <span>Status: <span className={`badge ${STATUS_BADGE[existing.status] || ''}`}>{existing.status}</span></span>
                      <span>Last updated: {formatDate(existing.updatedAt)}</span>
                    </div>
                  )}
                  <Textarea label="Entry note (optional)" rows={2} value={note} onChange={(e) => setNote(e.target.value)} disabled={locked} placeholder="Reason for change / correction reference — stored in the revision history" />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="flex items-start gap-1.5 text-xs text-ink-muted"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-600" /><span>Saving keeps the sheet as an <strong>unpublished, unverified draft</strong>. Open the result page to verify it against the approved examination records and publish it. Published results are corrected only through Result Corrections.</span></p>
                    <div className="flex gap-2">
                      <Link to="/admin/results" className="btn-outline">Cancel</Link>
                      <Button type="submit" icon={existing ? Save : Send} loading={saving} disabled={locked || rows.length === 0}>{existing ? 'Update Draft' : 'Save as Draft'}</Button>
                    </div>
                  </div>
                </div>
              </form>
            )}
          </div>
        </>
      )}
    </div>
  );
}
