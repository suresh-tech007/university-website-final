import { useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Download, FileText, Search, ArrowRight, ExternalLink, ImageOff } from 'lucide-react';
import { publicApi } from '../../services/endpoints.js';
import { useQuery } from '../../hooks/useQuery.js';
import { PageHero, Callout } from '../../components/public/index.jsx';
import { Spinner, EmptyState, ErrorState, Modal } from '../../components/ui/index.jsx';
import { formatDate, formatFileSize } from '../../utils/format.js';
import { DOCUMENT_CATEGORIES, CATEGORY_BADGE } from '../../utils/constants.js';
import { useState } from 'react';

/* ----------------------------- Academic Calendar ---------------------------- */

export function AcademicCalendar() {
  const fetcher = useCallback(() => publicApi.calendar(), []);
  const { data: events, loading, error, refetch } = useQuery(fetcher, []);
  const grouped = useMemo(() => {
    const map = new Map();
    (events || []).forEach((ev) => {
      const d = new Date(ev.startDate);
      const key = d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(ev);
    });
    return [...map.entries()];
  }, [events]);

  return (
    <>
      <PageHero
        eyebrow="Academics"
        title="Academic Calendar"
        subtitle="Key dates for admissions, commencement of classes, internal assessment, examinations and publication of results."
      />
      <section className="container-page grid gap-10 py-12 sm:py-16 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div>
          {loading && <div className="flex justify-center py-12"><Spinner label="Loading calendar…" /></div>}
          {error && <ErrorState message="Could not load the academic calendar." onRetry={refetch} />}
          {!loading && !error && grouped.length === 0 && (
            <div className="card"><EmptyState icon={CalendarDays} title="No calendar events published" description="The academic calendar for the current session will be published here shortly." /></div>
          )}
          <div className="space-y-8">
            {grouped.map(([month, list]) => (
              <div key={month}>
                <h2 className="flex items-center gap-2 font-display text-xl font-bold text-ink">
                  <CalendarDays className="h-5 w-5 text-maroon-700" /> {month}
                </h2>
                <div className="mt-3 space-y-3">
                  {list.map((ev) => (
                    <article key={ev._id} className="card flex gap-4 p-4 sm:p-5">
                      <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-lg bg-maroon-700 text-white">
                        <span className="font-display text-2xl font-bold leading-none">{new Date(ev.startDate).getDate()}</span>
                        <span className="mt-1 text-[10px] font-bold uppercase tracking-wider text-gold-300">{new Date(ev.startDate).toLocaleDateString('en-GB', { month: 'short' })}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`badge ${CATEGORY_BADGE[ev.category] || CATEGORY_BADGE.General}`}>{ev.category}</span>
                          {ev.endDate && <span className="text-xs font-medium text-ink-muted">Until {formatDate(ev.endDate)}</span>}
                        </div>
                        <h3 className="mt-1.5 font-display text-lg font-bold leading-snug text-ink">{ev.title}</h3>
                        {ev.description && <p className="mt-1 text-sm leading-relaxed text-ink-light">{ev.description}</p>}
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
        <aside className="hidden lg:block">
          <div className="card sticky top-24 overflow-hidden">
            <div className="bg-maroon-800 px-5 py-3.5"><p className="font-display text-base font-bold text-white">Related Pages</p></div>
            <ul className="divide-y divide-line/70 text-sm">
              {[['Examination Information', '/examinations'], ['Notices & Announcements', '/notices'], ['Downloads', '/downloads'], ['Check Result', '/results']].map(([label, to]) => (
                <li key={to}><Link to={to} className="flex items-center justify-between px-5 py-3 font-medium text-ink-light hover:bg-cream-100 hover:text-maroon-800">{label}<ArrowRight className="h-3.5 w-3.5 text-gold-600" /></Link></li>
              ))}
            </ul>
          </div>
        </aside>
      </section>
    </>
  );
}

/* --------------------------------- Downloads -------------------------------- */

export function Downloads() {
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const fetcher = useCallback(() => publicApi.documents({ category: category || undefined, search: search || undefined }), [category, search]);
  const { data: documents, loading, error, refetch } = useQuery(fetcher, [category, search]);
  const grouped = useMemo(() => {
    const map = new Map();
    (documents || []).forEach((doc) => {
      const key = doc.category || 'Other Documents';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(doc);
    });
    return [...map.entries()];
  }, [documents]);

  return (
    <>
      <PageHero
        eyebrow="Resources"
        title="Downloads"
        subtitle="Admission and examination forms, syllabus, academic regulations, University notifications and circulars."
      />
      <section className="container-page py-12 sm:py-16">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setCategory('')} className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${!category ? 'border-maroon-700 bg-maroon-700 text-white' : 'border-line bg-white text-ink-light hover:border-maroon-300'}`}>All Documents</button>
            {DOCUMENT_CATEGORIES.map((c) => (
              <button key={c} type="button" onClick={() => setCategory(c)} className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${category === c ? 'border-maroon-700 bg-maroon-700 text-white' : 'border-line bg-white text-ink-light hover:border-maroon-300'}`}>{c}</button>
            ))}
          </div>
          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search documents…" className="input pl-9" aria-label="Search documents" />
          </div>
        </div>

        {loading && <div className="flex justify-center py-16"><Spinner className="h-8 w-8" label="Loading documents…" /></div>}
        {error && <div className="mt-8"><ErrorState message="Could not load documents." onRetry={refetch} /></div>}
        {!loading && !error && grouped.length === 0 && (
          <div className="card mt-8"><EmptyState icon={Download} title="No documents found" description="No documents match your filter right now. Please check back soon." /></div>
        )}

        <div className="mt-8 space-y-10">
          {grouped.map(([cat, docs]) => (
            <div key={cat}>
              <h2 className="flex items-center gap-2 font-display text-xl font-bold text-ink">
                <span className="h-5 w-1 rounded-full bg-gold-500" /> {cat}
                <span className="ml-1 text-sm font-medium text-ink-muted">({docs.length})</span>
              </h2>
              <div className="card mt-3 divide-y divide-line/70 overflow-hidden">
                {docs.map((doc) => (
                  <div key={doc._id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3.5">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-maroon-50 text-maroon-700"><FileText className="h-5 w-5" /></span>
                      <div className="min-w-0">
                        <p className="font-semibold leading-snug text-ink">{doc.title}</p>
                        {doc.description && <p className="mt-0.5 text-sm leading-relaxed text-ink-light">{doc.description}</p>}
                        <p className="mt-1 text-xs text-ink-muted">
                          {formatDate(doc.createdAt)} · {formatFileSize(doc.file?.size)} · {doc.downloads || 0} downloads
                        </p>
                      </div>
                    </div>
                    <a href={publicApi.documentDownloadUrl(doc._id)} className="btn-primary btn-sm shrink-0 self-start sm:self-center">
                      <Download className="h-4 w-4" /> Download
                    </a>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

/* ---------------------------------- Gallery --------------------------------- */

export function Gallery() {
  const fetcher = useCallback(() => publicApi.gallery(), []);
  const { data: items, loading, error, refetch } = useQuery(fetcher, []);
  const [active, setActive] = useState(null);
  const [category, setCategory] = useState('All');
  const categories = useMemo(() => ['All', ...new Set((items || []).map((i) => i.category).filter(Boolean))], [items]);
  const filtered = useMemo(() => (category === 'All' ? items || [] : (items || []).filter((i) => i.category === category)), [items, category]);

  return (
    <>
      <PageHero
        eyebrow="Campus Life"
        title="Gallery"
        subtitle="Moments from our campuses, classrooms, laboratories, examinations and student events."
      />
      <section className="container-page py-12 sm:py-16">
        {categories.length > 1 && (
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => (
              <button key={c} type="button" onClick={() => setCategory(c)} className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${category === c ? 'border-maroon-700 bg-maroon-700 text-white' : 'border-line bg-white text-ink-light hover:border-maroon-300'}`}>{c}</button>
            ))}
          </div>
        )}
        {loading && <div className="flex justify-center py-16"><Spinner className="h-8 w-8" label="Loading gallery…" /></div>}
        {error && <div className="mt-8"><ErrorState message="Could not load the gallery." onRetry={refetch} /></div>}
        {!loading && !error && filtered.length === 0 && (
          <div className="card mt-8"><EmptyState icon={ImageOff} title="No photos yet" description="Photos from campus events and academic activities will appear here soon." /></div>
        )}
        {filtered.length > 0 && (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((item) => (
              <button key={item._id} type="button" onClick={() => setActive(item)} className="group relative overflow-hidden rounded-xl border border-line bg-white text-left shadow-card focus-visible:ring-2 focus-visible:ring-gold-500">
                <img src={item.imageUrl} alt={item.title} loading="lazy" className="aspect-[4/3] w-full object-cover transition duration-500 group-hover:scale-105" />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/85 via-ink/40 to-transparent p-4 pt-10">
                  <p className="font-display text-lg font-bold text-white">{item.title}</p>
                  {item.category && <p className="text-xs font-medium uppercase tracking-wider text-gold-300">{item.category}</p>}
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
      <Modal open={Boolean(active)} onClose={() => setActive(null)} title={active?.title || ''} description={active?.category} size="lg">
        {active && (
          <div>
            <img src={active.imageUrl} alt={active.title} className="max-h-[65vh] w-full rounded-lg object-contain" />
            {active.caption && <p className="mt-3 text-sm leading-relaxed text-ink-light">{active.caption}</p>}
          </div>
        )}
      </Modal>
    </>
  );
}

/* ------------------------------------ FAQ ----------------------------------- */

export function Faq() {
  const fetcher = useCallback(() => publicApi.faqs(), []);
  const { data: faqs, loading, error, refetch } = useQuery(fetcher, []);
  const [open, setOpen] = useState(null);
  const grouped = useMemo(() => {
    const map = new Map();
    (faqs || []).forEach((f) => {
      const key = f.category || 'General';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(f);
    });
    return [...map.entries()];
  }, [faqs]);

  return (
    <>
      <PageHero
        eyebrow="Help Centre"
        title="Frequently Asked Questions"
        subtitle="Quick answers about admissions, examinations, results, marksheets and the Student Portal."
      />
      <section className="container-page grid gap-10 py-12 sm:py-16 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div>
          {loading && <div className="flex justify-center py-12"><Spinner label="Loading FAQs…" /></div>}
          {error && <ErrorState message="Could not load FAQs." onRetry={refetch} />}
          {!loading && !error && grouped.length === 0 && (
            <div className="card"><EmptyState icon={FileText} title="No FAQs published yet" description="Please contact the University office for assistance." /></div>
          )}
          <div className="space-y-8">
            {grouped.map(([cat, list]) => (
              <div key={cat}>
                <h2 className="font-display text-xl font-bold text-ink">{cat}</h2>
                <div className="card mt-3 divide-y divide-line/70 overflow-hidden">
                  {list.map((faq) => {
                    const isOpen = open === faq._id;
                    return (
                      <div key={faq._id}>
                        <button
                          type="button"
                          onClick={() => setOpen(isOpen ? null : faq._id)}
                          aria-expanded={isOpen}
                          className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                        >
                          <span className="text-sm font-semibold text-ink sm:text-[15px]">{faq.question}</span>
                          <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-lg leading-none transition ${isOpen ? 'rotate-45 border-maroon-700 bg-maroon-700 text-white' : 'border-line text-maroon-700'}`}>+</span>
                        </button>
                        {isOpen && (
                          <div className="border-t border-line/60 bg-cream-50 px-5 py-4 text-sm leading-relaxed text-ink-light">
                            {String(faq.answer).split(/\n+/).map((p, i) => <p key={i} className={i ? 'mt-2' : undefined}>{p}</p>)}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
        <aside>
          <div className="card sticky top-24 p-6">
            <p className="eyebrow">Still have a question?</p>
            <h2 className="mt-1.5 font-display text-xl font-bold text-ink">Talk to the University office</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-light">Our team is available Monday to Saturday, 10:00 AM to 5:00 PM.</p>
            <div className="mt-4 flex flex-col gap-2">
              <Link to="/contact" className="btn-primary">Contact Us</Link>
              <Link to="/student/login" className="btn-outline">Student Portal</Link>
            </div>
            <div className="mt-5 border-t border-line pt-4 text-xs leading-relaxed text-ink-light">
              <p className="flex items-center gap-1.5"><ExternalLink className="h-3.5 w-3.5 text-gold-600" /> info@wbbvet.ac.in</p>
              <p className="mt-1 flex items-center gap-1.5"><ExternalLink className="h-3.5 w-3.5 text-gold-600" /> +91 3482 000 000</p>
            </div>
          </div>
        </aside>
      </section>
      <div className="container-page pb-14">
        <Callout title="Examination emergency?">
          For issues on the day of an examination, contact your study centre immediately. Centre contact details are available on the{' '}
          <Link to="/centres" className="link-underline">Affiliated Study Centres</Link> page.
        </Callout>
      </div>
    </>
  );
}
