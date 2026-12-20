import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import {
  Camera, KeyRound, Laptop, LogOut, MonitorSmartphone, Save, ShieldCheck, Smartphone, UserRound, Clock,
} from 'lucide-react';
import { authApi } from '../../services/endpoints.js';
import { useQuery } from '../../hooks/useQuery.js';
import { Button, Input, Spinner, ErrorState, ConfirmDialogHost, Avatar } from '../../components/ui/index.jsx';
import { openConfirm } from '../../features/ui/uiSlice.js';
import { adminSessionExpired, setUser } from '../../features/auth/authSlice.js';
import { ROLES } from '../../utils/constants.js';
import { formatDateTime, getErrorMessage } from '../../utils/format.js';

function deviceIcon(ua = '') {
  if (/iphone|android|mobile/i.test(ua)) return Smartphone;
  if (/ipad|tablet/i.test(ua)) return MonitorSmartphone;
  return Laptop;
}

export default function Profile() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const user = useSelector((state) => state.auth.user);
  const passwordRef = useRef(null);

  const [profile, setProfile] = useState({ name: '', phone: '', designation: '' });
  const [avatarFile, setAvatarFile] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const avatarInput = useRef(null);

  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwError, setPwError] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  useEffect(() => {
    if (user) setProfile({ name: user.name || '', phone: user.phone || '', designation: user.designation || '' });
  }, [user]);

  useEffect(() => {
    if (location.hash === '#password' && passwordRef.current) passwordRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [location.hash]);

  const sessionsFetcher = useCallback(() => authApi.sessions(), []);
  const { data: sessions, loading: sessionsLoading, error: sessionsError, refetch: refetchSessions } = useQuery(sessionsFetcher, []);

  const handleProfileSave = async (e) => {
    e.preventDefault(); setSavingProfile(true);
    try {
      const fd = new FormData();
      fd.append('name', profile.name); fd.append('phone', profile.phone); fd.append('designation', profile.designation);
      if (avatarFile) fd.append('image', avatarFile);
      const res = await authApi.updateProfile(fd);
      if (res.data?.user) dispatch(setUser(res.data.user));
      toast.success('Profile updated');
      setAvatarFile(null);
    } catch (err) { toast.error(getErrorMessage(err, 'Could not update profile')); }
    finally { setSavingProfile(false); }
  };

  const handlePasswordSave = async (e) => {
    e.preventDefault(); setPwError('');
    if (pw.newPassword.length < 8 || !/[A-Za-z]/.test(pw.newPassword) || !/\d/.test(pw.newPassword)) { setPwError('New password must be at least 8 characters and include a letter and a number'); return; }
    if (pw.newPassword !== pw.confirmPassword) { setPwError('New password and confirmation do not match'); return; }
    setSavingPw(true);
    try {
      await authApi.changePassword({ currentPassword: pw.currentPassword, newPassword: pw.newPassword });
      toast.success('Password changed successfully');
      setPw({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) { toast.error(getErrorMessage(err, 'Could not change password')); }
    finally { setSavingPw(false); }
  };

  const revokeSession = (session) => {
    dispatch(openConfirm({
      title: 'Sign out this device?', message: 'That session will be signed out immediately. You will stay signed in on this device.', confirmLabel: 'Sign Out Device', tone: 'danger',
      onConfirm: async () => {
        try { await authApi.revokeSession(session.id); toast.success('Session revoked'); refetchSessions(); }
        catch (err) { toast.error(getErrorMessage(err)); }
      },
    }));
  };

  const logoutAll = () => {
    dispatch(openConfirm({
      title: 'Sign out of all devices?', message: 'All active sessions, including this one, will be signed out. You will need to sign in again.', confirmLabel: 'Sign Out Everywhere', tone: 'danger',
      onConfirm: async () => {
        try { await authApi.logoutAll(); } catch { /* ignore */ }
        dispatch(adminSessionExpired());
        navigate('/admin/login', { replace: true });
      },
    }));
  };

  if (!user) return null;

  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow">My Account</p>
        <h1 className="mt-1 font-display text-2xl font-bold text-ink sm:text-3xl">Profile & Security</h1>
        <p className="mt-1 text-sm text-ink-light">Manage your personal details, change your password and review devices signed in to your account.</p>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
        {/* Profile card */}
        <div className="card h-fit overflow-hidden">
          <div className="h-20 bg-gradient-to-r from-maroon-900 via-maroon-700 to-gold-500" />
          <div className="-mt-12 px-5 pb-5">
            <div className="relative inline-block">
              <Avatar name={user.name} src={user.avatar} size="lg" className="h-24 w-24 border-4 border-white text-2xl shadow-card" />
              <button type="button" onClick={() => avatarInput.current?.click()} className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-maroon-700 text-white shadow hover:bg-maroon-800" title="Change photo" aria-label="Change profile photo"><Camera className="h-4 w-4" /></button>
              <input ref={avatarInput} type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) { setAvatarFile(f); } }} />
            </div>
            <h2 className="mt-3 font-display text-xl font-bold text-ink">{user.name}</h2>
            <p className="text-sm text-ink-light">{user.email}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="badge bg-maroon-50 text-maroon-800"><ShieldCheck className="h-3 w-3" />{ROLES[user.role] || user.role}</span>
              {user.designation && <span className="badge bg-cream-200 text-ink-light">{user.designation}</span>}
            </div>
            {avatarFile && <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">Selected photo: <strong>{avatarFile.name}</strong>. Click “Save Profile” to upload it.</p>}
          </div>
          <form onSubmit={handleProfileSave} className="space-y-4 border-t border-line p-5">
            <Input label="Full Name" required value={profile.name} onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))} />
            <Input label="Email Address" value={user.email} disabled hint="Email is used to sign in and cannot be changed here" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Phone" value={profile.phone} onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))} />
              <Input label="Designation" value={profile.designation} onChange={(e) => setProfile((p) => ({ ...p, designation: e.target.value }))} />
            </div>
            <Button type="submit" icon={Save} loading={savingProfile} className="w-full">Save Profile</Button>
          </form>
        </div>

        <div className="space-y-5">
          {/* Change password */}
          <form ref={passwordRef} id="password" onSubmit={handlePasswordSave} className="card scroll-mt-24 overflow-hidden">
            <div className="card-header">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-maroon-50 text-maroon-700"><KeyRound className="h-4 w-4" /></span>
                <div><h2 className="card-title">Change Password</h2><p className="text-xs text-ink-light">Use a strong password you do not use on other websites.</p></div>
              </div>
            </div>
            <div className="grid gap-4 p-5 sm:grid-cols-3">
              <Input label="Current Password" type="password" required value={pw.currentPassword} onChange={(e) => setPw((p) => ({ ...p, currentPassword: e.target.value }))} autoComplete="current-password" wrapperClassName="sm:col-span-3" />
              <Input label="New Password" type="password" required value={pw.newPassword} onChange={(e) => setPw((p) => ({ ...p, newPassword: e.target.value }))} autoComplete="new-password" hint="At least 8 characters with a letter and a number" />
              <Input label="Confirm New Password" type="password" required value={pw.confirmPassword} onChange={(e) => setPw((p) => ({ ...p, confirmPassword: e.target.value }))} autoComplete="new-password" />
              {pwError && <p className="error-text sm:col-span-3">{pwError}</p>}
            </div>
            <div className="flex justify-end border-t border-line bg-cream-50 px-5 py-3.5">
              <Button type="submit" icon={KeyRound} loading={savingPw}>Update Password</Button>
            </div>
          </form>

          {/* Sessions */}
          <div className="card overflow-hidden">
            <div className="card-header">
              <div>
                <h2 className="card-title">Active Sessions</h2>
                <p className="text-xs text-ink-light">Devices currently signed in to your account. Revoke any session you do not recognise.</p>
              </div>
              <Button variant="outline" size="sm" icon={LogOut} onClick={logoutAll}>Sign Out Everywhere</Button>
            </div>
            {sessionsLoading && !sessions && <div className="flex justify-center py-10"><Spinner label="Loading sessions…" /></div>}
            {sessionsError && !sessions && <ErrorState message="Could not load active sessions." onRetry={refetchSessions} />}
            {sessions && sessions.length === 0 && <p className="px-5 py-8 text-center text-sm text-ink-light">No active sessions found.</p>}
            {sessions && sessions.length > 0 && (
              <ul className="divide-y divide-line/70">
                {sessions.map((s) => {
                  const Icon = deviceIcon(s.userAgent);
                  return (
                    <li key={s.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${s.current ? 'bg-emerald-50 text-emerald-700' : 'bg-cream-100 text-ink-light'}`}><Icon className="h-4 w-4" /></span>
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
                          <span className="max-w-[320px] truncate">{s.userAgent || 'Unknown device'}</span>
                          {s.current && <span className="badge bg-emerald-50 text-emerald-700">This device</span>}
                        </p>
                        <p className="mt-0.5 text-[11px] text-ink-muted">IP {s.ip || '—'} · Last active {formatDateTime(s.lastUsedAt)} · Signed in {formatDateTime(s.createdAt)}</p>
                      </div>
                      {!s.current && <Button variant="outline" size="sm" icon={LogOut} onClick={() => revokeSession(s)}>Sign out</Button>}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="flex items-start gap-2.5 rounded-xl border border-line bg-white px-4 py-3 text-xs text-ink-light">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-gold-600" />
            <p>For security, admin sessions expire after 30 minutes of inactivity and are renewed silently while you keep working. Changing your password signs out all other devices automatically.</p>
          </div>
        </div>
      </div>
      <ConfirmDialogHost />
    </div>
  );
}
