import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Download, FileText, Printer, Search, ShieldCheck } from 'lucide-react';
import { publicApi } from '../../services/endpoints.js';
import { useQuery } from '../../hooks/useQuery.js';
import { PageHero, Callout } from '../../components/public/index.jsx';
import OfficialMarksheet, { MarksheetPrintPortal } from '../../components/public/OfficialMarksheet.jsx';
import { Spinner, Button, Field } from '../../components/ui/index.jsx';
import { getErrorMessage } from '../../utils/format.js';
import { STATUS_BADGE } from '../../utils/constants.js';

export default function Results() {
  const fetcher = useCallback(() => publicApi.resultOptions(), []);
  const { data: options, loading: loadingOptions, error: optionsError, refetch } = useQuery(fetcher, []);

  const [sessionId, setSessionId] = useState('');
  const [courseId, setCourseId] = useState('');
  const [enrollmentNo, setEnrollmentNo] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState(null);
  const [marksheets, setMarksheets] = useState({});
  const [loadingSheets, setLoadingSheets] = useState(false);
  const [printing, setPrinting] = useState(null);

  const sessions = options?.sessions || [];
  const courses = useMemo(() => {
    if (!options) return [];
    if (!sessionId) return options.courses || [];
    const ids = new Set(options.pairs.filter((p) => p.session === sessionId).map((p) => p.course));
    return (options.courses || []).filter((c) => ids.has(c._id));
  }, [options, sessionId]);

  useEffect(() => {
    if (courseId && !courses.some((c) => c._id === courseId)) setCourseId('');
  }, [courses, courseId]);

  // Load the official marksheet template data for every published result found.
  useEffect(() => {
    if (!results?.length) { setMarksheets({}); return undefined; }
    let cancelled = false;
    setLoadingSheets(true);
    Promise.all(results.map((r) => publicApi.marksheetData(r.verificationId)
      .then((sheet) => [r.verificationId, sheet])
      .catch(() => [r.verificationId, null])))
      .then((pairs) => { if (!cancelled) setMarksheets(Object.fromEntries(pairs)); })
      .finally(() => { if (!cancelled) setLoadingSheets(false); });
    return () => { cancelled = true; };
  }, [results]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setResults(null);
    if (!sessionId || !courseId || !enrollmentNo.trim()) {
      setError('Please select the examination session and course, and enter your enrollment number.');
      return;
    }
    setSubmitting(true);
    try {
      const found = await publicApi.checkResult({ examSession: sessionId, course: courseId, enrollmentNo: enrollmentNo.trim() });
      setResults(found);
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to check result right now. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrint = (sheet) => {
    setPrinting(sheet);
    setTimeout(() => {
      document.body.classList.add('printing');
      window.print();
      document.body.classList.remove('printing');
      setPrinting(null);
    }, 150);
  };

  return (
    <>
      <PageHero
        eyebrow="Examination"
        title="Check Examination Result"
        subtitle="Select your examination session and course, then enter your Enrollment Number to view your published marksheet, download the PDF or print it."
      />
      <section className="container-page grid gap-8 py-12 sm:py-16 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
        <div>
          <form onSubmit={handleSubmit} className="card p-6" noValidate>
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-maroon-700 text-gold-300"><FileText className="h-5 w-5" /></span>
              <div>
                <h2 className="font-display text-xl font-bold text-ink">Result Portal</h2>
                <p className="text-xs text-ink-light">Only published and verified results are shown</p>
              </div>
            </div>

            {optionsError && (
              <p className="mt-4 rounded-lg bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
                Result options could not be refreshed. <button type="button" className="font-semibold underline" onClick={refetch}>Retry</button>
              </p>
            )}

            <div className="mt-5 space-y-4">
              <Field label="Examination Session" htmlFor="sessionId" required>
                <select id="sessionId" className="input" value={sessionId} onChange={(e) => setSessionId(e.target.value)} disabled={loadingOptions}>
                  <option value="">{loadingOptions ? 'Loading sessions…' : sessions.length ? 'Select examination session' : 'No published sessions yet'}</option>
                  {sessions.map((s) => (
                    <option key={s._id} value={s._id}>{s.name} ({s.academicYear})</option>
                  ))}
                </select>
              </Field>

              <Field label="Course / Programme" htmlFor="courseId" required>
                <select id="courseId" className="input" value={courseId} onChange={(e) => setCourseId(e.target.value)} disabled={loadingOptions}>
                  <option value="">{courses.length ? 'Select course' : 'Select a session first'}</option>
                  {courses.map((c) => (
                    <option key={c._id} value={c._id}>{c.name} ({c.code})</option>
                  ))}
                </select>
              </Field>

              <Field label="Enrollment Number" htmlFor="enrollmentNo" required hint="Example: WBB2026001">
                <input
                  id="enrollmentNo"
                  className="input font-mono uppercase"
                  value={enrollmentNo}
                  onChange={(e) => setEnrollmentNo(e.target.value.toUpperCase())}
                  placeholder="Enter your enrollment number"
                  autoComplete="off"
                  spellCheck={false}
                />
              </Field>
            </div>

            {error && (
              <div role="alert" className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <Button type="submit" className="mt-5 w-full" size="lg" loading={submitting} icon={Search}>
              {submitting ? 'Checking…' : 'Check Result'}
            </Button>

            <p className="mt-4 text-center text-xs text-ink-light">
              Want to verify a downloaded marksheet? <Link to="/verify-result" className="link-underline">Verify Marksheet</Link>
            </p>
          </form>

          <div className="mt-5">
            <Callout title="Result not showing?">
              Results appear only after they are approved, verified and published by the Examination Controller. If you have recently appeared for an examination, please check again after the announced result date.
            </Callout>
          </div>
        </div>

        <div className="min-w-0">
          {submitting && (
            <div className="card flex min-h-[280px] items-center justify-center p-10">
              <Spinner className="h-8 w-8" label="Looking up your result…" />
            </div>
          )}

          {!submitting && results === null && (
            <div className="card flex min-h-[320px] flex-col items-center justify-center p-10 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-cream-200 text-maroon-700"><FileText className="h-7 w-7" /></span>
              <h3 className="mt-4 font-display text-xl font-bold text-ink">Your marksheet will appear here</h3>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-light">
                Fill in the form to view your official marksheet. You can download the PDF, print it, or verify it using its unique Verification ID.
              </p>
              <div className="mt-6 grid w-full max-w-md gap-2 text-left text-xs text-ink-light sm:grid-cols-3">
                {[['1', 'Choose session & course'], ['2', 'Enter enrollment number'], ['3', 'View & download marksheet']].map(([n, t]) => (
                  <div key={n} className="rounded-lg border border-line bg-cream-50 p-3">
                    <span className="font-mono text-[10px] font-bold text-gold-700">STEP {n}</span>
                    <p className="mt-1 font-medium text-ink">{t}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {!submitting && results?.length > 0 && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-2xl font-bold text-ink">Official Marksheet</h2>
                <span className="badge bg-emerald-50 px-3 py-1 text-emerald-700">{results.length} published result{results.length > 1 ? 's' : ''}</span>
              </div>

              {loadingSheets && Object.keys(marksheets).length === 0 && (
                <div className="card flex justify-center py-12"><Spinner label="Preparing marksheet…" /></div>
              )}

              {results.map((r) => {
                const sheet = marksheets[r.verificationId];
                return (
                  <div key={r.id || r.verificationId} className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-ink">{r.studentName}</span>
                      <span className={`badge ${STATUS_BADGE[r.status] || 'bg-slate-100 text-slate-600'}`}>{r.status}</span>
                      <div className="ml-auto flex flex-wrap gap-2">
                        <a href={publicApi.marksheetUrl(r.verificationId)} className="btn-primary btn-sm" download><Download className="h-4 w-4" />Download PDF</a>
                        <Button size="sm" variant="outline" icon={Printer} disabled={!sheet} onClick={() => handlePrint(sheet)}>Print Marksheet</Button>
                        <Link to={`/verify-result/${r.verificationId}`} className="btn-outline btn-sm"><ShieldCheck className="h-4 w-4" />Verify Result</Link>
                      </div>
                    </div>
                    {sheet
                      ? <OfficialMarksheet marksheet={sheet} />
                      : <div className="card flex justify-center py-10"><Spinner label="Loading marksheet…" /></div>}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {printing && <MarksheetPrintPortal marksheet={printing} />}
    </>
  );
}
