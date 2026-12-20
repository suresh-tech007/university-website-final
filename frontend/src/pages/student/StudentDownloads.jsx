import { useCallback, useMemo, useState } from 'react';
import { Download, FileText, FolderOpen } from 'lucide-react';
import { studentApi } from '../../services/endpoints.js';
import { useQuery } from '../../hooks/useQuery.js';
import { Spinner, ErrorState, EmptyState } from '../../components/ui/index.jsx';
import { DOCUMENT_CATEGORIES } from '../../utils/constants.js';
import { formatDate, formatFileSize } from '../../utils/format.js';

export default function StudentDownloads() {
  const fetcher = useCallback(() => studentApi.documents(), []);
  const { data: documents, loading, error, refetch } = useQuery(fetcher, []);
  const list = documents || [];
  const [category, setCategory] = useState('');

  const categories = useMemo(() => {
    const present = new Set(list.map((d) => d.category).filter(Boolean));
    return DOCUMENT_CATEGORIES.filter((c) => present.has(c));
  }, [list]);

  const filtered = useMemo(
    () => (category ? list.filter((d) => d.category === category) : list),
    [list, category]
  );

  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow">Resources</p>
        <h1 className="mt-1 font-display text-2xl font-bold text-ink sm:text-3xl">Downloads</h1>
        <p className="mt-1 text-sm text-ink-light">Admission and examination forms, syllabus, academic regulations, University notifications and circulars.</p>
      </div>

      <div className="card overflow-hidden">
        {categories.length > 0 && (
          <div className="flex flex-wrap gap-2 border-b border-line p-4">
            <button type="button" onClick={() => setCategory('')} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${category === '' ? 'bg-maroon-700 text-white' : 'bg-cream-100 text-ink-light hover:bg-cream-200'}`}>All ({list.length})</button>
            {categories.map((c) => (
              <button key={c} type="button" onClick={() => setCategory(c)} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${category === c ? 'bg-maroon-700 text-white' : 'bg-cream-100 text-ink-light hover:bg-cream-200'}`}>{c}</button>
            ))}
          </div>
        )}

        {loading && !documents && <div className="flex justify-center py-16"><Spinner className="h-8 w-8" label="Loading documents…" /></div>}
        {error && !documents && <ErrorState message="Could not load documents." onRetry={refetch} />}
        {!loading && !error && filtered.length === 0 && (
          <EmptyState icon={FolderOpen} title="No documents available" description={category ? `No documents are available in the ${category} category yet.` : 'Forms, syllabus and notifications published by the University will appear here.'} />
        )}

        {filtered.length > 0 && (
          <ul className="divide-y divide-line/70">
            {filtered.map((d) => (
              <li key={d._id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-maroon-50 text-maroon-700"><FileText className="h-5 w-5" /></span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-ink">{d.title}</p>
                  {d.description && <p className="mt-0.5 text-xs text-ink-light">{d.description}</p>}
                  <p className="mt-1 text-[11px] text-ink-muted"><span className="badge mr-2 bg-cream-200 text-[10px] text-ink-light">{d.category}</span>{d.file?.originalName || 'File'}{d.file?.size ? ` · ${formatFileSize(d.file.size)}` : ''} · Uploaded {formatDate(d.createdAt)}</p>
                </div>
                <a href={d.file?.url} target="_blank" rel="noreferrer" download className="btn-outline btn-sm shrink-0"><Download className="h-4 w-4" />Download</a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
