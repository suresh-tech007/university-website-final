import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Download, FileText, Eye } from 'lucide-react';
import { publicApi } from '../../services/endpoints.js';
import { useQuery, useDebounce } from '../../hooks/useQuery.js';
import { PageHero, NoticeList } from '../../components/public/index.jsx';
import { Pagination, Button, Spinner } from '../../components/ui/index.jsx';
import { formatDate } from '../../utils/format.js';
import { NOTICE_CATEGORIES, CATEGORY_BADGE } from '../../utils/constants.js';

export function Notices() {
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 400);

  const fetcher = useCallback(
    () => publicApi.notices({ page, limit: 10, category: category || undefined, search: debouncedSearch || undefined }),
    [page, category, debouncedSearch]
  );
  const { data: notices, meta, loading, error, refetch } = useQuery(fetcher, [page, category, debouncedSearch]);

  return (
    <>
      <PageHero
        eyebrow="Stay Informed"
        title="Notices & Announcements"
        subtitle="Official circulars, examination notices, admission announcements, result updates and recruitment notices from WBBVET University."
      />
      <section className="container-page py-12 sm:py-16">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => { setCategory(''); setPage(1); }}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${!category ? 'border-maroon-700 bg-maroon-700 text-white' : 'border-line bg-white text-ink-light hover:border-maroon-300'}`}
            >
              All
            </button>
            {NOTICE_CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => { setCategory(c); setPage(1); }}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${category === c ? 'border-maroon-700 bg-maroon-700 text-white' : 'border-line bg-white text-ink-light hover:border-maroon-300'}`}
              >
                {c}
              </button>
            ))}
          </div>
          <input
            type="search"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search notices…"
            className="input w-full lg:w-72"
            aria-label="Search notices"
          />
        </div>

        <div className="card mt-6 overflow-hidden px-5 sm:px-6">
          <NoticeList notices={notices?.notices} loading={loading && !notices} error={error} onRetry={refetch} />
          {notices?.notices?.length > 0 && (
            <div className="-mx-5 border-t border-line sm:-mx-6">
              <Pagination meta={meta} onPageChange={(p) => { setPage(p); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
            </div>
          )}
          {loading && notices && (
            <div className="flex justify-center pb-4"><Spinner label="Updating…" /></div>
          )}
        </div>
      </section>
    </>
  );
}

export function NoticeDetail() {
  const { idOrSlug } = useParams();
  const fetcher = useCallback(() => publicApi.notice(idOrSlug), [idOrSlug]);
  const { data: notice, loading, error, refetch } = useQuery(fetcher, [idOrSlug]);

  if (loading) {
    return <div className="flex min-h-[60vh] items-center justify-center"><Spinner className="h-8 w-8" label="Loading notice…" /></div>;
  }
  if (error || !notice) {
    return (
      <>
        <PageHero eyebrow="Notices" title="Notice not found" subtitle="This notice may have expired, been withdrawn or the link may be incorrect." />
        <div className="container-page py-12 text-center">
          <Link to="/notices" className="btn-primary"><ArrowLeft className="h-4 w-4" />Back to all notices</Link>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHero eyebrow={`${notice.category} Notice`} title={notice.title} subtitle={notice.summary} />
      <section className="container-page grid gap-10 py-12 sm:py-16 lg:grid-cols-[minmax(0,1fr)_300px]">
        <article className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-line pb-5 text-sm text-ink-light">
            <span className={`badge ${CATEGORY_BADGE[notice.category] || CATEGORY_BADGE.General}`}>{notice.category}</span>
            <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-4 w-4 text-gold-600" /> Published {formatDate(notice.publishDate)}</span>
            {notice.expiryDate && <span>Valid until {formatDate(notice.expiryDate)}</span>}
            <span className="inline-flex items-center gap-1.5"><Eye className="h-4 w-4 text-gold-600" /> {notice.views || 0} views</span>
          </div>

          {notice.attachment?.url && (
            <div className="mt-6 flex flex-col gap-3 rounded-xl border border-gold-300 bg-gold-50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-maroon-700 text-white"><FileText className="h-5 w-5" /></span>
                <div>
                  <p className="text-sm font-semibold text-ink">{notice.attachment.originalName || 'Notice attachment'}</p>
                  <p className="text-xs text-ink-light">Official PDF attachment</p>
                </div>
              </div>
              <a href={notice.attachment.url} target="_blank" rel="noreferrer" className="btn-primary btn-sm">
                <Download className="h-4 w-4" /> View / Download
              </a>
            </div>
          )}

          <div className="public-prose mt-7">
            {String(notice.content || '').split(/\n{2,}/).filter(Boolean).map((para, i) => (
              <p key={i} className={i === 0 ? 'text-[17px] text-ink sm:text-lg' : undefined}>{para}</p>
            ))}
          </div>

          <div className="mt-10 border-t border-line pt-6">
            <Link to="/notices" className="btn-outline"><ArrowLeft className="h-4 w-4" />Back to all notices</Link>
          </div>
        </article>

        <aside className="hidden lg:block">
          <div className="card sticky top-24 overflow-hidden">
            <div className="bg-maroon-800 px-5 py-3.5"><p className="font-display text-base font-bold text-white">Quick Links</p></div>
            <ul className="divide-y divide-line/70 text-sm">
              {[['All Notices', '/notices'], ['Check Result', '/results'], ['Verify Marksheet', '/verify-result'], ['Downloads', '/downloads'], ['Academic Calendar', '/academic-calendar'], ['Contact Us', '/contact']].map(([label, to]) => (
                <li key={to}><Link to={to} className="block px-5 py-3 font-medium text-ink-light hover:bg-cream-100 hover:text-maroon-800">{label}</Link></li>
              ))}
            </ul>
          </div>
        </aside>
      </section>
    </>
  );
}
