import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  Activity, Award, BarChart3, Bell, BookOpen, Building2, CalendarDays, ChevronDown, ClipboardList, FileText,
  FolderOpen, GraduationCap, Image, LayoutDashboard, Link2, LogOut, Menu, MessageSquareText, Newspaper,
  Percent, Settings, ShieldCheck, UserCog, Users, X, ExternalLink, UserRound, KeyRound, Zap, PencilLine,
} from 'lucide-react';
import logo from '../assets/logo-square.png';
import { logoutAdmin } from '../features/auth/authSlice.js';
import { closeSidebar, toggleSidebar } from '../features/ui/uiSlice.js';
import { Avatar, ConfirmDialogHost } from '../components/ui/index.jsx';
import { ROLES, UNIVERSITY } from '../utils/constants.js';

const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [
      { label: 'Dashboard', to: '/admin', icon: LayoutDashboard, perms: ['dashboard:view'], end: true },
    ],
  },
  {
    label: 'Academics',
    items: [
      { label: 'Students', to: '/admin/students', icon: GraduationCap, perms: ['students:read'] },
      { label: 'Courses & Programs', to: '/admin/courses', icon: BookOpen, perms: ['courses:read'] },
      { label: 'Study Centres', to: '/admin/centres', icon: Building2, perms: ['centres:read'] },
    ],
  },
  {
    label: 'Examination',
    items: [
      { label: 'Exam Sessions', to: '/admin/exam-sessions', icon: CalendarDays, perms: ['exams:read'] },
      { label: 'Subjects', to: '/admin/subjects', icon: ClipboardList, perms: ['exams:read'] },
      { label: 'Exam Schedules', to: '/admin/schedules', icon: FileText, perms: ['exams:read'] },
      { label: 'Results', to: '/admin/results', icon: Award, perms: ['results:read'] },
      { label: 'Quick Result Entry', to: '/admin/results-quick-entry', icon: Zap, perms: ['results:write'] },
      { label: 'Result Corrections', to: '/admin/results/corrections', icon: PencilLine, perms: ['results:read'] },
      { label: 'Reports', to: '/admin/reports', icon: BarChart3, perms: ['reports:read'] },
    ],
  },
  {
    label: 'Website Content',
    items: [
      { label: 'Notices', to: '/admin/notices', icon: Newspaper, perms: ['notices:read'] },
      { label: 'Documents', to: '/admin/documents', icon: FolderOpen, perms: ['documents:read'] },
      { label: 'Pages', to: '/admin/content/pages', icon: FileText, perms: ['content:read'] },
      { label: 'People & Leadership', to: '/admin/content/people', icon: UserRound, perms: ['content:read'] },
      { label: 'Gallery', to: '/admin/content/gallery', icon: Image, perms: ['content:read'] },
      { label: 'Academic Calendar', to: '/admin/content/calendar', icon: CalendarDays, perms: ['content:read'] },
      { label: 'FAQs', to: '/admin/content/faqs', icon: MessageSquareText, perms: ['content:read'] },
      { label: 'Important Links', to: '/admin/content/links', icon: Link2, perms: ['content:read'] },
    ],
  },
  {
    label: 'Administration',
    items: [
      { label: 'Users & Roles', to: '/admin/users', icon: UserCog, perms: ['users:read'] },
      { label: 'Activity Logs', to: '/admin/logs', icon: Activity, perms: ['logs:read'] },
      { label: 'Grading Scale', to: '/admin/settings', icon: Percent, perms: ['exams:read'] },
    ],
  },
];

const TITLES = [
  ['/admin/students/', 'Student Profile'], ['/admin/students', 'Students'], ['/admin/courses', 'Courses & Programs'],
  ['/admin/centres/', 'Study Centre'], ['/admin/centres', 'Study Centres'], ['/admin/exam-sessions', 'Examination Sessions'],
  ['/admin/subjects', 'Subjects'], ['/admin/schedules', 'Examination Schedules'],
  ['/admin/results-quick-entry', 'Quick Result Entry'], ['/admin/results-entry', 'Manual Result Entry'],
  ['/admin/results/corrections', 'Result Corrections'], ['/admin/results/', 'Result Details'], ['/admin/results', 'Results'], ['/admin/reports', 'Reports & Analytics'],
  ['/admin/notices', 'Notices & Announcements'], ['/admin/documents', 'Documents & Downloads'],
  ['/admin/content/pages', 'Website Pages'], ['/admin/content/people', 'People & Leadership'], ['/admin/content/gallery', 'Gallery'],
  ['/admin/content/calendar', 'Academic Calendar'], ['/admin/content/faqs', 'FAQs'], ['/admin/content/links', 'Important Links'],
  ['/admin/users', 'Users & Roles'], ['/admin/logs', 'Activity Logs'], ['/admin/settings', 'Grading Scale'], ['/admin/profile', 'My Profile'],
  ['/admin', 'Dashboard'],
];

function usePageTitle(pathname) {
  return useMemo(() => {
    const match = TITLES.find(([prefix]) => (prefix.endsWith('/') ? pathname.startsWith(prefix) : pathname === prefix || pathname.startsWith(`${prefix}/`)));
    return match ? match[1] : 'Admin';
  }, [pathname]);
}

export default function AdminLayout() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const user = useSelector((state) => state.auth.user);
  const sidebarOpen = useSelector((state) => state.ui.sidebarOpen);
  const [menuOpen, setMenuOpen] = useState(false);
  const title = usePageTitle(location.pathname);

  useEffect(() => { dispatch(closeSidebar()); setMenuOpen(false); }, [location.pathname, dispatch]);

  const groups = useMemo(() => {
    const granted = user?.permissions || [];
    return NAV_GROUPS
      .map((g) => ({ ...g, items: g.items.filter((i) => i.perms.every((p) => granted.includes(p))) }))
      .filter((g) => g.items.length > 0);
  }, [user]);

  const handleLogout = async () => {
    await dispatch(logoutAdmin());
    navigate('/admin/login', { replace: true });
  };

  const linkClass = ({ isActive }) => `sidebar-link ${isActive ? 'sidebar-link-active' : ''}`;

  return (
    <div className="min-h-screen bg-cream-50">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <button type="button" aria-label="Close navigation" className="fixed inset-0 z-30 bg-ink/50 backdrop-blur-[1px] lg:hidden" onClick={() => dispatch(closeSidebar())} />
      )}

      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-[272px] flex-col bg-maroon-950 text-cream-100 transition-transform duration-200 lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center justify-between gap-2 border-b border-white/10 px-5 py-4">
          <Link to="/admin" className="flex min-w-0 items-center gap-3">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1"><img src={logo} alt="WBBVET University logo" className="h-full w-full object-contain" /></span>
            <span className="min-w-0">
              <span className="block truncate font-display text-lg font-bold leading-tight text-white">{UNIVERSITY.name}</span>
              <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-400">Admin Dashboard</span>
            </span>
          </Link>
          <button type="button" className="btn-icon text-cream-100/70 hover:bg-white/10 hover:text-white lg:hidden" onClick={() => dispatch(closeSidebar())} aria-label="Close sidebar">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="scrollbar-thin flex-1 overflow-y-auto px-3 py-4" aria-label="Admin navigation">
          {groups.map((group) => (
            <div key={group.label} className="mb-5">
              <p className="mb-1.5 px-3 font-mono text-[10px] font-medium uppercase tracking-[0.2em] text-gold-500/80">{group.label}</p>
              <ul className="space-y-0.5">
                {group.items.map((item) => (
                  <li key={item.to}>
                    <NavLink to={item.to} end={item.end} className={linkClass}>
                      <item.icon className="h-[18px] w-[18px] shrink-0" />
                      {item.label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className="border-t border-white/10 p-4">
          <div className="flex items-center gap-3 rounded-lg bg-white/[0.06] p-3">
            <Avatar name={user?.name} src={user?.avatar} size="sm" className="bg-gold-500 text-maroon-950" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">{user?.name}</p>
              <p className="truncate text-[11px] text-cream-100/60">{ROLES[user?.role] || user?.role}</p>
            </div>
          </div>
          <Link to="/" target="_blank" className="mt-3 flex items-center justify-center gap-1.5 rounded-md border border-white/15 py-2 text-xs font-semibold text-cream-100/80 transition hover:bg-white/10 hover:text-white">
            <ExternalLink className="h-3.5 w-3.5" /> View Public Website
          </Link>
        </div>
      </aside>

      {/* Main column */}
      <div className="flex min-h-screen flex-col lg:pl-[272px]">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-line bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button type="button" className="btn-icon lg:hidden" onClick={() => dispatch(toggleSidebar())} aria-label="Open navigation">
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="truncate font-display text-xl font-bold leading-tight text-ink">{title}</p>
              <p className="hidden text-[11px] text-ink-muted sm:block">University Management System</p>
            </div>
          </div>

          <div className="relative flex items-center gap-2">
            <Link to="/admin/profile" className="hidden items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition hover:bg-cream-100 sm:flex">
              <Avatar name={user?.name} src={user?.avatar} size="sm" />
              <span className="hidden md:block">
                <span className="block max-w-[160px] truncate text-sm font-semibold leading-tight text-ink">{user?.name}</span>
                <span className="block text-[11px] text-ink-muted">{ROLES[user?.role] || user?.role}</span>
              </span>
            </Link>
            <button type="button" className="btn-icon" onClick={() => setMenuOpen((v) => !v)} aria-label="Account menu" aria-expanded={menuOpen}>
              <ChevronDown className="h-4 w-4" />
            </button>
            {menuOpen && (
              <>
                <button type="button" className="fixed inset-0 z-10 cursor-default" aria-label="Close account menu" onClick={() => setMenuOpen(false)} />
                <div className="absolute right-0 top-12 z-20 w-60 overflow-hidden rounded-xl border border-line bg-white py-1.5 shadow-xl">
                  <div className="border-b border-line px-4 py-2.5">
                    <p className="truncate text-sm font-semibold text-ink">{user?.name}</p>
                    <p className="truncate text-xs text-ink-muted">{user?.email}</p>
                    <span className="badge mt-1.5 bg-maroon-50 text-maroon-800"><ShieldCheck className="h-3 w-3" />{ROLES[user?.role] || user?.role}</span>
                  </div>
                  <Link to="/admin/profile" className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-ink-light hover:bg-cream-100 hover:text-maroon-800">
                    <UserRound className="h-4 w-4" /> My Profile & Sessions
                  </Link>
                  <Link to="/admin/profile#password" className="flex items-center gap-2.5 px-4 py-2.5 text-sm text-ink-light hover:bg-cream-100 hover:text-maroon-800">
                    <KeyRound className="h-4 w-4" /> Change Password
                  </Link>
                  <button type="button" onClick={handleLogout} className="flex w-full items-center gap-2.5 border-t border-line px-4 py-2.5 text-left text-sm font-semibold text-red-700 hover:bg-red-50">
                    <LogOut className="h-4 w-4" /> Sign out
                  </button>
                </div>
              </>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
        <footer className="border-t border-line px-4 py-4 text-center text-[11px] text-ink-muted sm:px-6">
          © {new Date().getFullYear()} {UNIVERSITY.name} · University Management System
        </footer>
      </div>
      <ConfirmDialogHost />
    </div>
  );
}
