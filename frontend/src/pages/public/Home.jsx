import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, BookOpen, Building2, CalendarDays, CheckCircle2, FileText, GraduationCap, MapPin,
  Phone, Mail, ShieldCheck, Users, Award, ClipboardList, Bell, Download,
} from 'lucide-react';
import { publicApi } from '../../services/endpoints.js';
import { useQuery } from '../../hooks/useQuery.js';
import { NoticeItem } from '../../components/public/index.jsx';
import { Spinner } from '../../components/ui/index.jsx';
import { formatCurrency, formatDate } from '../../utils/format.js';

const HERO_SLIDES = [
  {
    eyebrow: 'Admissions Open · July 2026 Session',
    title: 'Skill is the currency of dignity.',
    text: 'WBBVET University trains hands, sharpens minds and opens doors — with industry-aligned vocational diplomas and certificates delivered through affiliated study centres across West Bengal.',
    image: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=1400&q=70',
  },
  {
    eyebrow: 'Examinations · December 2026',
    title: 'Fair, transparent, digitally verified.',
    text: 'Examination schedules, practical dates and results are published online. Every marksheet carries a unique verification ID and QR code for instant authentication.',
    image: 'https://images.unsplash.com/photo-1434030216411-0b793f4b4173?auto=format&fit=crop&w=1400&q=70',
  },
  {
    eyebrow: 'Affiliated Study Centres',
    title: 'Quality training in every district.',
    text: 'From Berhampore to Siliguri, our affiliated centres bring hands-on vocational training close to home, with experienced trainers and well-equipped labs.',
    image: 'https://images.unsplash.com/photo-1581092160562-40aa08e78837?auto=format&fit=crop&w=1400&q=70',
  },
];

const QUICK_LINKS = [
  { label: 'Check Result', desc: 'Published marksheets online', to: '/results', icon: FileText },
  { label: 'Verify Marksheet', desc: 'QR & verification ID check', to: '/verify-result', icon: ShieldCheck },
  { label: 'Admission Info', desc: 'Process, eligibility & dates', to: '/admissions', icon: ClipboardList },
  { label: 'Student Portal', desc: 'Profile, results & notices', to: '/student/login', icon: GraduationCap },
];

function Hero() {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setIndex((i) => (i + 1) % HERO_SLIDES.length), 7000);
    return () => clearInterval(timer);
  }, []);
  const slide = HERO_SLIDES[index];
  return (
    <section className="relative overflow-hidden bg-maroon-950 text-cream-100">
      <div className="absolute inset-0">
        {HERO_SLIDES.map((s, i) => (
          <div
            key={s.title}
            className={`absolute inset-0 bg-cover bg-center transition-opacity duration-1000 ${i === index ? 'opacity-100' : 'opacity-0'}`}
            style={{ backgroundImage: `url(${s.image})` }}
            aria-hidden="true"
          />
        ))}
        <div className="absolute inset-0 bg-gradient-to-r from-maroon-950 via-maroon-950/92 to-maroon-900/55" aria-hidden="true" />
        <div className="absolute inset-0 bg-paper-grain opacity-60" aria-hidden="true" />
      </div>

      <div className="container-page relative grid gap-10 py-14 sm:py-20 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-center lg:py-24">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-gold-500/40 bg-gold-500/10 px-3.5 py-1.5">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-gold-400" />
            <span className="font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-gold-300">{slide.eyebrow}</span>
          </div>
          <h1 className="mt-5 text-balance font-display text-4xl font-bold leading-[1.08] text-white sm:text-5xl lg:text-6xl">
            {slide.title}
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-cream-100/80 sm:text-lg">{slide.text}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/admissions" className="btn-gold btn-lg">Apply for Admission <ArrowRight className="h-4 w-4" /></Link>
            <Link to="/courses" className="btn-outline btn-lg border-white/25 bg-white/5 text-white hover:border-gold-400 hover:bg-white/10 hover:text-white">
              Explore Courses
            </Link>
          </div>
          <div className="mt-8 flex items-center gap-2" aria-label="Hero slides">
            {HERO_SLIDES.map((s, i) => (
              <button
                key={s.title}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Show slide ${i + 1}`}
                aria-current={i === index}
                className={`h-1.5 rounded-full transition-all ${i === index ? 'w-8 bg-gold-400' : 'w-4 bg-white/25 hover:bg-white/50'}`}
              />
            ))}
          </div>
        </div>

        {/* Notices board */}
        <div className="rounded-xl border border-white/10 bg-white/[0.06] p-1.5 backdrop-blur-md">
          <div className="rounded-lg bg-white p-5 text-ink shadow-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-maroon-700 text-white"><Bell className="h-4 w-4" /></span>
                <div>
                  <p className="font-display text-base font-bold leading-tight text-ink">Notice Board</p>
                  <p className="text-[11px] text-ink-muted">Latest announcements</p>
                </div>
              </div>
              <Link to="/notices" className="text-[11px] font-bold uppercase tracking-wider text-maroon-700 hover:text-maroon-900">View all</Link>
            </div>
            <ul className="mt-1 divide-y divide-line/70">
              {[
                ['Enrollment open for July 2026 session', 'Admission', '/notices'],
                ['Practical exams one day before theory exams', 'Examination', '/examinations'],
                ['December 2026 result publication schedule', 'Results', '/results'],
                ['Revised fee structure for SC/ST candidates', 'General', '/notices'],
              ].map(([title, tag, to]) => (
                <li key={title}>
                  <Link to={to} className="group flex items-start gap-2.5 py-3">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold-500" />
                    <span>
                      <span className="block text-[13px] font-semibold leading-snug text-ink group-hover:text-maroon-700">{title}</span>
                      <span className="mt-0.5 block text-[11px] font-medium uppercase tracking-wider text-gold-700">{tag}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Link to="/results" className="btn-primary btn-sm"><FileText className="h-3.5 w-3.5" />Check Result</Link>
              <Link to="/student/login" className="btn-outline btn-sm"><GraduationCap className="h-3.5 w-3.5" />Student Login</Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function QuickLinksStrip() {
  return (
    <section className="relative z-10 -mt-0 border-b border-line bg-cream-100">
      <div className="container-page grid grid-cols-2 divide-line lg:grid-cols-4 lg:divide-x">
        {QUICK_LINKS.map(({ label, desc, to, icon: Icon }) => (
          <Link key={label} to={to} className="group flex items-center gap-3.5 px-2 py-5 transition hover:bg-white sm:px-5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-maroon-700 text-gold-300 transition group-hover:bg-maroon-800 group-hover:text-gold-200">
              <Icon className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-bold text-ink group-hover:text-maroon-800">{label}</span>
              <span className="block truncate text-xs text-ink-light">{desc}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default function Home() {
  const fetcher = useCallback(() => publicApi.home(), []);
  const { data, loading, error } = useQuery(fetcher, []);
  const notices = data?.notices || [];
  const courses = data?.courses || [];
  const stats = data?.stats || { students: 0, courses: 0, centres: 0 };

  return (
    <>
      <Hero />
      <QuickLinksStrip />

      {/* Intro + stats */}
      <section className="container-page grid gap-10 py-14 sm:py-20 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-center">
        <div>
          <p className="eyebrow">Welcome to WBBVET University</p>
          <h2 className="mt-2 text-balance font-display text-3xl font-bold leading-tight text-ink sm:text-4xl">
            A university built around skill, dignity and employability.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-ink-light">
            {data?.about?.body
              ? String(data.about.body).slice(0, 300) + (data.about.body.length > 300 ? '…' : '')
              : 'WBBVET University is the academic wing of the West Bengal Board of Vocational Education & Training. We conduct examinations and award certification for vocational and skill-based programmes through a network of affiliated study centres across West Bengal.'}
          </p>
          <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
            {[
              'Industry-aligned curriculum',
              'Practical exams before theory',
              'QR-verified digital marksheets',
              'Fee support for SC/ST candidates',
            ].map((item) => (
              <li key={item} className="flex items-center gap-2 text-sm font-medium text-ink">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-gold-600" /> {item}
              </li>
            ))}
          </ul>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/about" className="btn-primary">About the University <ArrowRight className="h-4 w-4" /></Link>
            <Link to="/centres" className="btn-outline">Find a Study Centre</Link>
          </div>
        </div>

        <div className="relative">
          <div className="grid grid-cols-2 gap-4">
            <div className="card overflow-hidden">
              <img
                src="https://images.unsplash.com/photo-1581092918056-0c4c3acd3789?auto=format&fit=crop&w=700&q=70"
                alt="Students working in a vocational training lab"
                className="h-40 w-full object-cover sm:h-48"
                loading="lazy"
              />
            </div>
            <div className="card mt-8 overflow-hidden">
              <img
                src="https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=700&q=70"
                alt="Students collaborating in class"
                className="h-40 w-full object-cover sm:h-48"
                loading="lazy"
              />
            </div>
            <div className="card -mt-4 p-4">
              <Users className="h-5 w-5 text-maroon-700" />
              <p className="mt-2 font-display text-3xl font-bold leading-none text-ink">{stats.students}+</p>
              <p className="mt-1 text-xs font-medium text-ink-light">Active students</p>
            </div>
            <div className="card -mt-4 p-4">
              <Building2 className="h-5 w-5 text-maroon-700" />
              <p className="mt-2 font-display text-3xl font-bold leading-none text-ink">{stats.centres}</p>
              <p className="mt-1 text-xs font-medium text-ink-light">Affiliated study centres</p>
            </div>
          </div>
          <div className="absolute -bottom-4 -left-4 -z-10 h-40 w-40 rounded-full bg-gold-200/60 blur-2xl" aria-hidden="true" />
        </div>
      </section>

      {/* Notices + latest updates */}
      <section className="border-y border-line bg-white">
        <div className="container-page grid gap-10 py-14 sm:py-16 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <div>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="eyebrow">Stay informed</p>
                <h2 className="mt-1.5 font-display text-2xl font-bold text-ink sm:text-3xl">Notices & Announcements</h2>
              </div>
              <Link to="/notices" className="inline-flex items-center gap-1.5 text-sm font-semibold text-maroon-700 hover:text-maroon-900">
                All notices <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="mt-4">
              {loading && <div className="py-10 text-center"><Spinner label="Loading notices…" /></div>}
              {!loading && error && (
                <p className="rounded-lg bg-cream-100 p-4 text-sm text-ink-light">
                  Notices could not be loaded right now. Please try again shortly.
                </p>
              )}
              {!loading && !error && notices.length === 0 && (
                <p className="rounded-lg bg-cream-100 p-4 text-sm text-ink-light">No announcements have been published yet.</p>
              )}
              {!loading && !error && notices.slice(0, 5).map((n) => <NoticeItem key={n._id} notice={n} />)}
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-xl bg-maroon-800 p-6 text-cream-100">
              <p className="font-mono text-[11px] font-medium uppercase tracking-[0.22em] text-gold-400">Examination Corner</p>
              <h3 className="mt-2 font-display text-2xl font-bold text-white">December 2026 Examinations</h3>
              <ul className="mt-4 space-y-2.5 text-sm text-cream-100/85">
                <li className="flex gap-2.5"><CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" /> Theory examinations: 01 – 20 December 2026</li>
                <li className="flex gap-2.5"><ClipboardList className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" /> Practical examination one day before each theory paper</li>
                <li className="flex gap-2.5"><Award className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" /> Results expected by 28 December 2026</li>
              </ul>
              <div className="mt-5 flex flex-wrap gap-2">
                <Link to="/examinations" className="btn-gold btn-sm">Examination Info</Link>
                <Link to="/academic-calendar" className="btn-outline btn-sm border-white/25 bg-transparent text-cream-100 hover:bg-white/10 hover:text-white">Academic Calendar</Link>
              </div>
            </div>
            <div className="card p-6">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-gold-100 text-gold-700"><Download className="h-5 w-5" /></span>
                <div>
                  <h3 className="font-display text-lg font-bold text-ink">Quick Downloads</h3>
                  <p className="text-xs text-ink-light">Forms, syllabus and regulations</p>
                </div>
              </div>
              <ul className="mt-4 space-y-1 text-sm">
                {['Admission Form', 'Examination Form', 'Academic Regulations 2026', 'Syllabus & Curriculum'].map((label) => (
                  <li key={label}>
                    <Link to="/downloads" className="flex items-center justify-between rounded-md px-2 py-2 font-medium text-ink-light hover:bg-cream-100 hover:text-maroon-800">
                      {label} <ArrowRight className="h-3.5 w-3.5 text-gold-600" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Featured courses */}
      <section className="container-page py-14 sm:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="eyebrow">Academics</p>
            <h2 className="mt-1.5 font-display text-3xl font-bold text-ink sm:text-4xl">Featured Courses & Programs</h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-light">
              Choose from diploma and certificate programmes designed with industry practitioners — each combining classroom theory with substantial hands-on practice.
            </p>
          </div>
          <Link to="/courses" className="btn-outline">View all courses <ArrowRight className="h-4 w-4" /></Link>
        </div>

        {loading ? (
          <div className="py-12 text-center"><Spinner label="Loading courses…" /></div>
        ) : courses.length === 0 ? (
          <div className="card mt-8 p-10 text-center">
            <BookOpen className="mx-auto h-8 w-8 text-maroon-700" />
            <p className="mt-3 font-display text-lg font-bold text-ink">Courses are being updated</p>
            <p className="mt-1 text-sm text-ink-light">Programme details will appear here shortly. Please check back soon or contact the University office.</p>
          </div>
        ) : (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {courses.map((course) => (
              <Link key={course._id} to={`/courses/${course._id}`} className="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lift">
                <div className="flex items-center justify-between gap-2 border-b border-line bg-cream-100/70 px-5 py-3">
                  <span className="badge bg-maroon-700 text-white">{course.level}</span>
                  <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-ink-muted">{course.code}</span>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="font-display text-xl font-bold leading-snug text-ink group-hover:text-maroon-700">{course.name}</h3>
                  <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-ink-light">{course.description}</p>
                  <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4 text-xs">
                    <div>
                      <dt className="text-ink-muted">Duration</dt>
                      <dd className="mt-0.5 font-semibold text-ink">{course.durationMonths} months · {course.totalTerms} {course.structure === 'year' ? 'year(s)' : 'semesters'}</dd>
                    </div>
                    <div>
                      <dt className="text-ink-muted">Programme fee</dt>
                      <dd className="mt-0.5 font-semibold text-ink">{formatCurrency(course.fees)}</dd>
                    </div>
                  </dl>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-maroon-700">
                    View details <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Admission banner */}
      <section className="bg-maroon-900">
        <div className="container-page grid gap-8 py-14 sm:py-16 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-center">
          <div>
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.24em] text-gold-400">Admissions 2026–27</p>
            <h2 className="mt-2 text-balance font-display text-3xl font-bold text-white sm:text-4xl">Your skill. Your future. Your university.</h2>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-cream-100/80">
              Admissions for the July 2026 session are open through affiliated study centres. Meet a counsellor, choose your programme and start training for a career that matters.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/admissions" className="btn-gold">Admission Information <ArrowRight className="h-4 w-4" /></Link>
              <Link to="/centres" className="btn-outline border-white/25 bg-transparent text-cream-100 hover:bg-white/10 hover:text-white">Find a Centre</Link>
            </div>
          </div>
          <ol className="grid gap-3 sm:grid-cols-2">
            {[
              ['01', 'Choose a course', 'Compare programmes and eligibility.'],
              ['02', 'Visit a centre', 'Apply at an active affiliated study centre.'],
              ['03', 'Submit documents', 'Carry originals and photocopies for verification.'],
              ['04', 'Get your enrollment no.', 'Sign in to the Student Portal with your DOB.'],
            ].map(([no, title, text]) => (
              <li key={no} className="rounded-xl border border-white/10 bg-white/[0.06] p-4">
                <span className="font-mono text-xs font-medium text-gold-400">{no}</span>
                <p className="mt-1.5 font-display text-base font-bold text-white">{title}</p>
                <p className="mt-1 text-xs leading-relaxed text-cream-100/70">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Important links + contact */}
      <section className="container-page grid gap-10 py-14 sm:py-16 lg:grid-cols-2">
        <div>
          <p className="eyebrow">Important Links</p>
          <h2 className="mt-1.5 font-display text-2xl font-bold text-ink sm:text-3xl">Everything you need, in one place</h2>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {(data?.links?.length ? data.links : [
              { label: 'Check Examination Result', url: '/results', description: 'View and download published marksheets' },
              { label: 'Verify a Marksheet', url: '/verify-result', description: 'Verify using verification ID' },
              { label: 'Student Portal', url: '/student/login', description: 'Sign in to your student account' },
              { label: 'Notices & Announcements', url: '/notices', description: 'Latest circulars and public notices' },
              { label: 'Academic Calendar', url: '/academic-calendar', description: 'Important dates for the academic year' },
              { label: 'Downloads', url: '/downloads', description: 'Forms, syllabus and regulations' },
            ]).map((link) => {
              let path = null;
              let external = false;
              try {
                if (String(link.url || '').startsWith('/')) {
                  path = link.url;
                } else {
                  const parsed = new URL(link.url);
                  if (parsed.origin === window.location.origin) path = `${parsed.pathname}${parsed.search}${parsed.hash}`;
                  else external = true;
                }
              } catch { external = true; }
              const common = 'card group flex items-start gap-3 p-4 transition hover:-translate-y-0.5 hover:border-maroon-200 hover:shadow-lift';
              const inner = (
                <>
                  <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-maroon-50 text-maroon-700 group-hover:bg-maroon-700 group-hover:text-gold-300">
                    <ArrowRight className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-ink group-hover:text-maroon-800">{link.label}</span>
                    {link.description && <span className="mt-0.5 block text-xs leading-relaxed text-ink-light">{link.description}</span>}
                  </span>
                </>
              );
              if (!external && path) return <Link key={link._id || link.label} to={path} className={common}>{inner}</Link>;
              return (
                <a key={link._id || link.label} href={link.url} target="_blank" rel="noreferrer" className={common}>
                  {inner}
                </a>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-white p-6 shadow-card sm:p-8">
          <p className="eyebrow">Contact the University</p>
          <h2 className="mt-1.5 font-display text-2xl font-bold text-ink sm:text-3xl">We are here to help</h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-light">
            Questions about admissions, examinations, results or marksheet verification? Reach the University office using the details below.
          </p>
          <ul className="mt-6 space-y-4">
            <li className="flex gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-maroon-50 text-maroon-700"><MapPin className="h-5 w-5" /></span>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">Campus</p>
                <p className="mt-0.5 text-sm font-medium text-ink">NH-12 (Old NH-34), Dist. Murshidabad, West Bengal, Pin-742165</p>
              </div>
            </li>
            <li className="flex gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-maroon-50 text-maroon-700"><Phone className="h-5 w-5" /></span>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">Phone</p>
                <p className="mt-0.5 text-sm font-medium text-ink">+91 3482 000 000</p>
              </div>
            </li>
            <li className="flex gap-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-maroon-50 text-maroon-700"><Mail className="h-5 w-5" /></span>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">Email</p>
                <p className="mt-0.5 text-sm font-medium text-ink">info@wbbvet.ac.in</p>
              </div>
            </li>
          </ul>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/contact" className="btn-primary">Contact Us <ArrowRight className="h-4 w-4" /></Link>
            <Link to="/faq" className="btn-outline">Read FAQs</Link>
          </div>
          <p className="mt-5 border-t border-line pt-4 text-xs text-ink-muted">
            Office hours: Monday – Saturday, 10:00 AM – 5:00 PM (closed on University holidays)
          </p>
        </div>
      </section>
    </>
  );
}
