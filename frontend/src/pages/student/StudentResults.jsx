import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Award, Download, Printer, ShieldCheck } from 'lucide-react';
import { studentApi } from '../../services/endpoints.js';
import { useQuery } from '../../hooks/useQuery.js';
import { Button, Spinner, ErrorState, EmptyState } from '../../components/ui/index.jsx';
import OfficialMarksheet, { MarksheetPrintPortal } from '../../components/public/OfficialMarksheet.jsx';
import { STATUS_BADGE } from '../../utils/constants.js';
import { formatDate, getErrorMessage, triggerBlobDownload } from '../../utils/format.js';

export default function StudentResults() {
  const fetcher = useCallback(() => studentApi.results(), []);
  const { data: results, loading, error, refetch } = useQuery(fetcher, []);
  const list = useMemo(() => results || [], [results]);

  const [sheets, setSheets] = useState({});
  const [loadingSheets, setLoadingSheets] = useState(false);
  const [downloadingId, setDownloadingId] = useState(null);
  const [printing, setPrinting] = useState(null);

  // Load the same official marksheet DTO that the PDF is generated from.
  useEffect(() => {
    if (!list.length) { setSheets({}); return undefined; }
    let cancelled = false;
    setLoadingSheets(true);
    Promise.all(list.map((r) => studentApi.marksheetData(r._id)
      .then((sheet) => [r._id, sheet])
      .catch(() => [r._id, null])))
      .then((pairs) => { if (!cancelled) setSheets(Object.fromEntries(pairs)); })
      .finally(() => { if (!cancelled) setLoadingSheets(false); });
    return () => { cancelled = true; };
  }, [list]);

  const downloadPdf = async (row) => {
    setDownloadingId(row._id);
    try {
      const res = await studentApi.downloadMarksheet(row._id);
      triggerBlobDownload(res.data, `marksheet-${row.verificationId || row._id}.pdf`);
      toast.success('Marksheet downloaded');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not download the marksheet'));
    } finally {
      setDownloadingId(null);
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
    <div className="space-y-5">
      <div>
        <p className="eyebrow">Examination</p>
        <h1 className="mt-1 font-display text-2xl font-bold text-ink sm:text-3xl">My Results</h1>
        <p className="mt-1 text-sm text-ink-light">Your official published marksheets. Download the PDF, print the marksheet or share its verification link.</p>
      </div>

      {loading && !results && <div className="card flex justify-center py-16"><Spinner className="h-8 w-8" label="Loading your results…" /></div>}
      {error && !results && <div className="card"><ErrorState message="Could not load your results." onRetry={refetch} /></div>}
      {!loading && !error && list.length === 0 && (
        <div className="card">
          <EmptyState icon={Award} title="No published results yet" description="Your results will appear here as soon as the University verifies and publishes them. If you have recently appeared in an examination, please check back later." />
        </div>
      )}

      {list.length > 0 && (
        <div className="space-y-7">
          {list.map((r) => {
            const sheet = sheets[r._id];
            return (
              <div key={r._id} className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="min-w-0">
                    <p className="font-mono text-[11px] font-medium uppercase tracking-wider text-gold-700">{r.examSessionName}{r.academicYear ? ` · ${r.academicYear}` : ''}</p>
                    <h2 className="font-display text-lg font-bold text-ink">{r.termLabel || `Term ${r.term}`} · {r.courseName}</h2>
                  </div>
                  <span className={`badge ${STATUS_BADGE[r.status] || 'bg-slate-100 text-slate-600'}`}>{r.status}</span>
                  <span className="ml-auto text-xs text-ink-muted">Issued {formatDate(r.issueDate)}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button size="sm" icon={Download} loading={downloadingId === r._id} onClick={() => downloadPdf(r)}>Download PDF</Button>
                  <Button size="sm" variant="outline" icon={Printer} disabled={!sheet} onClick={() => handlePrint(sheet)}>Print Marksheet</Button>
                  <Link to={`/verify-result/${r.verificationId}`} className="btn-outline btn-sm"><ShieldCheck className="h-4 w-4" />Verify Result</Link>
                  <span className="ml-auto hidden items-center gap-1.5 text-[11px] text-ink-muted sm:inline-flex">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />Verification ID: <span className="font-mono font-semibold text-ink-light">{r.verificationId}</span>
                  </span>
                </div>
                {sheet
                  ? <OfficialMarksheet marksheet={sheet} />
                  : (
                    <div className="card flex justify-center py-12">
                      <Spinner label={loadingSheets ? 'Preparing marksheet…' : 'Marksheet unavailable'} />
                    </div>
                  )}
              </div>
            );
          })}
        </div>
      )}

      {printing && <MarksheetPrintPortal marksheet={printing} />}
    </div>
  );
}
