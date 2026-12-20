import { useCallback, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, BookOpen, Clock, FileText, IndianRupee, Search, Users, CheckCircle2, GraduationCap, Download,
} from 'lucide-react';
import { publicApi } from '../../services/endpoints.js';
import { useQuery } from '../../hooks/useQuery.js';
import { PageHero, Callout } from '../../components/public/index.jsx';
import { Spinner, EmptyState, ErrorState, Button } from '../../components/ui/index.jsx';
import { formatCurrency } from '../../utils/format.js';
import { COURSE_LEVELS } from '../../utils/constants.js';

export function Courses() {
  const fetcher = useCallback(() => publicApi.courses(), []);
  const { data: courses, loading, error, refetch } = useQuery(fetcher, []);
  const [level, setLevel] = useState('All');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    let list = courses || [];
    if (level !== 'All') list = list.filter((c) => c.level === level);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter((c) => c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q) || (c.description || '').toLowerCase().includes(q));
    }
    return list;
  }, [courses, level, search]);

  return (
    <>
      <PageHero
        eyebrow="Academics"
        title="Courses & Programs"
        subtitle="Diploma and certificate programmes built with industry — combining classroom theory with substantial practical training."
      />
      <section className="container-page py-12 sm:py-16">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2">
            {['All', ...COURSE_LEVELS].map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLevel(l)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                  level === l ? 'border-maroon-700 bg-maroon-700 text-white' : 'border-line bg-white text-ink-light hover:border-maroon-300 hover:text-maroon-800'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search courses…"
              className="input pl-9"
              aria-label="Search courses"
            />
          </div>
        </div>

        {loading && <div className="flex justify-center py-16"><Spinner className="h-8 w-8" label="Loading courses…" /></div>}
        {error && <div className="mt-8"><ErrorState message="Could not load courses." onRetry={refetch} /></div>}
        {!loading && !error && filtered.length === 0 && (
          <div className="card mt-8">
            <EmptyState icon={BookOpen} title="No courses found" description={courses?.length ? 'Try a different level or search term.' : 'Programme details will be published here shortly.'} />
          </div>
        )}

        {filtered.length > 0 && (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((course) => (
              <article key={course._id} className="card flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lift">
                <div className="flex items-center justify-between gap-2 border-b border-line bg-cream-100/70 px-5 py-3">
                  <span className="badge bg-maroon-700 text-white">{course.level}</span>
                  <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-ink-muted">{course.code}</span>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h2 className="font-display text-xl font-bold leading-snug text-ink">{course.name}</h2>
                  <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-ink-light">{course.description}</p>
                  <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4 text-xs">
                    <div className="flex items-start gap-2">
                      <Clock className="mt-0.5 h-4 w-4 shrink-0 text-gold-600" />
                      <div><dt className="text-ink-muted">Duration</dt><dd className="mt-0.5 font-semibold text-ink">{course.durationMonths} months</dd></div>
                    </div>
                    <div className="flex items-start gap-2">
                      <IndianRupee className="mt-0.5 h-4 w-4 shrink-0 text-gold-600" />
                      <div><dt className="text-ink-muted">Programme fee</dt><dd className="mt-0.5 font-semibold text-ink">{formatCurrency(course.fees)}</dd></div>
                    </div>
                    <div className="flex items-start gap-2">
                      <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-gold-600" />
                      <div><dt className="text-ink-muted">Structure</dt><dd className="mt-0.5 font-semibold text-ink">{course.totalTerms} {course.structure === 'year' ? 'year(s)' : 'semesters'}</dd></div>
                    </div>
                    <div className="flex items-start gap-2">
                      <Users className="mt-0.5 h-4 w-4 shrink-0 text-gold-600" />
                      <div><dt className="text-ink-muted">Seats</dt><dd className="mt-0.5 font-semibold text-ink">{course.seats || '—'} per centre</dd></div>
                    </div>
                  </dl>
                  <Link to={`/courses/${course._id}`} className="btn-primary mt-5 w-full">
                    View Details <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

export function CourseDetail() {
  const { id } = useParams();
  const fetcher = useCallback(() => publicApi.course(id), [id]);
  const { data: course, loading, error, refetch } = useQuery(fetcher, [id]);

  if (loading) return <div className="flex min-h-[60vh] items-center justify-center"><Spinner className="h-8 w-8" label="Loading course…" /></div>;
  if (error || !course) {
    return (
      <>
        <PageHero eyebrow="Academics" title="Course not found" subtitle="This programme may no longer be offered or the link may be incorrect." />
        <div className="container-page py-12 text-center">
          <Link to="/courses" className="btn-primary"><ArrowLeft className="h-4 w-4" />Back to all courses</Link>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHero eyebrow={`${course.level} Programme · ${course.code}`} title={course.name} subtitle={course.description?.split(/\n/)[0]?.slice(0, 180)} />
      <section className="container-page grid gap-10 py-12 sm:py-16 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-8">
          <div>
            <h2 className="font-display text-2xl font-bold text-ink">Programme Overview</h2>
            <div className="public-prose mt-2">
              {String(course.description || '').split(/\n{2,}/).filter(Boolean).map((p, i) => <p key={i}>{p}</p>)}
            </div>
          </div>

          {course.eligibility && (
            <div className="card p-6">
              <h2 className="font-display text-xl font-bold text-ink">Eligibility</h2>
              <p className="mt-2 text-sm leading-relaxed text-ink-light">{course.eligibility}</p>
            </div>
          )}

          {course.syllabus && (
            <div className="card p-6">
              <h2 className="flex items-center gap-2 font-display text-xl font-bold text-ink"><BookOpen className="h-5 w-5 text-maroon-700" />Syllabus & Curriculum</h2>
              <div className="public-prose mt-2">
                {String(course.syllabus).split(/\n+/).filter(Boolean).map((line, i) => (
                  line.trim().startsWith('-') || line.trim().startsWith('•')
                    ? <p key={i} className="!mb-1.5 pl-2">• {line.replace(/^[-•]\s*/, '')}</p>
                    : <p key={i} className="font-semibold !text-ink">{line}</p>
                ))}
              </div>
            </div>
          )}

          <Callout title="How to apply">
            Admissions are handled through affiliated study centres. Visit the{' '}
            <Link to="/centres" className="link-underline">Affiliated Study Centres</Link> page to find a centre offering this programme, or read the{' '}
            <Link to="/admissions" className="link-underline">Admission Information</Link> page for the complete process.
          </Callout>
        </div>

        <aside className="space-y-4">
          <div className="card overflow-hidden lg:sticky lg:top-24">
            <div className="bg-maroon-800 px-5 py-4">
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-gold-400">At a glance</p>
              <h2 className="mt-1 font-display text-xl font-bold text-white">{course.code}</h2>
            </div>
            <dl className="divide-y divide-line text-sm">
              {[
                ['Level', course.level],
                ['Duration', `${course.durationMonths} months`],
                ['Structure', `${course.totalTerms} ${course.structure === 'year' ? 'year(s)' : 'semesters'}`],
                ['Programme fee', formatCurrency(course.fees)],
                ['Seats per centre', course.seats || '—'],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-3 px-5 py-3">
                  <dt className="text-ink-light">{k}</dt>
                  <dd className="text-right font-semibold text-ink">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="space-y-2 border-t border-line bg-cream-50 p-4">
              <Link to="/admissions" className="btn-primary w-full"><GraduationCap className="h-4 w-4" />Admission Information</Link>
              <Link to="/centres" className="btn-outline w-full">Find a Study Centre</Link>
              {course.syllabusFile?.url && (
                <a href={course.syllabusFile.url} target="_blank" rel="noreferrer" className="btn-ghost w-full">
                  <Download className="h-4 w-4" />Download Syllabus PDF
                </a>
              )}
            </div>
          </div>
          <ul className="space-y-2 px-1 text-xs text-ink-light">
            {['Practical exam a day before theory', 'Minimum 33% pass marks per subject', 'QR-verified digital marksheet'].map((t) => (
              <li key={t} className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-gold-600" />{t}</li>
            ))}
          </ul>
        </aside>
      </section>
    </>
  );
}
