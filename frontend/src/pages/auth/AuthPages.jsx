import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck, UserRound } from 'lucide-react';
import logo from '../../assets/logo.png';
import { loginAdmin } from '../../features/auth/authSlice.js';
import { loginStudent } from '../../features/auth/studentAuthSlice.js';
import { authApi } from '../../services/endpoints.js';
import { Button, Field } from '../../components/ui/index.jsx';
import { UNIVERSITY } from '../../utils/constants.js';
import { getErrorMessage } from '../../utils/format.js';

function AuthShell({ children, title, subtitle, accent = 'maroon' }) {
  return (
    <div className="grid min-h-screen bg-cream lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)]">
      <div className="relative hidden overflow-hidden bg-maroon-950 text-cream-100 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{ backgroundImage: 'url(https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=1400&q=70)', backgroundSize: 'cover', backgroundPosition: 'center' }}
          aria-hidden="true"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-maroon-950 via-maroon-950/92 to-maroon-900/70" aria-hidden="true" />
        <div className="relative flex items-center gap-3.5">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white p-1.5"><img src={logo} alt="" className="h-full w-full object-contain" /></span>
          <div>
            <p className="font-display text-xl font-bold text-white">{UNIVERSITY.name}</p>
            <p className="text-xs text-gold-300">{UNIVERSITY.boardName}</p>
          </div>
        </div>
        <div className="relative max-w-lg">
          <p className="font-mono text-[11px] font-medium uppercase tracking-[0.24em] text-gold-400">University Management System</p>
          <h1 className="mt-3 text-balance font-display text-4xl font-bold leading-tight text-white">One secure workspace for admissions, examinations and results.</h1>
          <p className="mt-4 text-base leading-relaxed text-cream-100/75">
            Manage students, study centres, examination sessions, result entry, publications, notices and website content — with role-based access and a complete audit trail.
          </p>
        </div>
        <div className="relative grid grid-cols-3 gap-3 text-xs">
          {[['Role-based access', 'Six staff roles'], ['Verified marksheets', 'QR + Verification ID'], ['Audit trail', 'Every action logged']].map(([t, d]) => (
            <div key={t} className="rounded-xl border border-white/10 bg-white/[0.06] p-3.5">
              <p className="font-semibold text-white">{t}</p>
              <p className="mt-0.5 text-cream-100/65">{d}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-col justify-center px-5 py-10 sm:px-10 lg:px-12">
        <div className="mx-auto w-full max-w-md">
          <Link to="/" className="mb-8 inline-flex items-center gap-3 lg:hidden">
            <img src={logo} alt="" className="h-12 w-auto object-contain" />
            <div>
              <p className="font-display text-lg font-bold leading-tight text-maroon-800">{UNIVERSITY.name}</p>
              <p className="text-[11px] text-ink-light">{UNIVERSITY.boardName}</p>
            </div>
          </Link>
          <div className={`mb-6 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${accent === 'gold' ? 'bg-gold-100 text-gold-800' : 'bg-maroon-50 text-maroon-800'}`}>
            {accent === 'gold' ? <UserRound className="h-3.5 w-3.5" /> : <ShieldCheck className="h-3.5 w-3.5" />}
            {accent === 'gold' ? 'Student Portal' : 'Staff / Administrator Access'}
          </div>
          <h2 className="font-display text-3xl font-bold text-ink">{title}</h2>
          <p className="mt-1.5 text-sm text-ink-light">{subtitle}</p>
          <div className="mt-7">{children}</div>
          <p className="mt-8 text-center text-xs text-ink-muted">
            <Link to="/" className="inline-flex items-center gap-1.5 hover:text-maroon-700"><ArrowLeft className="h-3.5 w-3.5" /> Back to University website</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

function PasswordInput({ id, value, onChange, placeholder, autoComplete }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={show ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className="input pr-11"
        required
      />
      <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-ink-muted hover:text-maroon-700" aria-label={show ? 'Hide password' : 'Show password'}>
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

/* -------------------------------- Admin login ------------------------------- */

export function AdminLogin() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { status } = useSelector((state) => state.auth);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (status === 'authenticated') return <Navigate to={location.state?.from || '/admin'} replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await dispatch(loginAdmin({ email: email.trim(), password })).unwrap();
      navigate(location.state?.from || '/admin', { replace: true });
    } catch (err) {
      setError(typeof err === 'string' ? err : 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell title="Sign in to the Admin Dashboard" subtitle="Use your official University staff credentials. Sessions are secured with HTTP-only cookies.">
      <form onSubmit={handleSubmit} className="card p-6 sm:p-7" noValidate>
        {error && (
          <div role="alert" className="mb-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><span>{error}</span>
          </div>
        )}
        <div className="space-y-4">
          <Field label="Email address" htmlFor="admin-email" required>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input id="admin-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@wbbvet.ac.in" className="input pl-9" autoComplete="username" required />
            </div>
          </Field>
          <Field label="Password" htmlFor="admin-password" required>
            <PasswordInput id="admin-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter your password" autoComplete="current-password" />
          </Field>
        </div>
        <div className="mt-2 text-right">
          <Link to="/forgot-password" className="text-xs font-semibold text-maroon-700 hover:text-maroon-900">Forgot password?</Link>
        </div>
        <Button type="submit" size="lg" className="mt-5 w-full" loading={submitting} icon={Lock}>{submitting ? 'Signing in…' : 'Sign in securely'}</Button>
        <div className="mt-5 border-t border-line pt-4 text-center text-xs text-ink-light">
          Are you a student? <Link to="/student/login" className="link-underline">Use the Student Portal</Link>
        </div>
      </form>
    </AuthShell>
  );
}

/* ------------------------------- Student login ------------------------------ */

export function StudentLogin() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { status } = useSelector((state) => state.studentAuth);
  const [enrollmentNo, setEnrollmentNo] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (status === 'authenticated') return <Navigate to={location.state?.from || '/student'} replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await dispatch(loginStudent({ enrollmentNo: enrollmentNo.trim().toUpperCase(), password })).unwrap();
      navigate(location.state?.from || '/student', { replace: true });
    } catch (err) {
      setError(typeof err === 'string' ? err : 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell accent="gold" title="Student Portal Sign In" subtitle="View your profile, published results and download your marksheet.">
      <form onSubmit={handleSubmit} className="card p-6 sm:p-7" noValidate>
        {error && (
          <div role="alert" className="mb-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><span>{error}</span>
          </div>
        )}
        <div className="space-y-4">
          <Field label="Enrollment Number" htmlFor="student-enrollment" required>
            <input
              id="student-enrollment"
              value={enrollmentNo}
              onChange={(e) => setEnrollmentNo(e.target.value.toUpperCase())}
              placeholder="e.g. WBB2026001"
              className="input font-mono uppercase"
              autoComplete="username"
              spellCheck={false}
              required
            />
          </Field>
          <Field label="Password" htmlFor="student-password" required hint="First time here? Use your date of birth in DDMMYYYY format (e.g. 14052004).">
            <PasswordInput id="student-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter your password" autoComplete="current-password" />
          </Field>
        </div>
        <Button type="submit" size="lg" className="mt-5 w-full" loading={submitting} icon={KeyRound}>{submitting ? 'Signing in…' : 'Sign in to Student Portal'}</Button>
        <div className="mt-5 rounded-lg bg-cream-100 px-4 py-3 text-xs leading-relaxed text-ink-light">
          <p className="font-semibold text-ink">Trouble signing in?</p>
          <p className="mt-0.5">Contact your study centre to verify your date of birth and enrollment number, or ask them to reset your portal password.</p>
        </div>
      </form>
    </AuthShell>
  );
}

/* ------------------------------ Forgot password ----------------------------- */

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(null);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await authApi.forgotPassword(email.trim());
      setSent(res);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell title="Reset your password" subtitle="Enter the email address linked to your staff account and we will send you a secure reset link.">
      <div className="card p-6 sm:p-7">
        {sent ? (
          <div className="text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600"><CheckCircle2 className="h-6 w-6" /></span>
            <h3 className="mt-4 font-display text-xl font-bold text-ink">Check your inbox</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-light">{sent.message || 'If an account exists for that email address, a password reset link has been sent.'}</p>
            {sent.data?.resetUrl && (
              <div className="mt-4 rounded-lg border border-gold-300 bg-gold-50 p-3 text-left text-xs text-ink-light">
                <p className="font-semibold text-ink">Development mode — email delivery is not configured</p>
                <p className="mt-1 break-all">Reset link: <a href={sent.data.resetUrl} className="link-underline">{sent.data.resetUrl}</a></p>
              </div>
            )}
            <Link to="/admin/login" className="btn-primary mt-6 w-full"><ArrowLeft className="h-4 w-4" />Back to Sign in</Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            {error && (
              <div role="alert" className="mb-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><span>{error}</span>
              </div>
            )}
            <Field label="Email address" htmlFor="forgot-email" required>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                <input id="forgot-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@wbbvet.ac.in" className="input pl-9" autoComplete="email" required />
              </div>
            </Field>
            <Button type="submit" size="lg" className="mt-5 w-full" loading={submitting}>{submitting ? 'Sending…' : 'Send reset link'}</Button>
            <div className="mt-5 text-center text-xs text-ink-light">
              Remembered it? <Link to="/admin/login" className="link-underline">Back to Sign in</Link>
            </div>
          </form>
        )}
      </div>
    </AuthShell>
  );
}

/* ------------------------------ Reset password ------------------------------ */

export function ResetPassword() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) { setError('Password must be at least 8 characters long.'); return; }
    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) { setError('Password must include at least one letter and one number.'); return; }
    if (password !== confirm) { setError('Passwords do not match.'); return; }
    setSubmitting(true);
    try {
      await authApi.resetPassword({ token, password });
      navigate('/admin/login', { replace: true, state: { reset: true } });
    } catch (err) {
      setError(getErrorMessage(err, 'The reset link is invalid or has expired.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell title="Choose a new password" subtitle="Your new password must be at least 8 characters and include a letter and a number.">
      <form onSubmit={handleSubmit} className="card p-6 sm:p-7" noValidate>
        {error && (
          <div role="alert" className="mb-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><span>{error}</span>
          </div>
        )}
        <div className="space-y-4">
          <Field label="New password" htmlFor="reset-password" required>
            <PasswordInput id="reset-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter new password" autoComplete="new-password" />
          </Field>
          <Field label="Confirm new password" htmlFor="reset-confirm" required>
            <PasswordInput id="reset-confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Re-enter new password" autoComplete="new-password" />
          </Field>
        </div>
        <Button type="submit" size="lg" className="mt-5 w-full" loading={submitting}>{submitting ? 'Updating password…' : 'Update password'}</Button>
        <div className="mt-5 text-center text-xs text-ink-light">
          <Link to="/admin/login" className="link-underline">Back to Sign in</Link>
        </div>
      </form>
    </AuthShell>
  );
}
