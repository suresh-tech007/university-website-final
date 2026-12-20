import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  ChevronDown, Facebook, FileText, GraduationCap, Mail, MapPin, Menu, Phone, ShieldCheck, Twitter, UserRound, X, Youtube,
} from 'lucide-react';
import logoSquare from '../assets/logo-square.png';
import { UNIVERSITY } from '../utils/constants.js';

const NAV = [
  { label: 'Home', to: '/' },
  {
    label: 'About', to: '/about',
    children: [
      { label: 'About University', to: '/about' },
      { label: 'University History', to: '/history' },
      { label: 'Vision & Mission', to: '/vision-mission' },
      { label: 'Administration', to: '/administration' },
      { label: 'Chancellor', to: '/chancellor' },
      { label: 'Vice Chancellor', to: '/chancellor#vice-chancellor' },
      { label: 'Academic Council', to: '/academic-council' },
    ],
  },
  {
    label: 'Academics', to: '/courses',
    children: [
      { label: 'Courses & Programs', to: '/courses' },
      { label: 'Affiliated Study Centres', to: '/centres' },
      { label: 'Academic Calendar', to: '/academic-calendar' },
    ],
  },
  {
    label: 'Admission', to: '/admissions',
    children: [
      { label: 'Admission Information', to: '/admissions' },
      { label: 'Courses & Programs', to: '/courses' },
    ],
  },
  {
    label: 'Examination', to: '/examinations',
    children: [
      { label: 'Examination Information', to: '/examinations' },
      { label: 'Results', to: '/results' },
      { label: 'Verify Marksheet', to: '/verify-result' },
    ],
  },
  { label: 'Notices', to: '/notices' },
  { label: 'Downloads', to: '/downloads' },
  { label: 'Gallery', to: '/gallery' },
  { label: 'Contact', to: '/contact' },
];

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.slice(1));
      if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    }
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  }, [pathname, hash]);
  return null;
}

export default function PublicLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroup, setOpenGroup] = useState(null);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
    setOpenGroup(null);
  }, [location.pathname]);

  const linkClass = ({ isActive }) =>
    `relative flex items-center gap-1 px-3 py-3.5 text-[13px] font-semibold uppercase tracking-wide transition lg:px-3.5 ${
      isActive ? 'text-gold-300' : 'text-cream-100/90 hover:text-white'
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-cream">
      <ScrollToTop />
      {/* Utility bar */}
      <div className="bg-maroon-950 text-cream-100/90">
        <div className="container-page flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-1.5 text-[12px]">
          <div className="flex items-center gap-2">
            <MapPin className="h-3.5 w-3.5 text-gold-400" />
            <span className="line-clamp-1">NH-12 (Old NH-34), Dist. Murshidabad, West Bengal — 742165</span>
          </div>
          <div className="hidden items-center gap-5 sm:flex">
            <a href={`tel:${UNIVERSITY.phone.replace(/\s/g, '')}`} className="flex items-center gap-1.5 hover:text-gold-300"><Phone className="h-3.5 w-3.5 text-gold-400" />{UNIVERSITY.phone}</a>
            <a href={`mailto:${UNIVERSITY.email}`} className="flex items-center gap-1.5 hover:text-gold-300"><Mail className="h-3.5 w-3.5 text-gold-400" />{UNIVERSITY.email}</a>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/student/login" className="hover:text-gold-300">Student Portal</Link>
          </div>
        </div>
      </div>

      {/* Brand header */}
      <header className="border-b border-line bg-white">
        <div className="container-page flex items-center justify-between gap-4 py-3.5">
          <Link to="/" className="flex min-w-0 items-center gap-3.5">
            <img src={logoSquare} alt="WBBVET University logo" className="h-14 w-14 shrink-0 object-contain sm:h-[68px] sm:w-[68px]" />
            <div className="min-w-0">
              <p className="truncate font-display text-lg font-bold leading-tight text-maroon-800 sm:text-2xl">{UNIVERSITY.name}</p>
              <p className="truncate text-[11px] font-medium text-ink-light sm:text-xs">{UNIVERSITY.boardName}</p>
              <p className="mt-0.5 hidden text-[11px] font-semibold uppercase tracking-wider text-gold-700 sm:block">Skill Development • Vocational Education • Training</p>
            </div>
          </Link>
          <div className="hidden items-center gap-2 lg:flex">
            <Link to="/results" className="btn-outline btn-sm"><FileText className="h-4 w-4" />Check Result</Link>
            <Link to="/verify-result" className="btn-primary btn-sm"><ShieldCheck className="h-4 w-4" />Verify Marksheet</Link>
          </div>
          <button
            type="button"
            className="btn-icon lg:hidden"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </header>

      {/* Primary navigation */}
      <nav className="sticky top-0 z-40 bg-maroon-800 shadow-md" aria-label="Primary">
        <div className="container-page hidden items-center justify-between lg:flex">
          <ul className="flex items-center">
            {NAV.map((item) => (
              <li key={item.label} className="group relative">
                {item.children ? (
                  <>
                    <NavLink to={item.to} end={item.to === '/'} className={linkClass}>
                      {item.label} <ChevronDown className="h-3.5 w-3.5 opacity-70 transition group-hover:rotate-180" />
                    </NavLink>
                    <div className="invisible absolute left-0 top-full z-50 w-64 translate-y-1 rounded-b-lg border border-line bg-white opacity-0 shadow-xl transition-all duration-150 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
                      <ul className="py-2">
                        {item.children.map((child) => (
                          <li key={child.label}>
                            <Link to={child.to} className="block border-l-2 border-transparent px-4 py-2.5 text-sm font-medium text-ink-light transition hover:border-gold-500 hover:bg-cream-100 hover:text-maroon-800">
                              {child.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </>
                ) : (
                  <NavLink to={item.to} end={item.to === '/'} className={linkClass}>{item.label}</NavLink>
                )}
              </li>
            ))}
          </ul>
          <Link to="/faq" className="flex items-center gap-1.5 py-3.5 text-[13px] font-semibold uppercase tracking-wide text-cream-100/90 hover:text-gold-300">
            <GraduationCap className="h-4 w-4" /> FAQ
          </Link>
        </div>

        {/* Mobile nav */}
        {mobileOpen && (
          <div className="max-h-[75vh] overflow-y-auto border-t border-white/10 bg-maroon-800 lg:hidden">
            <ul className="container-page divide-y divide-white/10 py-1">
              {NAV.map((item) => (
                <li key={item.label}>
                  {item.children ? (
                    <>
                      <button
                        type="button"
                        className="flex w-full items-center justify-between py-3 text-left text-sm font-semibold uppercase tracking-wide text-cream-100"
                        onClick={() => setOpenGroup(openGroup === item.label ? null : item.label)}
                        aria-expanded={openGroup === item.label}
                      >
                        {item.label}
                        <ChevronDown className={`h-4 w-4 transition ${openGroup === item.label ? 'rotate-180' : ''}`} />
                      </button>
                      {openGroup === item.label && (
                        <ul className="mb-2 space-y-0.5 rounded-lg bg-maroon-900/60 p-1.5">
                          {item.children.map((child) => (
                            <li key={child.label}>
                              <Link to={child.to} className="block rounded-md px-3 py-2.5 text-sm text-cream-100/90 hover:bg-white/10 hover:text-white">{child.label}</Link>
                            </li>
                          ))}
                        </ul>
                      )}
                    </>
                  ) : (
                    <Link to={item.to} className="block py-3 text-sm font-semibold uppercase tracking-wide text-cream-100 hover:text-gold-300">{item.label}</Link>
                  )}
                </li>
              ))}
              <li className="flex flex-wrap gap-2 py-4">
                <Link to="/results" className="btn-gold btn-sm flex-1"><FileText className="h-4 w-4" />Check Result</Link>
                <Link to="/verify-result" className="btn-outline btn-sm flex-1 border-white/30 bg-transparent text-cream-100 hover:bg-white/10 hover:text-white"><ShieldCheck className="h-4 w-4" />Verify</Link>
              </li>
            </ul>
          </div>
        )}
      </nav>

      <main className="flex-1">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="mt-auto bg-maroon-950 text-cream-100/80">
        <div className="container-page grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-3">
              <img src={logoSquare} alt="WBBVET University logo" className="h-16 w-16 shrink-0 object-contain sm:h-[72px] sm:w-[72px]" />
              <div>
                <p className="font-display text-lg font-bold text-white">{UNIVERSITY.name}</p>
                <p className="text-xs text-gold-300">{UNIVERSITY.boardName}</p>
              </div>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-cream-100/70">
              “{UNIVERSITY.motto}” — we train hands, sharpen minds and open doors to dignified employment through
              industry-aligned vocational programmes across West Bengal.
            </p>
            <div className="mt-5 flex gap-2">
              {[Facebook, Twitter, Youtube].map((Icon, i) => (
                <span key={i} className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 text-cream-100/70" aria-hidden="true">
                  <Icon className="h-4 w-4" />
                </span>
              ))}
            </div>
          </div>

          <div>
            <h3 className="font-display text-base font-bold text-white">Quick Links</h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              {[
                ['About University', '/about'], ['Courses & Programs', '/courses'], ['Affiliated Study Centres', '/centres'],
                ['Admission Information', '/admissions'], ['Academic Calendar', '/academic-calendar'], ['Notices & Announcements', '/notices'],
                ['Gallery', '/gallery'], ['FAQ', '/faq'],
              ].map(([label, to]) => (
                <li key={to}><Link to={to} className="transition hover:text-gold-300">{label}</Link></li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="font-display text-base font-bold text-white">Student Corner</h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              {[
                ['Student Portal', '/student/login'], ['Check Examination Result', '/results'], ['Verify Marksheet', '/verify-result'],
                ['Examination Information', '/examinations'], ['Downloads', '/downloads'], ['Contact Us', '/contact'],
              ].map(([label, to]) => (
                <li key={to}><Link to={to} className="transition hover:text-gold-300">{label}</Link></li>
              ))}
            </ul>
            <Link to="/student/login" className="mt-5 inline-flex items-center gap-2 rounded-lg border border-gold-500/40 bg-gold-500/10 px-3.5 py-2 text-xs font-semibold text-gold-200 transition hover:bg-gold-500/20">
              <UserRound className="h-4 w-4" /> Student Login
            </Link>
          </div>

          <div>
            <h3 className="font-display text-base font-bold text-white">Contact the University</h3>
            <ul className="mt-4 space-y-3.5 text-sm">
              <li className="flex gap-3"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" /><span>Campus: NH-12 (Old NH-34), Dist. Murshidabad, West Bengal, Pin-742165</span></li>
              <li className="flex gap-3"><Phone className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" /><a href={`tel:${UNIVERSITY.phone.replace(/\s/g, '')}`} className="hover:text-gold-300">{UNIVERSITY.phone}</a></li>
              <li className="flex gap-3"><Mail className="mt-0.5 h-4 w-4 shrink-0 text-gold-400" /><a href={`mailto:${UNIVERSITY.email}`} className="hover:text-gold-300">{UNIVERSITY.email}</a></li>
            </ul>
            <p className="mt-4 text-xs text-cream-100/60">Office hours: Monday – Saturday, 10:00 AM – 5:00 PM</p>
          </div>
        </div>
        <div className="border-t border-white/10">
          <div className="container-page flex flex-col items-center justify-between gap-2 py-4 text-xs text-cream-100/60 sm:flex-row">
            <p>© {new Date().getFullYear()} {UNIVERSITY.name}. All rights reserved.</p>
            <p>Affiliated to {UNIVERSITY.boardName} · Recognised by Govt. of West Bengal</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
