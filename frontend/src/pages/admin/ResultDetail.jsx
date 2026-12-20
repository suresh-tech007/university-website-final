import { useCallback, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import {
  ArrowLeft, Award, BadgeCheck, CheckCircle2, Clock, Download, FileText, History, Lock, Pencil, Printer, Send, ShieldCheck, Trash2, Undo2, UserRound, Building2, CalendarDays, Eye, PencilLine,
} from 'lucide-react';
import { resultsApi } from '../../services/endpoints.js';
import { useQuery } from '../../hooks/useQuery.js';
import { Button, Spinner, ErrorState, ConfirmDialogHost, EmptyState, Modal } from '../../components/ui/index.jsx';
import OfficialMarksheet, { MarksheetPrintPortal } from '../../components/public/OfficialMarksheet.jsx';
import { openConfirm } from '../../features/ui/uiSlice.js';
import { formatDate, formatDateTime, getErrorMessage, triggerBlobDownload } from '../../utils/format.js';
import { STATUS_BADGE } from '../../utils/constants.js';

const ACTION_LABELS = {
  created: 'Result created', updated: 'Result updated', published: 'Result published', unpublished: 'Result unpublished',
  bulk_import_created: 'Created via bulk import', bulk_import_update: 'Updated via bulk import',
  verified: 'Verified against approved records', corrected: 'Correction saved (new marksheet version)',
};

const MODE_LABELS = { quick: 'Quick entry', manual: 'Manual subject-wise' };

function RevisionSummary({ data }) {
  if (!data) return null;
  return (
    <div className="rounded-lg border border-line bg-cream-50 p-3 text-xs">
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-ink-light">
        <span>Total: <strong className="text-ink">{data.totalObtained} / {data.totalMax}</strong></span>
        <span>Percentage: <strong className="text-ink">{Number(data.percentage || 0).toFixed(2)}%</strong></span>
        <span>Grade: <strong className="text-ink">{data.grade}</strong></span>
        <span>Status: <span className={`badge ${STATUS_BADGE[data.status] || ''}`}>{data.status}</span></span>
      </div>
      {(data.subjects || []).length > 0 && (
        <ul className="mt-2 grid gap-x-6 gap-y-1 sm:grid-cols-2">
          {data.subjects.map((s) => (
            <li key={s.subjectCode} className="flex justify-between gap-2 text-ink-light">
              <span className="truncate"><span className="font-mono text-[10px] text-ink-muted">{s.subjectCode}</span> {s.subjectName}</span>
              <span className="whitespace-nowrap font-semibold text-ink">{s.status === 'ABSENT' ? 'AB' : s.status === 'WITHHELD' ? 'WH' : `${s.obtainedMarks}/${s.maxMarks}`}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function ResultDetail() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const perms = useSelector((state) => state.auth.user?.permissions || []);
  const canWrite = perms.includes('results:write');
  const canPublish = perms.includes('results:publish');
  const canDelete = perms.includes('results:delete');
  const [downloading, setDownloading] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [printing, setPrinting] = useState(null);

  const fetcher = useCallback(() => resultsApi.get(id), [id]);
  const { data: result, loading, error, refetch } = useQuery(fetcher, [id]);
  const sheetFetcher = useCallback(() => resultsApi.marksheetData(id), [id]);
  const { data: marksheet, loading: sheetLoading, refetch: refetchSheet } = useQuery(sheetFetcher, [id]);

  const refreshAll = () => { refetch(); refetchSheet(); };

  const handleTogglePublish = () => {
    const isPublish = !result.isPublished;
    dispatch(openConfirm({
      title: isPublish ? 'Publish this result?' : 'Unpublish this result?',
      message: isPublish
        ? `${result.studentName} (${result.enrollmentNo}) will be able to view this ${result.termLabel} marksheet in the student portal and on the public result portal. Marksheet PDF download will be enabled.`
        : 'The marksheet will be hidden from students and the public portal. You can publish it again later; the verification ID stays the same.',
      confirmLabel: isPublish ? 'Publish Result' : 'Unpublish Result', tone: isPublish ? 'primary' : 'danger',
      onConfirm: async () => {
        try {
          const payload = { ids: [result._id] };
          const res = isPublish ? await resultsApi.publish(payload) : await resultsApi.unpublish(payload);
          toast.success(res.message || (isPublish ? 'Result published' : 'Result unpublished'));
          refreshAll();
        } catch (err) { toast.error(getErrorMessage(err)); }
      },
    }));
  };

  const handleVerify = () => {
    dispatch(openConfirm({
      title: 'Verify against approved examination records?',
      message: 'Confirm that the marks on this sheet match the approved examination records. Verification is recorded in the revision history. Only verified results can be published.',
      confirmLabel: 'Mark as Verified', tone: 'primary',
      onConfirm: async () => {
        try {
          const res = await resultsApi.verify({ ids: [result._id], note: 'Verified from result detail page' });
          toast.success(res.message || 'Result verified');
          refreshAll();
        } catch (err) { toast.error(getErrorMessage(err)); }
      },
    }));
  };

  const handleDelete = () => {
    dispatch(openConfirm({
      title: 'Delete this result sheet?',
      message: 'This permanently removes the result sheet and its revision history. This action cannot be undone.',
      confirmLabel: 'Delete Result', tone: 'danger',
      onConfirm: async () => {
        try { await resultsApi.remove(result._id); toast.success('Result deleted'); navigate('/admin/results'); }
        catch (err) { toast.error(getErrorMessage(err)); }
      },
    }));
  };

  const handlePdf = async () => {
    setDownloading(true);
    try {
      const res = await resultsApi.downloadMarksheet(result._id);
      triggerBlobDownload(res.data, `marksheet-${result.enrollmentNo}-${(result.termLabel || `term-${result.term}`).replace(/\s+/g, '')}${result.isPublished ? '' : '-DRAFT'}.pdf`);
      toast.success(result.isPublished ? 'Marksheet downloaded' : 'Draft marksheet downloaded (watermarked)');
    } catch (err) { toast.error(getErrorMessage(err, 'Could not generate marksheet')); }
    finally { setDownloading(false); }
  };

  const handlePrint = () => {
    if (!marksheet) { toast.error('Marksheet preview is still loading'); return; }
    setPrinting(marksheet);
    setTimeout(() => {
      document.body.classList.add('printing');
      window.print();
      document.body.classList.remove('printing');
      setPrinting(null);
    }, 150);
  };

  if (loading && !result) return <div className="flex justify-center py-20"><Spinner className="h-8 w-8" label="Loading result…" /></div>;
  if (error || !result) {
    return (
      <div className="card">
        <ErrorState message="Result could not be loaded." onRetry={refetch} />
        <div className="pb-6 text-center"><Link to="/admin/results" className="btn-outline btn-sm"><ArrowLeft className="h-4 w-4" />Back to results</Link></div>
      </div>
    );
  }

  const subjects = result.subjects || [];
  const revisions = [...(result.revisions || [])].reverse();
  const previousVersions = [...(result.previousVersions || [])].reverse();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/admin/results" className="inline-flex items-center gap-1.5 text-sm font-semibold text-maroon-700 hover:text-maroon-900"><ArrowLeft className="h-4 w-4" />Back to results</Link>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" icon={Eye} onClick={() => setPreviewOpen(true)}>Preview Marksheet</Button>
          <Button variant="outline" size="sm" icon={Download} loading={downloading} onClick={handlePdf}>{result.isPublished ? 'Download PDF' : 'Download Draft PDF'}</Button>
          <Button variant="outline" size="sm" icon={Printer} onClick={handlePrint}>Print</Button>
          {canWrite && !result.isPublished && <Link to={`/admin/results-entry?edit=${result._id}`} className="btn-outline btn-sm"><Pencil className="h-4 w-4" />Edit Result</Link>}
          {canWrite && result.isPublished && <Link to={`/admin/results/${result._id}/correct`} className="btn-outline btn-sm"><PencilLine className="h-4 w-4" />Correct Marks</Link>}
          {canPublish && !result.isPublished && !result.verified && <Button size="sm" variant="outline" icon={BadgeCheck} onClick={handleVerify}>Verify</Button>}
          {canPublish && (
            <Button size="sm" variant={result.isPublished ? 'outline' : 'primary'} icon={result.isPublished ? Undo2 : Send} onClick={handleTogglePublish} disabled={!result.isPublished && !result.verified}>
              {result.isPublished ? 'Unpublish' : result.marksheetVersion > 1 ? 'Republish Corrected Result' : 'Publish Result'}
            </Button>
          )}
          {canDelete && !result.isPublished && <Button size="sm" variant="outline" icon={Trash2} className="!text-red-700 hover:!border-red-200 hover:!bg-red-50" onClick={handleDelete}>Delete</Button>}
        </div>
      </div>

      {/* Status banners */}
      {!result.isPublished && !result.verified && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <span className="flex items-center gap-2"><Clock className="h-4 w-4 shrink-0" />This sheet is a <strong>draft</strong> and has not been verified against approved examination records. It cannot be published until verified.</span>
          {canPublish && <Button size="sm" icon={BadgeCheck} onClick={handleVerify}>Verify Now</Button>}
        </div>
      )}
      {!result.isPublished && result.verified && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
          <span className="flex items-center gap-2"><BadgeCheck className="h-4 w-4 shrink-0" />Verified against approved examination records{result.verifiedAt ? ` on ${formatDateTime(result.verifiedAt)}` : ''}. Ready to publish.</span>
          {canPublish && <Button size="sm" icon={Send} onClick={handleTogglePublish}>{result.marksheetVersion > 1 ? 'Republish Corrected Result' : 'Publish Result'}</Button>}
        </div>
      )}
      {result.isPublished && result.marksheetVersion > 1 && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-900">
          <strong>Corrected marksheet — Version {result.marksheetVersion}.</strong> Previous versions are preserved below for audit. Earlier verification references have been invalidated.
        </div>
      )}

      {/* Header */}
      <div className="card overflow-hidden">
        <div className="h-2 bg-gradient-to-r from-maroon-800 via-maroon-600 to-gold-500" />
        <div className="flex flex-col gap-5 p-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-maroon-50 text-maroon-700"><Award className="h-7 w-7" /></span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-bold text-ink">{result.studentName}</h1>
                <span className={`badge px-2.5 py-1 ${STATUS_BADGE[result.status] || 'bg-slate-100 text-slate-600'}`}>{result.status}</span>
                {result.isPublished
                  ? <span className="badge bg-emerald-50 text-emerald-700"><CheckCircle2 className="h-3 w-3" />Published</span>
                  : <span className="badge bg-amber-50 text-amber-800"><Clock className="h-3 w-3" />Draft</span>}
                {result.verified
                  ? <span className="badge bg-emerald-50 text-emerald-700"><BadgeCheck className="h-3 w-3" />Verified</span>
                  : <span className="badge bg-slate-100 text-slate-600">Not verified</span>}
                <span className="badge bg-cream-200 text-ink-light">{MODE_LABELS[result.entryMode] || 'Manual'}</span>
                <span className="badge bg-blue-50 text-blue-800">Marksheet V{result.marksheetVersion || 1}</span>
              </div>
              <p className="mt-1 font-mono text-sm font-semibold text-maroon-700">{result.enrollmentNo}</p>
              <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-light">
                <span className="inline-flex items-center gap-1.5"><UserRound className="h-4 w-4 text-gold-600" />Father: {result.fatherName || '—'}</span>
                <span className="inline-flex items-center gap-1.5"><Building2 className="h-4 w-4 text-gold-600" />{result.courseName}</span>
                <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-4 w-4 text-gold-600" />{result.examSessionName} · {result.academicYear} · {result.termLabel || `Term ${result.term}`}</span>
              </div>
            </div>
          </div>
          <div className="grid shrink-0 grid-cols-3 gap-3 rounded-xl border border-line bg-cream-50 p-4 text-center">
            <div><p className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">Marks</p><p className="mt-0.5 font-display text-lg font-bold text-ink">{result.totalObtained}<span className="text-sm font-medium text-ink-muted">/{result.totalMax}</span></p></div>
            <div className="border-x border-line px-3"><p className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">Percentage</p><p className="mt-0.5 font-display text-lg font-bold text-maroon-800">{Number(result.percentage || 0).toFixed(2)}%</p></div>
            <div><p className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">Grade</p><p className="mt-0.5 font-display text-lg font-bold text-gold-700">{result.grade || '—'}</p></div>
          </div>
        </div>
        <div className="grid gap-x-6 gap-y-3 border-t border-line bg-cream-50/60 px-6 py-4 text-xs text-ink-light sm:grid-cols-2 lg:grid-cols-4">
          <p><span className="block text-[10px] font-bold uppercase tracking-wider text-ink-muted">Marksheet No.</span><span className="break-all font-mono text-[12px] font-semibold text-ink">{result.marksheetNumber || '—'}</span></p>
          <p><span className="block text-[10px] font-bold uppercase tracking-wider text-ink-muted">Verification ID</span><span className="font-mono text-[13px] font-semibold text-ink">{result.verificationId || '—'}</span></p>
          <p><span className="block text-[10px] font-bold uppercase tracking-wider text-ink-muted">Study Centre</span><span className="font-medium text-ink">{result.centreName || '—'}</span></p>
          <p><span className="block text-[10px] font-bold uppercase tracking-wider text-ink-muted">Published On</span><span className="font-medium text-ink">{result.isPublished ? `${formatDateTime(result.publishedAt)}${result.publishedBy?.name ? ` by ${result.publishedBy.name}` : ''}` : 'Not published'}</span></p>
          <p><span className="block text-[10px] font-bold uppercase tracking-wider text-ink-muted">Last Updated</span><span className="font-medium text-ink">{formatDateTime(result.updatedAt)}{result.enteredBy?.name ? ` · entered by ${result.enteredBy.name}` : ''}</span></p>
          <p><span className="block text-[10px] font-bold uppercase tracking-wider text-ink-muted">Verified</span><span className="font-medium text-ink">{result.verified ? `${formatDateTime(result.verifiedAt)}${result.verifiedBy?.name ? ` by ${result.verifiedBy.name}` : ''}` : 'Not verified'}</span></p>
          <p><span className="block text-[10px] font-bold uppercase tracking-wider text-ink-muted">Marksheet Version</span><span className="font-medium text-ink">V{result.marksheetVersion || 1}{previousVersions.length ? ` · ${previousVersions.length} previous version(s)` : ''}</span></p>
          <p><span className="block text-[10px] font-bold uppercase tracking-wider text-ink-muted">Entry Mode</span><span className="font-medium text-ink">{MODE_LABELS[result.entryMode] || 'Manual'}</span></p>
        </div>
        {result.isPublished && result.verificationId && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-6 py-3 text-xs text-ink-light">
            <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-emerald-600" />Public verification link for students and employers</span>
            <Link to={`/verify-result/${result.verificationId}`} target="_blank" className="font-semibold text-maroon-700 underline underline-offset-2 hover:text-maroon-900">Open verification page</Link>
          </div>
        )}
      </div>

      {/* Subject-wise marks */}
      <div className="card overflow-hidden">
        <div className="card-header">
          <div>
            <h2 className="card-title">Subject-wise Marks</h2>
            <p className="text-xs text-ink-light">{subjects.length} subject(s) · {result.termLabel || `Term ${result.term}`}</p>
          </div>
          {result.withheld && <span className="badge bg-purple-50 text-purple-700"><Lock className="h-3 w-3" />Result withheld</span>}
        </div>
        {subjects.length === 0 ? (
          <EmptyState icon={FileText} title="No subject rows" description="This sheet has no subject entries yet." />
        ) : (
          <div className="table-wrap">
            <table className="table min-w-[820px]">
              <thead>
                <tr>
                  <th className="w-10">#</th><th>Code</th><th>Subject</th><th className="text-center">Max</th><th className="text-center">Min</th>
                  <th className="text-center">Internal</th><th className="text-center">External</th><th className="text-center">Obtained</th><th className="text-center">Grade</th><th className="text-center">Status</th>
                </tr>
              </thead>
              <tbody>
                {subjects.map((s, i) => (
                  <tr key={s.subjectCode}>
                    <td className="text-xs text-ink-muted">{i + 1}</td>
                    <td className="font-mono text-xs font-semibold text-ink-light">{s.subjectCode}</td>
                    <td className="font-medium text-ink">{s.subjectName}</td>
                    <td className="text-center text-ink-light">{s.maxMarks}</td>
                    <td className="text-center text-ink-light">{s.minMarks}</td>
                    <td className="text-center text-ink-light">{s.internalMarks ?? '—'}{s.internalMax ? <span className="text-ink-muted"> / {s.internalMax}</span> : null}</td>
                    <td className="text-center text-ink-light">{s.externalMarks ?? '—'}{s.externalMax ? <span className="text-ink-muted"> / {s.externalMax}</span> : null}</td>
                    <td className="text-center font-semibold text-ink">{s.status === 'ABSENT' ? '—' : s.obtainedMarks}</td>
                    <td className="text-center font-semibold text-ink-light">{s.grade || '—'}</td>
                    <td className="text-center"><span className={`badge ${STATUS_BADGE[s.status] || 'bg-slate-100 text-slate-600'}`}>{s.status}</span></td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-cream-50 font-semibold">
                  <td colSpan={7} className="px-4 py-3 text-right text-xs font-bold uppercase tracking-wider text-ink-light">Total</td>
                  <td className="px-4 py-3 text-center font-mono text-ink">{result.totalObtained} / {result.totalMax}</td>
                  <td className="px-4 py-3 text-center text-gold-700">{result.grade}</td>
                  <td className="px-4 py-3 text-center"><span className={`badge ${STATUS_BADGE[result.status] || ''}`}>{result.status}</span></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Previous marksheet versions */}
      {previousVersions.length > 0 && (
        <div className="card overflow-hidden">
          <div className="card-header">
            <div>
              <h2 className="card-title">Previous Marksheet Versions (Audit)</h2>
              <p className="text-xs text-ink-light">Superseded versions are preserved unchanged. Their verification IDs are no longer valid.</p>
            </div>
            <span className="badge bg-cream-200 text-ink-light">{previousVersions.length} archived</span>
          </div>
          <ol className="divide-y divide-line/70">
            {previousVersions.map((ver) => (
              <li key={`${ver.version}-${ver.at}`} className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="badge bg-blue-50 text-blue-800">Version {ver.version}</span>
                    <span className="font-mono text-[11px] text-ink-muted">{ver.marksheetNumber}</span>
                    <span className="font-mono text-[11px] text-ink-muted">· {ver.verificationId}</span>
                  </div>
                  <span className="text-[11px] text-ink-muted">{formatDateTime(ver.at)}{ver.changedByName ? ` · ${ver.changedByName}` : ''}</span>
                </div>
                {ver.reason && <p className="mt-2 rounded-md bg-cream-50 px-3 py-2 text-xs italic text-ink-light">Correction reason: “{ver.reason}”</p>}
                <div className="mt-3">
                  <RevisionSummary data={{ subjects: ver.subjects, totalMax: ver.totalMax, totalObtained: ver.totalObtained, percentage: ver.percentage, grade: ver.grade, status: ver.status }} />
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* Revision history */}
      <div className="card overflow-hidden">
        <div className="card-header">
          <div>
            <h2 className="card-title">Revision History</h2>
            <p className="text-xs text-ink-light">Every creation, edit, import, verification, correction, publication and un-publication is recorded with who, when, before / after values and any note.</p>
          </div>
          <span className="badge bg-cream-200 text-ink-light"><History className="h-3 w-3" />{revisions.length} revision(s)</span>
        </div>
        {revisions.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-ink-light">No revisions recorded.</p>
        ) : (
          <ol className="divide-y divide-line/70">
            {revisions.map((rev) => (
              <li key={rev._id || `${rev.action}-${rev.at}`} className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className={`badge ${rev.action === 'corrected' ? 'bg-blue-50 text-blue-800' : 'bg-maroon-50 text-maroon-800'}`}>{ACTION_LABELS[rev.action] || rev.action}</span>
                    <span className="text-xs text-ink-light">{rev.changedByName || 'System'}</span>
                  </div>
                  <span className="text-[11px] text-ink-muted">{formatDateTime(rev.at)}</span>
                </div>
                {rev.note && <p className="mt-2 rounded-md bg-cream-50 px-3 py-2 text-xs italic text-ink-light">“{rev.note}”</p>}
                {rev.before && (
                  <div className="mt-3">
                    <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-ink-muted">Before</p>
                    <RevisionSummary data={rev.before} />
                  </div>
                )}
                {rev.after && (
                  <div className="mt-3">
                    <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-ink-muted">After</p>
                    <RevisionSummary data={rev.after} />
                  </div>
                )}
              </li>
            ))}
          </ol>
        )}
      </div>

      {/* Marksheet preview modal — exact same template as the student view / PDF */}
      <Modal
        open={previewOpen} onClose={() => setPreviewOpen(false)} size="xl"
        title="Marksheet Preview"
        description={result.isPublished ? 'Published marksheet — identical to the student and public view.' : 'Draft preview — marked as DRAFT until verified and published.'}
        footer={<>
          <Button variant="outline" onClick={() => setPreviewOpen(false)}>Close</Button>
          <Button variant="outline" icon={Printer} onClick={handlePrint}>Print</Button>
          <Button icon={Download} loading={downloading} onClick={handlePdf}>Download PDF</Button>
        </>}
      >
        {sheetLoading && !marksheet
          ? <div className="flex justify-center py-16"><Spinner label="Preparing preview…" /></div>
          : marksheet ? <OfficialMarksheet marksheet={marksheet} /> : <ErrorState message="Marksheet preview could not be loaded." onRetry={refetchSheet} />}
      </Modal>

      {printing && <MarksheetPrintPortal marksheet={printing} />}
      <ConfirmDialogHost />
    </div>
  );
}
