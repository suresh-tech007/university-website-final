import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft, BadgeCheck, Clock, ClipboardList, FileSpreadsheet, Info, Lock, RefreshCw, Save, Upload, Zap, AlertTriangle, Users, Eye,
} from 'lucide-react';
import { resultsApi, examsApi, coursesApi, centresApi } from '../../services/endpoints.js';
import { useQuery } from '../../hooks/useQuery.js';
import { Button, Select, EmptyState, ErrorState, Spinner, Avatar, Textarea } from '../../components/ui/index.jsx';
import ResultImportModal from '../../components/admin/ResultImportModal.jsx';
import { computeSubject, computeOverall, DEFAULT_GRADE_SCALE } from '../../utils/grades.js';
import { STATUS_BADGE } from '../../utils/constants.js';
import { getErrorMessage, triggerBlobDownload } from '../../utils/format.js';

const hasSplit = (subject) => (subject.internalMax || 0) > 0 || (subject.externalMax || 0) > 0;

const blankCell = () => ({ internalMarks: '', externalMarks: '', obtainedMarks: '', absent: false, withheld: false });

/** Builds the editable grid state from the quick-context response. */
function buildEntries(context) {
  const out = {};
  for (const student of context.students || []) {
    const existingByCode = new Map((student.existing?.subjects || []).map((s) => [s.subjectCode, s]));
    out[student._id] = {};
    for (const subject of context.subjects || []) {
      const ex = existingByCode.get(subject.code);
      if (!ex) { out[student._id][subject._id] = blankCell(); continue; }
      out[student._id][subject._id] = {
        internalMarks: ex.internalMarks ?? '',
        externalMarks: ex.externalMarks ?? '',
        obtainedMarks: ex.status === 'ABSENT' || ex.status === 'WITHHELD' ? '' : (ex.obtainedMarks ?? ''),
        absent: ex.status === 'ABSENT',
        withheld: ex.status === 'WITHHELD',
      };
    }
  }
  return out;
}

const isBlankCell = (cell) => !cell.absent && !cell.withheld && cell.internalMarks === '' && cell.externalMarks === '' && cell.obtainedMarks === '';

export default function QuickResultEntry() {
  const [sessionId, setSessionId] = useState('');
  const [courseId, setCourseId] = useState('');
  const [term, setTerm] = useState('');
  const [centreId, setCentreId] = useState('');
  const [entries, setEntries] = useState({});
  const [selected, setSelected] = useState([]);
  const [dirty, setDirty] = useState({});
  const [note, setNote] = useState('');
  const [issues, setIssues] = useState([]);
  const [saving, setSaving] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const sessionsFetcher = useCallback(() => examsApi.sessions({ limit: 100 }), []);
  const { data: sessionsData } = useQuery(sessionsFetcher, []);
  const sessions = sessionsData?.sessions || [];
  const coursesFetcher = useCallback(() => coursesApi.list({ limit: 100 }), []);
  const { data: coursesData } = useQuery(coursesFetcher, []);
  const courses = coursesData?.courses || [];
  const centresFetcher = useCallback(() => centresApi.list({ limit: 100 }), []);
  const { data: centresData } = useQuery(centresFetcher, []);
  const centres = centresData?.centres || [];
  const course = courses.find((c) => c._id === courseId);

  const ready = Boolean(sessionId && courseId && term);
  const ctxFetcher = useCallback(
    () => (ready ? resultsApi.quickContext({ examSessionId: sessionId, courseId, term, ...(centreId ? { centreId } : {}) }) : Promise.resolve(null)),
    [ready, sessionId, courseId, term, centreId]
  );
  const { data: context, loading: ctxLoading, error: ctxError, refetch } = useQuery(ctxFetcher, [ready, sessionId, courseId, term, centreId]);

  /* Hydrate grid whenever a new class context arrives */
  useEffect(() => {
    if (!context) return;
    const nextEntries = buildEntries(context);
    setEntries(nextEntries);
    const pending = (context.students || []).filter((s) => !s.existing?.isPublished).map((s) => s._id);
    setSelected(pending);
    setDirty({});
    setIssues([]);
    setNote('');
  }, [context]);

  const subjects = context?.subjects || [];
  const students = context?.students || [];

  /* Live computed rows per student */
  const computed = useMemo(() => {
    const out = {};
    for (const student of students) {
      const cells = entries[student._id] || {};
      const rows = subjects.map((subject) => {
        const cell = cells[subject._id] || blankCell();
        const split = hasSplit(subject);
        const computedRow = computeSubject({
          internalMarks: cell.internalMarks, externalMarks: cell.externalMarks, obtainedMarks: cell.obtainedMarks,
          maxMarks: subject.maxMarks, minMarks: subject.minMarks,
          internalMax: subject.internalMax || 0, externalMax: subject.externalMax || 0,
          absent: cell.absent, withheld: cell.withheld,
        }, DEFAULT_GRADE_SCALE);
        return {
          subject, cell, split,
          maxMarks: subject.maxMarks, minMarks: subject.minMarks,
          ...computedRow,
        };
      });
      const overall = computeOverall(rows, DEFAULT_GRADE_SCALE);
      const complete = rows.length > 0 && rows.every((r) => r.status !== 'PENDING');
      out[student._id] = { rows, overall, complete };
    }
    return out;
  }, [entries, students, subjects]);

  const updateCell = (studentId, subjectId, field, value) => {
    setEntries((prev) => {
      const studentCells = { ...(prev[studentId] || {}) };
      const cell = { ...(studentCells[subjectId] || blankCell()), [field]: value };
      if (field === 'absent' && value) { cell.withheld = false; cell.internalMarks = ''; cell.externalMarks = ''; cell.obtainedMarks = ''; }
      if (field === 'withheld' && value) { cell.absent = false; cell.internalMarks = ''; cell.externalMarks = ''; cell.obtainedMarks = ''; }
      studentCells[subjectId] = cell;
      return { ...prev, [studentId]: studentCells };
    });
    setDirty((prev) => ({ ...prev, [studentId]: true }));
    setIssues([]);
  };

  const selectableStudents = students.filter((s) => !s.existing?.isPublished);
  const allSelected = selectableStudents.length > 0 && selectableStudents.every((s) => selected.includes(s._id));

  const toggleStudent = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const toggleAll = () => setSelected(allSelected ? [] : selectableStudents.map((s) => s._id));

  // Students to submit: edited rows, plus brand-new sheets that already have marks entered.
  // Untouched existing drafts are not re-saved so their revision history stays clean.
  const selectedWithData = selected.filter((id) => {
    if (dirty[id]) return true;
    const student = students.find((s) => s._id === id);
    if (student?.existing) return false;
    return subjects.some((sub) => !isBlankCell(entries[id]?.[sub._id] || blankCell()));
  });

  /* Validate the students that will be saved; returns { payloadEntries, problems } */
  const buildSubmission = () => {
    const problems = [];
    const payloadEntries = [];
    for (const student of students) {
      const id = student._id;
      if (!selected.includes(id) || !selectedWithData.includes(id)) continue;
      const cells = entries[id] || {};
      const subjectPayload = [];
      let studentOk = true;
      for (const subject of subjects) {
        const cell = cells[subject._id] || blankCell();
        const split = hasSplit(subject);
        const base = { subjectId: subject._id, absent: Boolean(cell.absent), withheld: Boolean(cell.withheld) };
        if (cell.absent || cell.withheld) {
          subjectPayload.push({ ...base, obtainedMarks: 0, ...(split ? { internalMarks: 0, externalMarks: 0 } : {}) });
          continue;
        }
        if (split) {
          const iBlank = cell.internalMarks === '';
          const eBlank = cell.externalMarks === '';
          if (iBlank && eBlank) {
            problems.push(`${student.enrollmentNo} · ${subject.code}: enter internal / external marks (or mark Absent / Withheld)`);
            studentOk = false; continue;
          }
          const internal = iBlank ? 0 : Number(cell.internalMarks);
          const external = eBlank ? 0 : Number(cell.externalMarks);
          if (!Number.isFinite(internal) || !Number.isFinite(external)) {
            problems.push(`${student.enrollmentNo} · ${subject.code}: marks must be numbers`);
            studentOk = false; continue;
          }
          if (internal < 0 || external < 0) {
            problems.push(`${student.enrollmentNo} · ${subject.code}: marks cannot be negative`);
            studentOk = false; continue;
          }
          if (internal > (subject.internalMax || 0)) {
            problems.push(`${student.enrollmentNo} · ${subject.code}: internal marks cannot exceed ${subject.internalMax}`);
            studentOk = false; continue;
          }
          if (external > (subject.externalMax || 0)) {
            problems.push(`${student.enrollmentNo} · ${subject.code}: external marks cannot exceed ${subject.externalMax}`);
            studentOk = false; continue;
          }
          subjectPayload.push({ ...base, internalMarks: internal, externalMarks: external, obtainedMarks: internal + external });
        } else {
          if (cell.obtainedMarks === '') {
            problems.push(`${student.enrollmentNo} · ${subject.code}: enter obtained marks (or mark Absent / Withheld)`);
            studentOk = false; continue;
          }
          const obtained = Number(cell.obtainedMarks);
          if (!Number.isFinite(obtained) || obtained < 0 || obtained > subject.maxMarks) {
            problems.push(`${student.enrollmentNo} · ${subject.code}: marks must be between 0 and ${subject.maxMarks}`);
            studentOk = false; continue;
          }
          subjectPayload.push({ ...base, obtainedMarks: obtained });
        }
      }
      if (studentOk && subjectPayload.length === subjects.length) {
        payloadEntries.push({ studentId: id, examSessionId: sessionId, term: Number(term), subjects: subjectPayload });
      }
    }
    return { payloadEntries, problems };
  };

  const handleSave = async () => {
    if (!selected.length) { toast.error('Select at least one student'); return; }
    const { payloadEntries, problems } = buildSubmission();
    if (problems.length) {
      setIssues(problems);
      toast.error(`${problems.length} problem(s) found — nothing was saved. Fix the highlighted entries.`);
      return;
    }
    if (!payloadEntries.length) { toast.error('No changes to save. Enter marks for the selected students first.'); return; }
    setSaving(true);
    setIssues([]);
    try {
      const res = await resultsApi.bulkSave({ entries: payloadEntries, note: note.trim() || 'Quick result entry' });
      toast.success(res.message || 'Drafts saved');
      setNote('');
      refetch();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not save the entries'));
    } finally { setSaving(false); }
  };

  const handleTemplate = async () => {
    setDownloading(true);
    try {
      const res = await resultsApi.downloadEntryTemplate({ examSessionId: sessionId, courseId, term, ...(centreId ? { centreId } : {}) });
      triggerBlobDownload(res.data, `marks-entry-${course?.code || 'class'}-term${term}.xlsx`);
      toast.success('Marks entry template downloaded');
    } catch (err) { toast.error(getErrorMessage(err, 'Could not download the template')); }
    finally { setDownloading(false); }
  };

  const classStats = useMemo(() => {
    const chosen = selected.map((id) => computed[id]).filter(Boolean);
    const complete = chosen.filter((c) => c.complete);
    const pass = complete.filter((c) => c.overall.status === 'PASS').length;
    const backlog = complete.filter((c) => c.overall.status === 'BACKLOG').length;
    const fail = complete.filter((c) => c.overall.status === 'FAIL').length;
    return { chosen: chosen.length, complete: complete.length, pass, backlog, fail };
  }, [selected, computed]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link to="/admin/results" className="inline-flex items-center gap-1.5 text-sm font-semibold text-maroon-700 hover:text-maroon-900"><ArrowLeft className="h-4 w-4" />Back to results</Link>
          <h1 className="mt-2 flex items-center gap-2 font-display text-2xl font-bold text-ink sm:text-3xl"><Zap className="h-7 w-7 text-gold-600" />Quick Result Entry</h1>
          <p className="mt-1 max-w-3xl text-sm text-ink-light">Select an examination, course and term to load the whole class with its approved subject structure. Enter marks directly from the approved examination records (or download the pre-filled template and import it). Totals, percentage, grade and pass status are computed live. Nothing is saved until you click Save Drafts, and nothing is published from this page.</p>
        </div>
      </div>

      {/* Selection */}
      <div className="card p-5">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Select
            label="Examination Session" required value={sessionId}
            onChange={(e) => { setSessionId(e.target.value); }}
            placeholder={sessions.length ? 'Select examination session' : 'No examination sessions yet'}
            options={sessions.map((s) => ({ value: s._id, label: `${s.name} (${s.code})` }))}
          />
          <Select
            label="Course / Programme" required value={courseId}
            onChange={(e) => { setCourseId(e.target.value); setTerm(''); }}
            placeholder={courses.length ? 'Select course' : 'No courses yet'}
            options={courses.map((c) => ({ value: c._id, label: `${c.name} (${c.code})` }))}
          />
          <Select
            label={course?.structure === 'year' ? 'Year' : 'Semester'} required value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder={courseId ? 'Select term' : 'Select a course first'}
            options={Array.from({ length: course?.totalTerms || 12 }, (_, i) => ({ value: String(i + 1), label: `${course?.structure === 'year' ? 'Year' : 'Semester'} ${i + 1}` }))}
            disabled={!courseId}
          />
          <Select
            label="Study Centre (optional)" value={centreId} onChange={(e) => setCentreId(e.target.value)}
            placeholder="All centres" options={centres.map((c) => ({ value: c._id, label: `${c.name} (${c.code})` }))}
          />
        </div>
      </div>

      {!ready && (
        <div className="card">
          <EmptyState
            icon={ClipboardList} title="Choose an examination session, course and term"
            description="The class roster and the subjects configured for the selected course and term will load here. Existing draft results are opened for editing; published results are locked and must be corrected through the correction workflow."
          />
        </div>
      )}

      {ready && ctxLoading && !context && <div className="card flex justify-center py-16"><Spinner className="h-8 w-8" label="Loading class roster…" /></div>}
      {ready && ctxError && !context && <div className="card"><ErrorState message={getErrorMessage(ctxError, 'Could not load the class.')} onRetry={refetch} /></div>}

      {ready && context && (
        <>
          {/* Class summary bar */}
          <div className="card overflow-hidden">
            <div className="flex flex-col gap-4 bg-gradient-to-r from-maroon-900 to-maroon-800 p-5 text-cream-100 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                <p className="font-display text-xl font-bold text-white">{context.course.name} <span className="font-mono text-sm font-normal text-gold-300">({context.course.code})</span></p>
                <p className="mt-0.5 text-xs text-cream-100/80">{context.session.name} · {context.session.academicYear} · <span className="font-semibold text-white">{context.termLabel}</span>{centreId ? ` · ${centres.find((c) => c._id === centreId)?.name || ''}` : ''}</p>
                <p className="mt-1 text-xs text-cream-100/70">{students.length} student(s) · {subjects.length} subject(s) configured</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="gold" size="sm" icon={FileSpreadsheet} loading={downloading} onClick={handleTemplate} disabled={!subjects.length}>Download Marks Template</Button>
                <Button variant="outline" size="sm" icon={Upload} onClick={() => setImportOpen(true)} className="!border-white/30 !bg-white/10 !text-white hover:!bg-white/20">Import Filled File</Button>
                <Button variant="outline" size="sm" icon={RefreshCw} onClick={() => refetch()} className="!border-white/30 !bg-white/10 !text-white hover:!bg-white/20">Refresh</Button>
              </div>
            </div>

            {subjects.length === 0 ? (
              <EmptyState
                icon={ClipboardList} title="No subjects configured for this term"
                description={`${context.course.name} — ${context.termLabel} has no active subjects. Add subjects under Examinations → Subjects first.`}
                action={<Link to="/admin/subjects" className="btn-outline btn-sm">Manage Subjects</Link>}
              />
            ) : students.length === 0 ? (
              <EmptyState
                icon={Users} title="No active students in this class"
                description="No active students of this course match the selected centre filter. Adjust the selection above."
              />
            ) : (
              <>
                {/* Roster toolbar */}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-cream-50 px-4 py-3 text-xs">
                  <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-ink">
                    <input type="checkbox" checked={allSelected} onChange={toggleAll} className="h-4 w-4 rounded border-line accent-maroon-700" />
                    Select all editable ({selectableStudents.length})
                  </label>
                  <button type="button" className="font-semibold text-maroon-700 underline underline-offset-2 hover:text-maroon-900" onClick={() => setSelected(selectableStudents.filter((s) => !s.existing).map((s) => s._id))}>Select not yet entered</button>
                  <button type="button" className="font-semibold text-maroon-700 underline underline-offset-2 hover:text-maroon-900" onClick={() => setSelected(selectableStudents.filter((s) => s.existing && !s.existing.verified).map((s) => s._id))}>Select unverified drafts</button>
                  <button type="button" className="font-semibold text-maroon-700 underline underline-offset-2 hover:text-maroon-900" onClick={() => setSelected([])}>Clear</button>
                  <span className="ml-auto inline-flex flex-wrap items-center gap-x-4 gap-y-1 text-ink-light">
                    <span><strong className="text-ink">{selected.length}</strong> selected</span>
                    <span><strong className="text-ink">{selectedWithData.length}</strong> with changes</span>
                    <span>Complete: <strong className="text-ink">{classStats.complete}/{classStats.chosen}</strong></span>
                    <span className="text-emerald-700">Pass {classStats.pass}</span>
                    <span className="text-amber-700">Backlog {classStats.backlog}</span>
                    <span className="text-red-700">Fail {classStats.fail}</span>
                  </span>
                </div>

                {/* Entry matrix */}
                <div className="table-wrap">
                  <table className="table min-w-[1100px]">
                    <thead>
                      <tr>
                        <th className="w-10"><span className="sr-only">Select</span></th>
                        <th className="min-w-[210px]">Student</th>
                        {subjects.map((sub) => {
                          const split = hasSplit(sub);
                          return (
                            <th key={sub._id} className="min-w-[168px] text-center align-top">
                              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-maroon-700">{sub.code}</p>
                              <p className="mt-0.5 whitespace-normal text-[11px] font-semibold leading-tight text-ink">{sub.name}</p>
                              <p className="mt-0.5 text-[10px] font-normal text-ink-muted">Max {sub.maxMarks} · Min {sub.minMarks}</p>
                              {split && <p className="text-[10px] font-normal text-ink-muted">Int {sub.internalMax || 0} · Ext {sub.externalMax || 0}</p>}
                            </th>
                          );
                        })}
                        <th className="text-center">Total</th>
                        <th className="text-center">%</th>
                        <th className="text-center">Grade</th>
                        <th className="text-center">Status</th>
                        <th className="text-right">Sheet</th>
                      </tr>
                    </thead>
                    <tbody>
                      {students.map((student) => {
                        const existing = student.existing;
                        const isPublished = Boolean(existing?.isPublished);
                        const isSelected = selected.includes(student._id);
                        const result = computed[student._id];
                        const overall = result?.overall;
                        const cells = entries[student._id] || {};
                        return (
                          <tr key={student._id} className={`${isPublished ? 'bg-emerald-50/40' : !isSelected ? 'bg-cream-50/40' : ''} ${dirty[student._id] ? 'ring-1 ring-inset ring-gold-200' : ''}`}>
                            <td>
                              <input
                                type="checkbox" checked={isSelected} disabled={isPublished} onChange={() => toggleStudent(student._id)}
                                className="h-4 w-4 rounded border-line accent-maroon-700" aria-label={`Select ${student.fullName}`}
                              />
                            </td>
                            <td>
                              <div className="flex items-center gap-2.5">
                                <Avatar name={student.fullName} src={student.photo?.url} size="sm" />
                                <div className="min-w-0">
                                  <p className="max-w-[170px] truncate text-sm font-semibold text-ink">{student.fullName}</p>
                                  <p className="font-mono text-[11px] text-ink-muted">{student.enrollmentNo}</p>
                                  <p className="mt-0.5 flex flex-wrap gap-1">
                                    {isPublished && <span className="badge bg-emerald-50 text-emerald-700"><Lock className="h-3 w-3" />Published</span>}
                                    {existing && !isPublished && existing.verified && <span className="badge bg-emerald-50 text-emerald-700"><BadgeCheck className="h-3 w-3" />Verified draft</span>}
                                    {existing && !isPublished && !existing.verified && <span className="badge bg-amber-50 text-amber-800"><Clock className="h-3 w-3" />Draft</span>}
                                    {!existing && <span className="badge bg-slate-100 text-slate-600">Not entered</span>}
                                    {dirty[student._id] && <span className="badge bg-gold-50 text-gold-700">Unsaved</span>}
                                  </p>
                                </div>
                              </div>
                            </td>
                            {subjects.map((sub) => {
                              const split = hasSplit(sub);
                              const cell = cells[sub._id] || blankCell();
                              const disabled = !isSelected || isPublished;
                              const row = result?.rows.find((r) => r.subject._id === sub._id);
                              const invalid = !disabled && row && row.status === 'FAIL';
                              const pending = !disabled && row && row.status === 'PENDING';
                              return (
                                <td key={sub._id} className="align-middle">
                                  {split ? (
                                    <div className="flex items-center justify-center gap-1.5">
                                      {sub.internalMax > 0 && (
                                        <input
                                          type="number" step="0.01" min="0" max={sub.internalMax} disabled={disabled || cell.absent || cell.withheld}
                                          value={cell.internalMarks} onChange={(e) => updateCell(student._id, sub._id, 'internalMarks', e.target.value)}
                                          placeholder={`I/${sub.internalMax}`} aria-label={`${student.enrollmentNo} ${sub.code} internal marks`}
                                          className="input h-9 w-[68px] px-1.5 text-center font-mono text-sm"
                                        />
                                      )}
                                      {sub.externalMax > 0 && (
                                        <input
                                          type="number" step="0.01" min="0" max={sub.externalMax} disabled={disabled || cell.absent || cell.withheld}
                                          value={cell.externalMarks} onChange={(e) => updateCell(student._id, sub._id, 'externalMarks', e.target.value)}
                                          placeholder={`E/${sub.externalMax}`} aria-label={`${student.enrollmentNo} ${sub.code} external marks`}
                                          className="input h-9 w-[68px] px-1.5 text-center font-mono text-sm"
                                        />
                                      )}
                                    </div>
                                  ) : (
                                    <div className="flex justify-center">
                                      <input
                                        type="number" step="0.01" min="0" max={sub.maxMarks} disabled={disabled || cell.absent || cell.withheld}
                                        value={cell.obtainedMarks} onChange={(e) => updateCell(student._id, sub._id, 'obtainedMarks', e.target.value)}
                                        placeholder={`/ ${sub.maxMarks}`} aria-label={`${student.enrollmentNo} ${sub.code} obtained marks`}
                                        className="input h-9 w-[92px] px-2 text-center font-mono text-sm"
                                      />
                                    </div>
                                  )}
                                  <div className="mt-1.5 flex items-center justify-center gap-2.5 text-[10px] text-ink-muted">
                                    <label className="inline-flex items-center gap-1">
                                      <input type="checkbox" checked={cell.absent} disabled={disabled} onChange={(e) => updateCell(student._id, sub._id, 'absent', e.target.checked)} className="h-3 w-3 rounded border-line accent-maroon-700" />AB
                                    </label>
                                    <label className="inline-flex items-center gap-1">
                                      <input type="checkbox" checked={cell.withheld} disabled={disabled} onChange={(e) => updateCell(student._id, sub._id, 'withheld', e.target.checked)} className="h-3 w-3 rounded border-line accent-purple-700" />WH
                                    </label>
                                    {!disabled && (
                                      pending ? <span className="text-ink-muted">pending</span>
                                        : invalid ? <span className="font-semibold text-red-600">below {sub.minMarks}</span>
                                          : row && <span className={row.grade === 'F' ? 'font-semibold text-red-600' : 'font-semibold text-emerald-700'}>{row.grade}</span>
                                    )}
                                  </div>
                                </td>
                              );
                            })}
                            <td className="whitespace-nowrap text-center font-mono text-sm">
                              {overall ? <><span className="font-bold text-ink">{overall.totalObtained}</span><span className="text-ink-muted"> / {overall.totalMax}</span></> : '—'}
                            </td>
                            <td className="whitespace-nowrap text-center font-semibold">{overall && result.complete ? `${Number(overall.percentage).toFixed(2)}%` : '—'}</td>
                            <td className="text-center font-semibold text-ink-light">{overall && result.complete ? overall.grade : '—'}</td>
                            <td className="text-center">
                              {overall && result.complete
                                ? <span className={`badge ${STATUS_BADGE[overall.status] || 'bg-slate-100 text-slate-600'}`}>{overall.status}</span>
                                : <span className="badge bg-slate-100 text-slate-500">Pending</span>}
                            </td>
                            <td className="text-right">
                              {existing ? (
                                <Link to={`/admin/results/${existing._id}`} className="btn-icon" title="Open result sheet"><Eye className="h-4 w-4" /></Link>
                              ) : <span className="text-xs text-ink-muted">—</span>}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Save bar */}
                <div className="space-y-4 border-t border-line p-5">
                  {issues.length > 0 && (
                    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4">
                      <p className="flex items-center gap-2 text-sm font-semibold text-red-800"><AlertTriangle className="h-4 w-4 shrink-0" />Fix these {issues.length} problem(s) before saving — nothing was saved:</p>
                      <ul className="scrollbar-thin mt-2 max-h-40 list-disc space-y-1 overflow-y-auto pl-5 text-xs text-red-800">
                        {issues.slice(0, 30).map((msg) => <li key={msg}>{msg}</li>)}
                        {issues.length > 30 && <li>…and {issues.length - 30} more</li>}
                      </ul>
                    </div>
                  )}
                  <Textarea label="Entry note (optional, stored in revision history)" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Entered from approved December 2026 examination branch mark sheets" />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="flex items-start gap-1.5 text-xs text-ink-muted"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-600" /><span>Save Drafts stores the selected students&apos; sheets as <strong>unpublished, unverified drafts</strong> (all-or-nothing). Open each sheet to verify against approved records, then publish. Use <strong>Result Corrections</strong> for published results — they are never overwritten here.</span></p>
                    <div className="flex gap-2">
                      <Button type="button" icon={Save} loading={saving} onClick={handleSave} disabled={!selectedWithData.length || selected.length === 0}>
                        Save Drafts{selectedWithData.length ? ` (${selectedWithData.length})` : ''}
                      </Button>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-line bg-cream-50 px-4 py-3 text-xs text-ink-light">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-gold-600" />
            <p>Marks must come from the approved examination records. This page never generates, guesses or publishes marks. After saving, each sheet keeps its revision history (who entered what and when) and must be explicitly verified before publication.</p>
          </div>
        </>
      )}

      <ResultImportModal
        open={importOpen} onClose={() => setImportOpen(false)} onImported={() => refetch()}
        title="Import Marks for this Class"
        classParams={ready ? { examSessionId: sessionId, courseId, term, centreId: centreId || undefined, courseCode: course?.code } : null}
      />
    </div>
  );
}
