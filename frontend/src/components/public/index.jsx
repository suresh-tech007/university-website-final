import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, AlertCircle, CalendarDays, FileText, ArrowRight } from 'lucide-react';
import { useQuery } from '../../hooks/useQuery.js';
import { publicApi } from '../../services/endpoints.js';
import { Spinner, Button, EmptyState } from '../ui/index.jsx';
import { formatDate } from '../../utils/format.js';
import { CATEGORY_BADGE } from '../../utils/constants.js';

export function PageHero({ eyebrow, title, subtitle, children }) {
  return (
    <section className="relative overflow-hidden border-b border-line bg-maroon-900 text-cream-100">
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.13]"
        style={{
          backgroundImage: 'radial-gradient(circle at 1px 1px, #E4C069 1px, transparent 0)',
          backgroundSize: '22px 22px',
        }}
        aria-hidden="true"
      />
      <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-gold-500/15 blur-3xl" aria-hidden="true" />
      <div className="container-page relative py-12 sm:py-16 lg:py-20">
        <nav aria-label="Breadcrumb" className="mb-5 flex flex-wrap items-center gap-1.5 text-xs font-medium text-cream-100/70">
          <Link to="/" className="hover:text-gold-300">Home</Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="text-gold-300">{title}</span>
        </nav>
        {eyebrow && <p className="font-mono text-[11px] font-medium uppercase tracking-[0.24em] text-gold-400">{eyebrow}</p>}
        <h1 className="mt-2.5 max-w-4xl text-balance font-display text-3xl font-bold leading-tight text-white sm:text-4xl lg:text-5xl">{title}</h1>
        {subtitle && <p className="mt-4 max-w-2xl text-base leading-relaxed text-cream-100/80 sm:text-lg">{subtitle}</p>}
        {children && <div className="mt-7">{children}</div>}
      </div>
      <div className="h-1.5 w-full bg-gradient-to-r from-gold-600 via-gold-400 to-gold-600" aria-hidden="true" />
    </section>
  );
}

export function ProseSections({ body, sections = [] }) {
  return (
    <div className="public-prose max-w-3xl">
      {body && String(body).split(/\n{2,}/).map((para, i) => (
        <p key={i} className={i === 0 ? 'text-[17px] text-ink sm:text-lg' : undefined}>{para}</p>
      ))}
      {sections?.map((section, i) => (
        <div key={i} className="mt-9">
          {section.heading && <h2>{section.heading}</h2>}
          {section.body && String(section.body).split(/\n+/).map((para, j) => <p key={j}>{para}</p>)}
          {Array.isArray(section.items) && section.items.length > 0 && (
            <ul>
              {section.items.map((item, j) => <li key={j}>{item}</li>)}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}

export function ContentPage({ pageKey, eyebrow, fallbackTitle, children }) {
  const fetcher = useCallback(() => publicApi.page(pageKey), [pageKey]);
  const { data: page, loading, error, refetch } = useQuery(fetcher, [pageKey]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner className="h-8 w-8" label="Loading page…" />
      </div>
    );
  }
  if (error) {
    return (
      <>
        <PageHero eyebrow={eyebrow} title={fallbackTitle} />
        <div className="container-page py-16">
          <div className="card mx-auto max-w-lg p-8 text-center">
            <AlertCircle className="mx-auto h-8 w-8 text-maroon-700" />
            <p className="mt-3 font-semibold text-ink">This page could not be loaded.</p>
            <p className="mt-1 text-sm text-ink-light">Please check your connection and try again.</p>
            <Button className="mt-5" onClick={refetch}>Try again</Button>
          </div>
        </div>
      </>
    );
  }
  return (
    <>
      <PageHero eyebrow={eyebrow} title={page?.title || fallbackTitle} subtitle={page?.subtitle} />
      <section className="container-page grid gap-12 py-12 sm:py-16 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div>
          <ProseSections body={page?.body} sections={page?.sections} />
          {children}
        </div>
        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-4">
            <div className="card overflow-hidden">
              <div className="bg-maroon-800 px-5 py-3.5">
                <p className="font-display text-base font-bold text-white">Helpful Links</p>
              </div>
              <ul className="divide-y divide-line/70 text-sm">
                {[
                  ['Check Examination Result', '/results'],
                  ['Verify a Marksheet', '/verify-result'],
                  ['Notices & Announcements', '/notices'],
                  ['Downloads', '/downloads'],
                  ['Student Portal', '/student/login'],
                  ['Contact Us', '/contact'],
                ].map(([label, to]) => (
                  <li key={to}>
                    <Link to={to} className="flex items-center justify-between gap-2 px-5 py-3 font-medium text-ink-light transition hover:bg-cream-100 hover:text-maroon-800">
                      {label} <ArrowRight className="h-3.5 w-3.5 text-gold-600" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-gold-200 bg-gold-50 p-5">
              <p className="eyebrow text-gold-700">Admissions Helpline</p>
              <p className="mt-2 font-display text-xl font-bold text-maroon-900">+91 3482 000 000</p>
              <p className="mt-1 text-xs text-ink-light">Mon – Sat, 10:00 AM – 5:00 PM</p>
            </div>
          </div>
        </aside>
      </section>
    </>
  );
}

export function NoticeItem({ notice }) {
  const href = `/notices/${notice.slug || notice._id}`;
  return (
    <article className="group flex flex-col gap-2 border-b border-line/70 py-4 last:border-b-0 sm:flex-row sm:items-start sm:gap-5">
      <div className="flex shrink-0 items-center gap-2 sm:w-36">
        <CalendarDays className="h-4 w-4 text-gold-600" />
        <time className="text-xs font-semibold text-ink-light" dateTime={notice.publishDate}>{formatDate(notice.publishDate)}</time>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`badge ${CATEGORY_BADGE[notice.category] || CATEGORY_BADGE.General}`}>{notice.category}</span>
          {notice.isPinned && <span className="badge bg-maroon-700 text-white">Pinned</span>}
          {notice.attachment?.url && <span className="badge bg-cream-200 text-ink-light"><FileText className="h-3 w-3" /> PDF</span>}
        </div>
        <h3 className="mt-1.5 font-display text-lg font-bold leading-snug text-ink">
          <Link to={href} className="transition group-hover:text-maroon-700">{notice.title}</Link>
        </h3>
        {notice.summary && <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-ink-light">{notice.summary}</p>}
      </div>
      <Link to={href} className="inline-flex shrink-0 items-center gap-1 self-start text-xs font-semibold text-maroon-700 hover:text-maroon-900 sm:mt-1">
        Read more <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </article>
  );
}

export function NoticeList({ notices, loading, error, onRetry }) {
  if (loading) return <div className="flex justify-center py-12"><Spinner label="Loading notices…" /></div>;
  if (error) return <div className="py-10 text-center text-sm text-ink-light">Could not load notices. <button className="link-underline" onClick={onRetry}>Retry</button></div>;
  if (!notices?.length) return <EmptyState icon={FileText} title="No notices found" description="Try a different category or search term." />;
  return <div>{notices.map((n) => <NoticeItem key={n._id} notice={n} />)}</div>;
}

export function Callout({ title, children, tone = 'gold' }) {
  const tones = {
    gold: 'border-gold-300 bg-gold-50',
    maroon: 'border-maroon-200 bg-maroon-50',
    cream: 'border-line bg-cream-100',
  };
  return (
    <div className={`rounded-xl border-l-4 p-5 ${tones[tone]}`}>
      {title && <p className="font-display text-base font-bold text-ink">{title}</p>}
      <div className="mt-1.5 text-sm leading-relaxed text-ink-light">{children}</div>
    </div>
  );
}
