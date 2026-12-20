import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Award, FileText, FolderOpen, GraduationCap, KeyRound, LayoutDashboard, LogOut, Menu, Newspaper, UserRound, X, ShieldAlert, ExternalLink } from 'lucide-react';
import logo from '../assets/logo-square.png';
import { logoutStudent } from '../features/auth/studentAuthSlice.js';
import { Avatar, ConfirmDialogHost } from '../components/ui/index.jsx';
import { UNIVERSITY } from '../utils/constants.js';

const NAV = [
  { label: 'Dashboard', to: '/student', icon: LayoutDashboard, end: true },
  { label: 'My Profile', to: '/student/profile', icon: UserRound },
  { label: 'My Results', to: '/student/results', icon: Award },
  { label: 'Notices', to: '/student/notices', icon: Newspaper },
  { label: 'Downloads', to: '/student/downloads', icon: FolderOpen },
  { label: 'Change Password', to: '/student/change-password', icon: KeyRound },
];

export default function StudentLayout() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const student = useSelector((state) => state.studentAuth.student);
  const [open, setOpen] = useState(false);

  useEffect(() => { setOpen(false); }, [location.pathname]);

  const handleLogout = async () => {
    await dispatch(logoutStudent());
    navigate('/student/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-cream-50">
      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className="container-page flex h-16 items-center justify-between gap-4">
          <Link to="/student" className="flex min-w-0 items-center gap-3">
            <img src={logo} alt="WBBVET University logo" className="h-11 w-11 shrink-0 object-contain" />
            <span className="min-w-0">
              <span className="block truncate font-display text-lg font-bold leading-tight text-maroon-800">{UNIVERSITY.name}</span>
              <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-gold-700">Student Portal</span>
            </span>
          </Link>
          <div className="hidden items-center gap-3 sm:flex">
            <Link to="/" className="btn-ghost btn-sm"><ExternalLink className="h-4 w-4" />University Website</Link>
            <div className="flex items-center gap-2.5 border-l border-line pl-3">
              <Avatar name={student?.fullName} src={student?.photo} size="sm" />
              <div className="hidden md:block">
                <p className="max-w-[160px] truncate text-sm font-semibold leading-tight text-ink">{student?.fullName}</p>
                <p className="font-mono text-[11px] text-ink-muted">{student?.enrollmentNo}</p>
              </div>
            </div>
            <button type="button" onClick={handleLogout} className="btn-icon" aria-label="Sign out" title="Sign out"><LogOut className="h-4 w-4" /></button>
          </div>
          <button type="button" className="btn-icon sm:hidden" onClick={() => setOpen((v) => !v)} aria-label="Toggle menu">
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
        {open && (
          <div className="border-t border-line bg-white px-4 py-3 sm:hidden">
            <div className="mb-3 flex items-center gap-3 rounded-lg bg-cream-100 p-3">
              <Avatar name={student?.fullName} src={student?.photo} size="sm" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">{student?.fullName}</p>
                <p className="font-mono text-[11px] text-ink-muted">{student?.enrollmentNo}</p>
              </div>
            </div>
            <ul className="space-y-0.5">
              {NAV.map((item) => (
                <li key={item.to}>
                  <NavLink to={item.to} end={item.end} className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${isActive ? 'bg-maroon-50 text-maroon-800' : 'text-ink-light'}`}>
                    <item.icon className="h-4 w-4" />{item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
            <div className="mt-3 flex gap-2 border-t border-line pt-3">
              <Link to="/" className="btn-outline btn-sm flex-1">Website</Link>
              <button type="button" onClick={handleLogout} className="btn-danger btn-sm flex-1"><LogOut className="h-4 w-4" />Sign out</button>
            </div>
          </div>
        )}
      </header>

      <div className="border-b border-line bg-maroon-900">
        <div className="container-page hidden items-center gap-1 py-2 sm:flex">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `flex items-center gap-2 rounded-md px-3 py-2 text-[13px] font-semibold transition ${isActive ? 'bg-white/15 text-white' : 'text-cream-100/80 hover:bg-white/10 hover:text-white'}`}
            >
              <item.icon className="h-4 w-4" />{item.label}
            </NavLink>
          ))}
          <span className="ml-auto text-[11px] text-cream-100/60">Signed in as <span className="font-semibold text-gold-300">{student?.enrollmentNo}</span></span>
        </div>
      </div>

      {student?.mustChangePassword && !location.pathname.startsWith('/student/change-password') && (
        <div className="border-b border-amber-200 bg-amber-50">
          <div className="container-page flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs text-amber-900">
            <span className="flex items-center gap-2"><ShieldAlert className="h-4 w-4 shrink-0" />You are still using your date-of-birth default password. Please set a personal password to keep your account secure.</span>
            <Link to="/student/change-password" className="font-bold underline underline-offset-2">Change password now</Link>
          </div>
        </div>
      )}

      <main className="container-page py-7 sm:py-9">
        <Outlet />
      </main>

      <footer className="border-t border-line bg-white py-6">
        <div className="container-page flex flex-col items-center justify-between gap-2 text-center text-[11px] text-ink-muted sm:flex-row sm:text-left">
          <p>© {new Date().getFullYear()} {UNIVERSITY.name} · Student Portal</p>
          <p>Need help? Contact your study centre or write to <a href={`mailto:${UNIVERSITY.email}`} className="font-semibold text-maroon-700">{UNIVERSITY.email}</a></p>
        </div>
      </footer>
      <ConfirmDialogHost />
    </div>
  );
}
