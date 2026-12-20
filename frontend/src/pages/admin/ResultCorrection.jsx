import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import {
  AlertTriangle, ArrowLeft, BadgeCheck, CheckCircle2, History, Lock, PencilLine, Save, ShieldAlert,
} from 'lucide-react';
import { resultsApi } from '../../services/endpoints.js';
import { useQuery } from '../../hooks/useQuery.js';
import { Button, Spinner, ErrorState, Textarea, Avatar, EmptyState, ConfirmDialogHost } from '../../components/ui/index.jsx';
import { openConfirm } from '../../features/ui/uiSlice.js';
import { computeSubject, computeOverall, DEFAULT_GRADE_SCALE } from '../../utils/grades.js';
import { STATUS_BADGE } from '../../utils/constants.js';
import { formatDateTime, getErrorMessage } from '../../utils/format.js';

const hasSplit = (r) => (r.internalMax || 0) > 0 || (r.externalMax || 0) > 0;

const rowFromSubject = (s) => ({
  subjectId: String(s.subject || s.subjectId),
  code: s.subjectCode, name: s.subjectName,
  maxMarks: s.maxMarks, minMarks: s.minMarks,
  internalMax: s.internalMax || 0, externalMax: s.externalMax || 0,
  original: {
    internalMarks: s.internalMarks ?? '', externalMarks: s.externalMarks ?? '',
    obtainedMarks: s.obtainedMarks ?? '', absent: s.status === 'ABSENT', withheld: s.status === 'WITHHELD',
    total: s.obtainedMarks ?? 0, grade: s.grade, status: s.status,
  },
  internalMarks: s.internalMarks ?? '', externalMarks: s.externalMarks ?? '',
  obtainedMarks: s.obtainedMarks ?? '', absent: s.status === 'ABSENT', withheld: s.status === 'WITHHELD',
});

export default function ResultCorrection() {
  const { id } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const perms = useSelector((state) => state.auth.user?.permissions || []);
  const canWrite = perms.includes('results:write');

  const fetcher = useCallback(() => resultsApi.get(id), [id]);
  const { data: result, loading, error, refetch } = useQuery(fetcher, [id]);
  const [rows, setRows] = useState([]);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [saving, setSaving] = useState(false);
  const [initialised, setInitialised] = useState(false);

  useEffect(() => {
    if (result && !initialised) {
      setRows((result.subjects || []).map(rowFromSubject));
      setInitialised(true);
    }
  }, [result, initialised]);

  const updateRow = (index, field, value) => {
    setRows((list) => list.map((r, i) => {
      if (i !== index) return r;
      const next = { ...r, [field]: value };
      if (field === 'absent' && value) { next.withheld = false; next.internalMarks = ''; next.externalMarks = ''; next.obtainedMarks = ''; }
      if (field === 'withheld' && value) { next.absent = false; next.internalMarks = ''; next.externalMarks = ''; next.obtainedMarks = ''; }
      return next;
    }));
  };

  const computedRows = useMemo(() => rows.map((r) => {
    const split = hasSplit(r);
    const c = computeSubject({
      internalMarks: r.internalMarks, externalMarks: r.externalMarks, obtainedMarks: r.obtainedMarks,
      maxMarks: r.maxMarks, minMarks: r.minMarks, internalMax: r.internalMax, externalMax: r.externalMax,
      absent: r.absent, withheld: r.withheld,
    }, DEFAULT_GRADE_SCALE);
    const changed = split
      ? Number(r.internalMarks || 0) !== Number(r.original.internalMarks || 0) || Number(r.externalMarks || 0) !== Number(r.original.externalMarks || 0) || r.absent !== r.original.absent || r.withheld !== r.original.withheld
      : Number(r.obtainedMarks || 0) !== Number(r.original.obtainedMarks || 0) || r.absent !== r.original.absent || r.withheld !== r.original.withheld;
    return { ...r, split, ...c, changed };
  }), [rows]);

  const overall = useMemo(() => computeOverall(computedRows, DEFAULT_GRADE_SCALE), [computedRows]);
  const anyChanged = computedRows.some((r) => r.changed);

  const buildPayload = () => computedRows.map((r) => {
    const base = { subjectId: r.subjectId, absent: Boolean(r.absent), withheld: Boolean(r.withheld) };
    if (r.absent || r.withheld) return { ...base, obtainedMarks: 0, ...(r.split ? { internalMarks: 0, externalMarks: 0 } : {}) };
    if (r.split) {
      const internal = r.internalMarks === '' ? 0 : Number(r.internalMarks);
      const external = r.externalMarks === '' ? 0 : Number(r.externalMarks);
      return { ...base, internalMarks: internal, externalMarks: external, obtainedMarks: internal + external };
    }
    return { ...base, obtainedMarks: r.obtainedMarks === '' ? 0 : Number(r.obtainedMarks) };
  });

  const validate = () => {
    for (const r of computedRows) {
      if (r.absent || r.withheld) continue;
      if (r.split) {
        if (r.internalMarks === '' && r.externalMarks === '') return `${r.code} — ${r.name}: enter internal / external marks or mark Absent / Withheld`;
        const i = Number(r.internalMarks || 0);
        const e = Number(r.externalMarks || 0);
        if (!Number.isFinite(i) || !Number.isFinite(e) || i < 0 || e < 0) return `${r.code}: marks must be non-negative numbers`;
        if (i > r.internalMax) return `${r.code}: internal marks cannot exceed ${r.internalMax}`;
        if (e > r.externalMax) return `${r.code}: external marks cannot exceed ${r.externalMax}`;
      } else {
        if (r.obtainedMarks === '') return `${r.code} — ${r.name}: enter obtained marks or mark Absent / Withheld`;
        const n = Number(r.obtainedMarks);
        if (!Number.isFinite(n) || n < 0 || n > r.maxMarks) return `${r.code}: marks must be between 0 and ${r.maxMarks}`;
      }
    }
    return '';
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const rowError = validate();
    if (rowError) { toast.error(rowError); return; }
    if (reason.trim().length < 5) { setReasonError('A correction reason of at least 5 characters is mandatory'); return; }
    if (!anyChanged) { toast.error('No marks were changed. Edit at least one subject before saving a correction.'); return; }
    setReasonError('');
    const nextVersion = (result.marksheetVersion || 1) + 1;
    dispatch(openConfirm({
      title: `Save correction and create marksheet version ${nextVersion}?`,
      message: `The current published version ${result.marksheetVersion || 1} (Verification ID ${result.verificationId}) will be archived unchanged and its verification reference invalidated. The corrected result returns to draft as version ${nextVersion} and must be re-verified and republished before students can see it. This action is recorded in the revision history with your name and reason.`,
      confirmLabel: `Save Correction (V${nextVersion})`,
      tone: 'danger',
      onConfirm: async () => {
        setSaving(true);
        try {
          const res = await resultsApi.correct(result._id, { subjects: buildPayload(), reason: reason.trim() });
          toast.success(res.message || 'Correction saved');
          navigate(`/admin/results/${result._id}`);
        } catch (err) {
          toast.error(getErrorMessage(err, 'Could not save the correction'));
        } finally { setSaving(false); }
      },
    }));
  };

  if (loading && !result) return <div className="flex justify-center py-20"><Spinner className="h-8 w-8" label="Loading result…" /></div>;
  if (error || !result) {
    return (
      <div className="card">
        <ErrorState message="Result could not be loaded." onRetry={refetch} />
        <div className="pb-6 text-center"><Link to="/admin/results/corrections" className="btn-outline btn-sm"><ArrowLeft className="h-4 w-4" />Back to corrections</Link></div>
      </div>
    );
  }

  if (!result.isPublished) {
    return (
      <div className="space-y-5">
        <Link to={`/admin/results/${result._id}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-maroon-700 hover:text-maroon-900"><ArrowLeft className="h-4 w-4" />Back to result</Link>
        <div className="card">
          <EmptyState
            icon={PencilLine}
            title={result.marksheetVersion > 1 ? 'This corrected result is awaiting verification and republication' : 'This result is not published'}
            description={result.marksheetVersion > 1
              ? `Version ${result.marksheetVersion} has already been created and returned to draft. Verify it against the approved records and republish it from the result page. Further corrections are possible after republication.`
              : 'Drafts can be edited directly. The correction workflow is only for results that are currently published, so that published marks are never silently overwritten.'}
            action={<Link to={result.marksheetVersion > 1 ? `/admin/results/${result._id}` : `/admin/results-entry?edit=${result._id}`} className="btn-primary">{result.marksheetVersion > 1 ? 'Open Result' : 'Edit Draft'}</Link>}
          />
        </div>
      </div>
    );
  }

  if (!canWrite) {
    return (
      <div className="card">
        <EmptyState icon={Lock} title="You do not have permission to correct results" description="The results:write permission is required to save a correction." action={<Link to={`/admin/results/${result._id}`} className="btn-outline">Back to result</Link>} />
      </div>
    );
  }

  const nextVersion = (result.marksheetVersion || 1) + 1;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to={`/admin/results/${result._id}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-maroon-700 hover:text-maroon-900"><ArrowLeft className="h-4 w-4" />Back to result</Link>
          <h1 className="mt-2 flex items-center gap-2 font-display text-2xl font-bold text-ink sm:text-3xl"><PencilLine className="h-7 w-7 text-blue-700" />Correct Published Result</h1>
          <p className="mt-1 max-w-3xl text-sm text-ink-light">Published results are never overwritten. Saving a correction archives the current marksheet version unchanged, creates version {nextVersion}, invalidates the old verification reference and returns the sheet to draft for re-verification and republication.</p>
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
        <div className="space-y-1">
          <p><strong>Current published marksheet:</strong> Version {result.marksheetVersion || 1} · Marksheet No. <span className="font-mono">{result.marksheetNumber || '—'}</span> · Verification ID <span className="font-mono">{result.verificationId}</span>.</p>
          <p>Once you save, the old verification ID stops validating and is reported as superseded. Students will not see the corrected marksheet until it is re-verified and republished.</p>
        </div>
      </div>

      {/* Student header */}
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="flex min-w-0 items-center gap-3.5">
            <Avatar name={result.studentName} size="lg" />
            <div className="min-w-0">
              <p className="truncate font-display text-xl font-bold text-ink">{result.studentName}</p>
              <p className="font-mono text-xs font-semibold text-maroon-700">{result.enrollmentNo}</p>
              <p className="mt-0.5 text-xs text-ink-light">{result.courseName} · {result.examSessionName} · {result.termLabel || `Term ${result.term}`}</p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 rounded-xl border border-line bg-cream-50 p-3 text-center">
            <div><p className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">Published</p><p className="mt-0.5 font-display text-base font-bold text-ink">{result.totalObtained}<span className="text-xs text-ink-muted">/{result.totalMax}</span></p></div>
            <div className="border-x border-line px-3"><p className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">Percentage</p><p className="mt-0.5 font-display text-base font-bold text-maroon-800">{Number(result.percentage || 0).toFixed(2)}%</p></div>
            <div><p className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">Status</p><p className="mt-0.5"><span className={`badge ${STATUS_BADGE[result.status] || ''}`}>{result.status}</span></p></div>
          </div>
        </div>
      </div>

      {/* Correction form */}
      <form onSubmit={handleSubmit} className="card overflow-hidden">
        <div className="card-header">
          <div>
            <h2 className="card-title">Subject-wise Marks</h2>
            <p className="text-xs text-ink-light">Edit only the marks that require correction. Changed rows are highlighted and show the original value for comparison.</p>
          </div>
          <span className="badge bg-blue-50 text-blue-800"><History className="h-3 w-3" />Creates Version {nextVersion}</span>
        </div>
        <div className="table-wrap">
          <table className="table min-w-[980px]">
            <thead>
              <tr>
                <th className="w-10">#</th>
                <th>Subject</th>
                <th className="text-center">Max / Min</th>
                <th className="text-center">Internal</th>
                <th className="text-center">External</th>
                <th className="text-center">Obtained</th>
                <th className="text-center">Grade</th>
                <th className="text-center">Status</th>
                <th className="text-center">Absent / Withheld</th>
              </tr>
            </thead>
            <tbody>
              {computedRows.map((r, i) => {
                const disabled = r.absent || r.withheld;
                return (
                  <tr key={r.subjectId} className={r.changed ? 'bg-blue-50/60' : undefined}>
                    <td className="text-xs text-ink-muted">{i + 1}</td>
                    <td>
                      <p className="font-semibold text-ink">{r.name}</p>
                      <p className="font-mono text-[11px] text-ink-muted">{r.code}</p>
                      {r.changed && (
                        <p className="mt-1 inline-flex items-center gap-1 rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-semibold text-blue-800">
                          <CheckCircle2 className="h-3 w-3" />Was {r.original.status === 'ABSENT' ? 'AB' : r.original.status === 'WITHHELD' ? 'WH' : r.original.obtainedMarks} ({r.original.grade || '—'})
                        </p>
                      )}
                    </td>
                    <td className="whitespace-nowrap text-center text-xs text-ink-light"><span className="font-semibold text-ink">{r.maxMarks}</span> / {r.minMarks}</td>
                    <td className="text-center">
                      {r.split && r.internalMax > 0 ? (
                        <input type="number" step="0.01" min="0" max={r.internalMax} disabled={disabled} value={r.internalMarks}
                          onChange={(e) => updateRow(i, 'internalMarks', e.target.value)} placeholder={`/ ${r.internalMax}`}
                          className="input h-9 w-24 text-center font-mono" aria-label={`${r.code} corrected internal marks`} />
                      ) : <span className="text-ink-muted">—</span>}
                    </td>
                    <td className="text-center">
                      {r.split && r.externalMax > 0 ? (
                        <input type="number" step="0.01" min="0" max={r.externalMax} disabled={disabled} value={r.externalMarks}
                          onChange={(e) => updateRow(i, 'externalMarks', e.target.value)} placeholder={`/ ${r.externalMax}`}
                          className="input h-9 w-24 text-center font-mono" aria-label={`${r.code} corrected external marks`} />
                      ) : <span className="text-ink-muted">—</span>}
                    </td>
                    <td className="text-center">
                      {r.split ? (
                        <span className={`inline-flex min-w-[64px] items-center justify-center rounded-md px-2 py-1 font-mono text-sm font-semibold ${r.status === 'FAIL' ? 'bg-red-50 text-red-700' : 'bg-cream-100 text-ink'}`}>
                          {disabled ? '—' : r.total}
                        </span>
                      ) : (
                        <input type="number" step="0.01" min="0" max={r.maxMarks} disabled={disabled} value={r.obtainedMarks}
                          onChange={(e) => updateRow(i, 'obtainedMarks', e.target.value)} placeholder={`/ ${r.maxMarks}`}
                          className="input h-9 w-24 text-center font-mono font-semibold" aria-label={`${r.code} corrected obtained marks`} />
                      )}
                    </td>
                    <td className="text-center font-semibold text-ink-light">{disabled ? '—' : r.grade}</td>
                    <td className="text-center"><span className={`badge ${STATUS_BADGE[r.status] || 'bg-slate-100 text-slate-600'}`}>{r.status}</span></td>
                    <td className="text-center">
                      <div className="flex items-center justify-center gap-3 text-[10px] text-ink-muted">
                        <label className="inline-flex items-center gap-1">
                          <input type="checkbox" checked={r.absent} onChange={(e) => updateRow(i, 'absent', e.target.checked)} className="h-4 w-4 rounded border-line accent-maroon-700" />AB
                        </label>
                        <label className="inline-flex items-center gap-1">
                          <input type="checkbox" checked={r.withheld} onChange={(e) => updateRow(i, 'withheld', e.target.checked)} className="h-4 w-4 rounded border-line accent-purple-700" />WH
                        </label>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-cream-50">
                <td colSpan={5} className="px-4 py-3 text-right text-xs font-bold uppercase tracking-wider text-ink-light">Corrected overall result (preview)</td>
                <td className="px-4 py-3 text-center font-mono text-sm font-bold text-ink">{overall.totalObtained} / {overall.totalMax}</td>
                <td className="px-4 py-3 text-center font-semibold text-gold-700">{overall.grade}</td>
                <td className="px-4 py-3 text-center"><span className={`badge ${STATUS_BADGE[overall.status] || 'bg-slate-100 text-slate-600'}`}>{overall.status}</span></td>
                <td className="px-4 py-3 text-center text-xs font-semibold text-maroon-800">{Number(overall.percentage || 0).toFixed(2)}%</td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="space-y-4 border-t border-line p-5">
          <div>
            <Textarea
              label="Mandatory correction reason" required rows={3} value={reason}
              onChange={(e) => { setReason(e.target.value); if (reasonError) setReasonError(''); }}
              error={reasonError}
              placeholder="e.g. Revaluation of DIT101 answer script as per Examination Committee order dated … — 6 additional marks awarded"
            />
            <p className="mt-1 text-xs text-ink-muted">Recorded permanently in the revision history together with your name, timestamp and the before / after marks.</p>
          </div>
          {!anyChanged && (
            <p className="flex items-center gap-1.5 rounded-lg bg-cream-50 px-3 py-2 text-xs text-ink-light"><AlertTriangle className="h-3.5 w-3.5 text-gold-600" />No subject marks changed yet. Edit at least one row to enable saving.</p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-start gap-1.5 text-xs text-ink-muted"><BadgeCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" /><span>The previous marksheet version is kept for audit. After saving you will be taken to the result page where you can re-verify and republish the corrected marksheet.</span></p>
            <div className="flex gap-2">
              <Link to={`/admin/results/${result._id}`} className="btn-outline">Cancel</Link>
              <Button type="submit" icon={Save} loading={saving} disabled={!anyChanged || computedRows.length === 0}>Save Correction (V{nextVersion})</Button>
            </div>
          </div>
        </div>
      </form>
      <ConfirmDialogHost />
    </div>
  );
}
