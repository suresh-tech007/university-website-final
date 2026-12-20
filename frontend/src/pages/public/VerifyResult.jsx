import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, BadgeCheck, Download, FileText, Printer, Search, ShieldCheck, ShieldX } from 'lucide-react';
import { publicApi } from '../../services/endpoints.js';
import { PageHero } from '../../components/public/index.jsx';
import OfficialMarksheet, { MarksheetPrintPortal } from '../../components/public/OfficialMarksheet.jsx';
import { Button, Spinner } from '../../components/ui/index.jsx';
import { formatDate, getErrorMessage } from '../../utils/format.js';
import { STATUS_BADGE } from '../../utils/constants.js';

export default function VerifyResult() {
  const { verificationId: paramId } = useParams();
  const navigate = useNavigate();
  const [input, setInput] = useState(paramId || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState(null);
  const [marksheet, setMarksheet] = useState(null);
  const [printing, setPrinting] = useState(false);

  const verify = useCallback(async (id) => {
    const value = String(id || '').trim().toUpperCase();
    if (!value) { setError('Please enter a verification ID.'); return; }
    setLoading(true);
    setError('');
    setData(null);
    setMarksheet(null);
    try {
      const result = await publicApi.verify(value);
      setData(result);
      if (result?.valid) {
        // Same shared marksheet template used by the student page and the PDF.
        publicApi.marksheetData(result.verificationId)
          .then((sheet) => setMarksheet(sheet))
          .catch(() => setMarksheet(null));
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Unable to verify right now. Please try again.'));
    } finally {
      setLoading(false);
    }
  }, []);

  const handlePrint = () => {
    if (!marksheet) return;
    setPrinting(true);
    setTimeout(() => {
      document.body.classList.add('printing');
      window.print();
      document.body.classList.remove('printing');
      setPrinting(false);
    }, 150);
  };

  useEffect(() => {
    if (paramId) {
      setInput(paramId.toUpperCase());
      verify(paramId);
    }
  }, [paramId, verify]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const value = input.trim().toUpperCase();
    if (!value) { setError('Please enter a verification ID.'); return; }
    if (value === (paramId || '').toUpperCase()) verify(value);
    else navigate(`/verify-result/${encodeURIComponent(value)}`);
  };

  return (
    <>
      <PageHero
        eyebrow="Marksheet Authentication"
        title="Verify a Marksheet"
        subtitle="Every WBBVET University marksheet carries a unique Verification ID and a QR code. Enter the ID printed on the marksheet to confirm its authenticity."
      />
      <section className="container-page grid gap-8 py-12 sm:py-16 lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)]">
        <div>
          <form onSubmit={handleSubmit} className="card p-6" noValidate>
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-maroon-700 text-gold-300"><ShieldCheck className="h-5 w-5" /></span>
              <div>
                <h2 className="font-display text-xl font-bold text-ink">Verification</h2>
                <p className="text-xs text-ink-light">Format: WBBVET-XXXXX-XXXXX</p>
              </div>
            </div>
            <label htmlFor="verificationId" className="label mt-5">Verification ID</label>
            <div className="flex gap-2">
              <input
                id="verificationId"
                value={input}
                onChange={(e) => setInput(e.target.value.toUpperCase())}
                placeholder="WBBVET-XXXXX-XXXXX"
                className="input font-mono uppercase"
                autoComplete="off"
                spellCheck={false}
              />
              <Button type="submit" loading={loading} icon={Search} className="shrink-0">Verify</Button>
            </div>
            <p className="label-hint">Scan the QR code on a marksheet to open this page with the ID filled in automatically.</p>
            {error && (
              <div role="alert" className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><span>{error}</span>
              </div>
            )}
            <div className="mt-6 rounded-lg border border-line bg-cream-50 p-4 text-xs leading-relaxed text-ink-light">
              <p className="font-semibold text-ink">What this check confirms</p>
              <ul className="mt-2 space-y-1.5">
                <li>• The marksheet was issued by WBBVET University and is published.</li>
                <li>• The student name, enrollment number, course, session and term match University records.</li>
                <li>• The total marks, percentage, grade and result status are authentic.</li>
              </ul>
            </div>
          </form>
        </div>

        <div className="min-w-0">
          {loading && (
            <div className="card flex min-h-[280px] items-center justify-center p-10"><Spinner className="h-8 w-8" label="Verifying marksheet…" /></div>
          )}

          {!loading && !data && (
            <div className="card flex min-h-[280px] flex-col items-center justify-center p-10 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-cream-200 text-maroon-700"><ShieldCheck className="h-7 w-7" /></span>
              <h3 className="mt-4 font-display text-xl font-bold text-ink">Instant, secure verification</h3>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-light">
                Employers, institutions and students can confirm the authenticity of any marksheet in seconds. Only published records are verifiable, and no private information is exposed.
              </p>
            </div>
          )}

          {!loading && data && !data.valid && (
            <div className="card border-red-200 p-8 text-center" role="alert">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-600"><ShieldX className="h-7 w-7" /></span>
              <h3 className="mt-4 font-display text-2xl font-bold text-red-800">Verification failed</h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-light">
                {data.message || 'No published marksheet matches this verification ID.'} Please check the ID for typing errors. If the problem persists, contact the University examination office.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                <Link to="/verify-result" className="btn-outline btn-sm">Try another ID</Link>
                <Link to="/contact" className="btn-primary btn-sm">Contact Examination Office</Link>
              </div>
            </div>
          )}

          {!loading && data?.valid && (
            <div className="card overflow-hidden">
              <div className="flex items-center gap-3 border-b border-emerald-200 bg-emerald-50 px-5 py-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white"><BadgeCheck className="h-6 w-6" /></span>
                <div>
                  <h3 className="font-display text-xl font-bold text-emerald-900">Verified — Authentic Marksheet</h3>
                  <p className="text-xs text-emerald-800">This record matches WBBVET University&apos;s published results.</p>
                </div>
              </div>
              <dl className="grid gap-x-6 gap-y-4 px-5 py-5 sm:grid-cols-2">
                {[
                  ['Student Name', data.studentName],
                  ['Enrollment Number', data.enrollmentNo],
                  ['Course / Programme', data.courseName],
                  ['Study Centre', data.centreName || '—'],
                  ['Examination Session', data.examSessionName],
                  ['Academic Year', data.academicYear || '—'],
                  ['Term', data.termLabel],
                  ['Date of Issue', formatDate(data.issueDate)],
                  ['Total Marks', `${data.totalObtained} / ${data.totalMax}`],
                  ['Percentage', `${Number(data.percentage || 0).toFixed(2)}%`],
                  ['Overall Grade', data.grade || '—'],
                  ['Verification ID', data.verificationId],
                ].map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">{k}</dt>
                    <dd className={`mt-0.5 text-sm font-semibold text-ink ${k === 'Enrollment Number' || k === 'Verification ID' ? 'font-mono' : ''}`}>{v}</dd>
                  </div>
                ))}
                <div>
                  <dt className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">Result Status</dt>
                  <dd className="mt-1"><span className={`badge ${STATUS_BADGE[data.status] || 'bg-slate-100 text-slate-600'}`}>{data.status}</span></dd>
                </div>
              </dl>
              <div className="flex flex-wrap items-center gap-2 border-t border-line bg-cream-50 px-5 py-4">
                <a href={publicApi.marksheetUrl(data.verificationId)} className="btn-primary btn-sm" download><Download className="h-4 w-4" />Download Marksheet PDF</a>
                <Button size="sm" variant="outline" icon={Printer} disabled={!marksheet} onClick={handlePrint}>Print Marksheet</Button>
                <Link to="/results" className="btn-outline btn-sm"><FileText className="h-4 w-4" />Check Another Result</Link>
              </div>
              <div className="border-t border-line bg-cream-50/60 px-5 py-5">
                <p className="mb-3 text-[10px] font-bold uppercase tracking-wider text-ink-muted">Official Marksheet · Version {data.marksheetVersion || 1}{data.marksheetNumber ? ` · ${data.marksheetNumber}` : ''}</p>
                {marksheet
                  ? <OfficialMarksheet marksheet={marksheet} />
                  : <div className="flex justify-center py-8"><Spinner label="Preparing marksheet…" /></div>}
              </div>
            </div>
          )}
        </div>
      </section>

      {printing && marksheet && <MarksheetPrintPortal marksheet={marksheet} />}
    </>
  );
}
