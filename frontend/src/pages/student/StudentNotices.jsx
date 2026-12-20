import { useCallback, useMemo, useState } from 'react';
import { Bell, ChevronDown, ChevronUp, ExternalLink, Paperclip, Pin } from 'lucide-react';
import { studentApi } from '../../services/endpoints.js';
import { useQuery } from '../../hooks/useQuery.js';
import { Spinner, ErrorState, EmptyState } from '../../components/ui/index.jsx';
import { CATEGORY_BADGE, NOTICE_CATEGORIES } from '../../utils/constants.js';
import { formatDate } from '../../utils/format.js';

export default function StudentNotices() {
  const fetcher = useCallback(() => studentApi.notices(), []);
  const { data: notices, loading, error, refetch } = useQuery(fetcher, []);
  const list = notices || [];
  const [category, setCategory] = useState('');
  const [openId, setOpenId] = useState(null);

  const categories = useMemo(() => {
    const present = new Set(list.map((n) => n.category).filter(Boolean));
    return NOTICE_CATEGORIES.filter((c) => present.has(c));
  }, [list]);

  const filtered = useMemo(
    () => (category ? list.filter((n) => n.category === category) : list),
    [list, category]
  );

  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow">Announcements</p>
        <h1 className="mt-1 font-display text-2xl font-bold text-ink sm:text-3xl">Notices & Announcements</h1>
        <p className="mt-1 text-sm text-ink-light">Important announcements from the University — admissions, examinations, results and academic circulars.</p>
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

        {loading && !notices && <div className="flex justify-center py-16"><Spinner className="h-8 w-8" label="Loading notices…" /></div>}
        {error && !notices && <ErrorState message="Could not load notices." onRetry={refetch} />}
        {!loading && !error && filtered.length === 0 && (
          <EmptyState icon={Bell} title="No notices right now" description={category ? `There are no active notices in the ${category} category.` : 'New announcements from the University will appear here.'} />
        )}

        {filtered.length > 0 && (
          <ul className="divide-y divide-line/70">
            {filtered.map((n) => {
              const isOpen = openId === n._id;
              return (
                <li key={n._id}>
                  <button type="button" onClick={() => setOpenId(isOpen ? null : n._id)} className="flex w-full items-start gap-3 px-5 py-4 text-left transition hover:bg-cream-50" aria-expanded={isOpen}>
                    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-maroon-50 text-maroon-700"><Bell className="h-4 w-4" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        {n.isPinned && <Pin className="h-3.5 w-3.5 fill-gold-400 text-gold-600" />}
                        <span className="font-semibold text-ink">{n.title}</span>
                        <span className={`badge ${CATEGORY_BADGE[n.category] || 'bg-slate-100 text-slate-700'}`}>{n.category}</span>
                      </span>
                      <span className="mt-1 block text-xs text-ink-muted">Published {formatDate(n.publishDate)}{n.expiryDate ? ` · Valid till ${formatDate(n.expiryDate)}` : ''}</span>
                      {!isOpen && n.summary && <span className="mt-1.5 block line-clamp-2 text-sm text-ink-light">{n.summary}</span>}
                    </span>
                    <span className="mt-1 shrink-0 text-ink-muted">{isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}</span>
                  </button>
                  {isOpen && (
                    <div className="border-t border-dashed border-line bg-cream-50/60 px-5 py-4 sm:pl-[68px]">
                      {n.summary && <p className="mb-3 text-sm font-medium text-ink">{n.summary}</p>}
                      <div className="whitespace-pre-line text-sm leading-relaxed text-ink-light">{n.content}</div>
                      {n.attachment?.url && (
                        <a href={n.attachment.url} target="_blank" rel="noreferrer" className="btn-outline btn-sm mt-4">
                          <Paperclip className="h-4 w-4" />{n.attachment.originalName || 'View attachment'}<ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
