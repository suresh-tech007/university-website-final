import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { KeyRound, ShieldAlert, ShieldCheck } from 'lucide-react';
import { studentApi } from '../../services/endpoints.js';
import { Button, Input } from '../../components/ui/index.jsx';
import { setStudent } from '../../features/auth/studentAuthSlice.js';
import { getErrorMessage } from '../../utils/format.js';

export default function StudentChangePassword() {
  const dispatch = useDispatch();
  const student = useSelector((state) => state.studentAuth.student);
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (field, value) => setForm((f) => ({ ...f, [field]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.currentPassword) { setError('Enter your current password'); return; }
    if (form.newPassword.length < 8 || !/[A-Za-z]/.test(form.newPassword) || !/\d/.test(form.newPassword)) {
      setError('New password must be at least 8 characters and include at least one letter and one number'); return;
    }
    if (form.newPassword !== form.confirmPassword) { setError('New password and confirmation do not match'); return; }
    if (form.newPassword === form.currentPassword) { setError('New password must be different from your current password'); return; }
    setSaving(true);
    try {
      const res = await studentApi.changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword });
      toast.success(res.message || 'Password changed successfully');
      setForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      if (student) dispatch(setStudent({ ...student, mustChangePassword: false }));
    } catch (err) {
      const msg = getErrorMessage(err, 'Could not change password');
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow">Account Security</p>
        <h1 className="mt-1 font-display text-2xl font-bold text-ink sm:text-3xl">Change Password</h1>
        <p className="mt-1 text-sm text-ink-light">Set a strong password for your student portal account. You will use it with your enrollment number to sign in.</p>
      </div>

      {student?.mustChangePassword && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <p>You are currently using your default password (date of birth in DDMMYYYY format). Please change it now. Enter your date-of-birth password as the “current password” below.</p>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,480px)_minmax(0,1fr)]">
        <form onSubmit={handleSubmit} className="card overflow-hidden" noValidate>
          <div className="card-header">
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-maroon-50 text-maroon-700"><KeyRound className="h-4 w-4" /></span>
              <div><h2 className="card-title">Update Password</h2><p className="text-xs text-ink-light">Minimum 8 characters with letters and numbers.</p></div>
            </div>
          </div>
          <div className="space-y-4 p-5">
            <Input label="Current Password" type="password" required value={form.currentPassword} onChange={(e) => set('currentPassword', e.target.value)} autoComplete="current-password" error={!student?.mustChangePassword ? error && !form.newPassword ? error : undefined : undefined} />
            <Input label="New Password" type="password" required value={form.newPassword} onChange={(e) => set('newPassword', e.target.value)} autoComplete="new-password" hint="At least 8 characters, including a letter and a number" />
            <Input label="Confirm New Password" type="password" required value={form.confirmPassword} onChange={(e) => set('confirmPassword', e.target.value)} autoComplete="new-password" error={error || undefined} />
            {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
          </div>
          <div className="flex justify-end border-t border-line bg-cream-50 px-5 py-3.5">
            <Button type="submit" icon={KeyRound} loading={saving}>Change Password</Button>
          </div>
        </form>

        <div className="card h-fit p-5">
          <p className="flex items-center gap-2 text-sm font-bold text-ink"><ShieldCheck className="h-4 w-4 text-emerald-600" />Password safety tips</p>
          <ul className="mt-3 space-y-2.5 text-sm text-ink-light">
            <li>• Use at least 8 characters, mixing letters and numbers (for example, a phrase only you know).</li>
            <li>• Do not reuse the password from your email or social media accounts.</li>
            <li>• Never share your password with anyone — University staff will never ask for it.</li>
            <li>• If you think someone else knows your password, change it immediately and inform your study centre.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
