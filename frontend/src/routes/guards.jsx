import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useSelector } from 'react-redux';
import { Spinner } from '../components/ui/index.jsx';

function FullScreenLoader({ label }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-cream">
      <Spinner className="h-8 w-8" label={label} />
    </div>
  );
}

export function AdminGuard({ permissions = [] }) {
  const { user, status } = useSelector((state) => state.auth);
  const location = useLocation();

  if (status === 'loading') return <FullScreenLoader label="Checking your session…" />;
  if (status !== 'authenticated' || !user) {
    return <Navigate to="/admin/login" replace state={{ from: `${location.pathname}${location.search}` }} />;
  }
  if (permissions.length) {
    const granted = user.permissions || [];
    if (!permissions.every((p) => granted.includes(p))) {
      return (
        <div className="card mx-auto max-w-lg p-8 text-center">
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-gold-700">403 · Access denied</p>
          <h2 className="mt-2 font-display text-2xl font-bold text-ink">You do not have permission to view this page</h2>
          <p className="mt-2 text-sm text-ink-light">Your role ({user.roleLabel || user.role}) does not include access to this module. Contact a Super Admin if you believe this is a mistake.</p>
          <a href="/admin" className="btn-primary mt-5">Back to Dashboard</a>
        </div>
      );
    }
  }
  return <Outlet />;
}

export function StudentGuard() {
  const { student, status } = useSelector((state) => state.studentAuth);
  const location = useLocation();

  if (status === 'loading') return <FullScreenLoader label="Checking your session…" />;
  if (status !== 'authenticated' || !student) {
    return <Navigate to="/student/login" replace state={{ from: `${location.pathname}${location.search}` }} />;
  }
  return <Outlet />;
}

export function GuestOnly({ children, status, authenticated }) {
  if (status === 'loading') return <FullScreenLoader label="Please wait…" />;
  if (authenticated) return <Navigate to="/" replace />;
  return children;
}
