import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import {
  AlertTriangle, CheckCircle2, FileDown, FileSpreadsheet, RefreshCw, ShieldCheck, Upload,
} from 'lucide-react';
import { resultsApi } from '../../services/endpoints.js';
import { Button, Modal, Textarea } from '../ui/index.jsx';
import { getErrorMessage, triggerBlobDownload } from '../../utils/format.js';
import { STATUS_BADGE } from '../../utils/constants.js';

/**
 * Bulk result import with a mandatory preview step.
 * Step 1 validates the file server-side without writing anything.
 * Step 2 imports only after the admin confirms the preview.
 */
export default function ResultImportModal({ open, onClose, onImported, classParams = null, title }) {
  const [file, setFile] = useState(null);
  const [note, setNote] = useState('');
  const [validating, setValidating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (open) { setFile(null); setNote(''); setPreview(null); setResult(null); setError(null); }
  }, [open]);

  const hasClassTemplate = Boolean(classParams?.examSessionId && classParams?.courseId && classParams?.term);

  const downloadTemplate = async () => {
    setDownloading(true);
    try {
      if (hasClassTemplate) {
        const res = await resultsApi.downloadEntryTemplate(classParams);
        triggerBlobDownload(res.data, `marks-entry-${classParams.courseCode || 'class'}-term${classParams.term}.xlsx`);
        toast.success('Pre-filled marks entry template downloaded');
      } else {
        const res = await resultsApi.downloadTemplate();
        triggerBlobDownload(res.data, 'result-import-template.xlsx');
        toast.success('Import template downloaded');
      }
    } catch (err) { toast.error(getErrorMessage(err, 'Could not download the template')); }
    finally { setDownloading(false); }
  };

  const buildFormData = (includeNote = false) => {
    const fd = new FormData();
    fd.append('file', file);
    if (includeNote && note.trim()) fd.append('note', note.trim());
    return fd;
  };

  const handleValidate = async () => {
    if (!file) { toast.error('Please choose a CSV or Excel file'); return; }
    setValidating(true); setError(null); setPreview(null); setResult(null);
    try {
      const res = await resultsApi.previewImport(buildFormData());
      setPreview(res);
      if (res.data?.valid) toast.success(res.message || 'File validated');
      else toast.error(`Found ${res.data?.errors?.length || 0} problem(s) — nothing was saved`);
    } catch (err) {
      setError({ message: getErrorMessage(err, 'Validation failed'), details: err.response?.data?.errors || [] });
    } finally { setValidating(false); }
  };

  const handleImport = async () => {
    if (!preview?.data?.valid) return;
    setImporting(true); setError(null);
    try {
      const res = await resultsApi.importFile(buildFormData(true));
      setResult(res);
      toast.success(res.message || 'Results imported as drafts');
      onImported?.();
    } catch (err) {
      setError({ message: getErrorMessage(err, 'Import failed'), details: err.response?.data?.errors || [] });
    } finally { setImporting(false); }
  };

  const data = preview?.data;
  const totals = useMemo(() => {
    const sheets = data?.preview || [];
    const subjects = sheets.reduce((n, s) => n + (s.subjects?.length || 0), 0);
    return { sheets: sheets.length, subjects };
  }, [data]);

  return (
    <Modal
      open={open} onClose={onClose} title={title || 'Bulk Import Results from Excel / CSV'} size="xl"
      description="Every row is validated before anything is saved. Preview the parsed result sheets, fix any reported errors, then confirm the import. Imported sheets are saved as unpublished drafts."
      footer={<>
        <Button variant="outline" onClick={onClose}>Close</Button>
        {!result && (
          <Button variant="outline" icon={FileSpreadsheet} loading={validating} disabled={!file || importing} onClick={handleValidate}>
            Validate &amp; Preview
          </Button>
        )}
        {!result && preview?.data?.valid && (
          <Button icon={ShieldCheck} loading={importing} disabled={validating} onClick={handleImport}>
            Confirm &amp; Import {totals.sheets} Sheet{totals.sheets === 1 ? '' : 's'}
          </Button>
        )}
      </>}
    >
      <div className="space-y-5">
        <div className="flex flex-col gap-3 rounded-xl border border-line bg-cream-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-ink">1. Download the import template</p>
            <p className="mt-0.5 text-xs text-ink-light">
              {hasClassTemplate
                ? 'Pre-filled for this class: one row per student × subject with approved Max / Min marks. Fill in the Internal / External (or Obtained) marks from the approved examination records.'
                : 'One row per subject: Enrollment No, Exam Session Code, Term, Subject Code, Internal Marks, External Marks, Obtained Marks, Absent, Withheld, Note. Use the exact subject codes configured for the student\u2019s course.'}
            </p>
          </div>
          <Button variant="outline" size="sm" icon={FileDown} loading={downloading} onClick={downloadTemplate} className="shrink-0">
            {hasClassTemplate ? 'Marks Template' : 'Template'}
          </Button>
        </div>

        {!result && (
          <>
            <div>
              <p className="text-sm font-semibold text-ink">2. Choose your filled file</p>
              <label className="mt-2 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-line bg-white px-4 py-7 text-center transition hover:border-maroon-300 hover:bg-maroon-50/40">
                <Upload className="h-6 w-6 text-maroon-700" />
                <span className="mt-2 text-sm font-semibold text-ink">{file ? file.name : 'Click to select a .xlsx, .xls or .csv file'}</span>
                <span className="mt-0.5 text-xs text-ink-muted">Maximum file size: 10 MB</span>
                <input type="file" accept=".xlsx,.xls,.csv" className="sr-only" onChange={(e) => { setFile(e.target.files?.[0] || null); setPreview(null); setError(null); }} />
              </label>
            </div>
            <Textarea label="Import note (optional)" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Recorded in each sheet's revision history, e.g. Imported from December 2026 exam branch data" />
          </>
        )}

        {validating && (
          <div className="flex items-center justify-center gap-2 rounded-xl border border-line bg-cream-50 py-6 text-sm text-ink-light">
            <RefreshCw className="h-4 w-4 animate-spin" />Validating every row against students, subjects and approved maximum marks…
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-red-800"><AlertTriangle className="h-4 w-4 shrink-0" />{error.message}</p>
            {error.details.length > 0 && <ImportErrorTable errors={error.details} />}
            <p className="mt-2 text-xs text-red-700">No results were saved. Fix the rows above in your file and upload again.</p>
          </div>
        )}

        {preview && !preview.data?.valid && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-red-800">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {preview.message || `${data.errors.length} problem(s) found`}
            </p>
            <ImportErrorTable errors={data.errors || []} />
            <p className="mt-2 text-xs text-red-700">
              Nothing has been saved. Fix these rows in your file and validate again. {data.sheets > 0 && `${data.sheets} sheet(s) parsed cleanly and will be included once every row is valid.`}
            </p>
          </div>
        )}

        {preview && data?.valid && !result && (
          <div className="space-y-3">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-emerald-900"><CheckCircle2 className="h-4 w-4 shrink-0" />{preview.message}</p>
              <div className="mt-3 grid grid-cols-3 gap-3">
                <div className="rounded-lg bg-white p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">Rows validated</p><p className="mt-0.5 font-display text-xl font-bold text-emerald-700">{data.totalRows}</p></div>
                <div className="rounded-lg bg-white p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">Result sheets</p><p className="mt-0.5 font-display text-xl font-bold text-emerald-700">{totals.sheets}</p></div>
                <div className="rounded-lg bg-white p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">Subject entries</p><p className="mt-0.5 font-display text-xl font-bold text-emerald-700">{totals.subjects}</p></div>
              </div>
            </div>
            <p className="text-xs text-ink-light">Preview — review the parsed sheets below. Nothing is saved until you click <strong>Confirm &amp; Import</strong>. Existing drafts for the same student, session and term will be updated; published results are never overwritten.</p>
            <div className="scrollbar-thin max-h-[360px] space-y-3 overflow-y-auto rounded-xl border border-line bg-cream-50 p-3">
              {(data.preview || []).map((sheet) => (
                <div key={`${sheet.enrollmentNo}-${sheet.term}-${sheet.examSessionName}`} className="rounded-lg border border-line bg-white p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-ink">{sheet.studentName} <span className="font-mono text-xs text-ink-muted">· {sheet.enrollmentNo}</span></p>
                      <p className="text-xs text-ink-light">{sheet.courseName} · {sheet.examSessionName} · {sheet.termLabel}</p>
                    </div>
                    <span className="badge bg-cream-200 text-ink-light">{sheet.subjects.length} subject(s)</span>
                  </div>
                  <div className="mt-2 overflow-x-auto">
                    <table className="w-full min-w-[520px] text-left text-xs">
                      <thead>
                        <tr className="border-b border-line text-[10px] uppercase tracking-wider text-ink-muted">
                          <th className="py-1.5 pr-2">Code</th><th className="py-1.5 pr-2">Subject</th>
                          <th className="py-1.5 pr-2 text-center">Max / Min</th><th className="py-1.5 pr-2 text-center">Int</th>
                          <th className="py-1.5 pr-2 text-center">Ext</th><th className="py-1.5 pr-2 text-center">Total</th>
                          <th className="py-1.5 pr-2 text-center">Grade</th><th className="py-1.5 text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sheet.subjects.map((s) => (
                          <tr key={s.subjectCode} className="border-b border-line/50 last:border-0">
                            <td className="py-1.5 pr-2 font-mono text-[11px] text-ink-light">{s.subjectCode}</td>
                            <td className="py-1.5 pr-2 text-ink">{s.subjectName}</td>
                            <td className="py-1.5 pr-2 text-center text-ink-light">{s.maxMarks} / {s.minMarks}</td>
                            <td className="py-1.5 pr-2 text-center">{s.internalMarks ?? '—'}</td>
                            <td className="py-1.5 pr-2 text-center">{s.externalMarks ?? '—'}</td>
                            <td className="py-1.5 pr-2 text-center font-semibold">{s.status === 'ABSENT' ? 'AB' : s.status === 'WITHHELD' ? 'WH' : s.obtainedMarks}</td>
                            <td className="py-1.5 pr-2 text-center">{s.grade || '—'}</td>
                            <td className="py-1.5 text-center"><span className={`badge ${STATUS_BADGE[s.status] || 'bg-slate-100 text-slate-600'}`}>{s.status}</span></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {result && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-emerald-900"><CheckCircle2 className="h-4 w-4 shrink-0" />{result.message}</p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-white p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">Result sheets saved</p><p className="mt-0.5 font-display text-xl font-bold text-emerald-700">{result.data?.sheets ?? 0}</p></div>
              <div className="rounded-lg bg-white p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">Subject entries saved</p><p className="mt-0.5 font-display text-xl font-bold text-emerald-700">{result.data?.subjects ?? 0}</p></div>
            </div>
            <p className="mt-2 text-xs text-emerald-800">Saved as <strong>unpublished drafts</strong>. Review and verify them against the approved examination records before publishing.</p>
          </div>
        )}
      </div>
    </Modal>
  );
}

function ImportErrorTable({ errors }) {
  if (!errors?.length) return null;
  return (
    <div className="scrollbar-thin mt-3 max-h-60 overflow-y-auto rounded-lg border border-red-200 bg-white">
      <table className="w-full text-left text-xs">
        <thead className="sticky top-0 bg-red-50 text-[10px] uppercase tracking-wider text-red-700">
          <tr><th className="px-3 py-2">Row</th><th className="px-3 py-2">Enrollment</th><th className="px-3 py-2">Subject</th><th className="px-3 py-2">Problem</th></tr>
        </thead>
        <tbody>
          {errors.map((d, i) => (
            <tr key={i} className="border-t border-red-100">
              <td className="px-3 py-1.5 font-mono">{d.row ?? '—'}</td>
              <td className="px-3 py-1.5 font-mono">{d.enrollmentNo || '—'}</td>
              <td className="px-3 py-1.5 font-mono">{d.subjectCode || '—'}</td>
              <td className="px-3 py-1.5 text-red-800">{d.message}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
