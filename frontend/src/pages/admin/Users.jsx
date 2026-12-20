import { useCallback, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { KeyRound, Pencil, Plus, ShieldCheck, Trash2, UserCog, UserRound, Power } from 'lucide-react';
import { usersApi } from '../../services/endpoints.js';
import { useQuery, useDebounce } from '../../hooks/useQuery.js';
import {
  Button, Input, Select, Toggle, Modal, Pagination, SearchInput, EmptyState, ErrorState, Spinner, ConfirmDialogHost, Avatar,
} from '../../components/ui/index.jsx';
import { openConfirm } from '../../features/ui/uiSlice.js';
import { ROLES } from '../../utils/constants.js';
import { formatDateTime, getErrorMessage, getFieldErrors } from '../../utils/format.js';

const emptyForm = { name: '', email: '', password: '', role: 'content_manager', phone: '', designation: '', isActive: true };

function UserModal({ open, onClose, editing, roles, onSaved }) {
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const isEdit = Boolean(editing);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (editing) {
      setForm({ name: editing.name || '', email: editing.email || '', password: '', role: editing.role || 'content_manager', phone: editing.phone || '', designation: editing.designation || '', isActive: editing.isActive !== false });
    } else setForm(emptyForm);
  }, [open, editing]);

  const set = (f, v) => setForm((s) => ({ ...s, [f]: v }));
  const selectedRole = roles.find((r) => r.value === form.role);

  const handleSubmit = async (e) => {
    e.preventDefault(); setErrors({}); setSaving(true);
    try {
      const payload = { name: form.name, email: form.email, role: form.role, phone: form.phone, designation: form.designation, isActive: form.isActive };
      if (!isEdit) payload.password = form.password;
      if (isEdit) await usersApi.update(editing.id, payload);
      else await usersApi.create(payload);
      toast.success(isEdit ? 'User updated' : 'User account created');
      onSaved(); onClose();
    } catch (error) {
      setErrors(getFieldErrors(error));
      toast.error(getErrorMessage(error, 'Could not save user'));
    } finally { setSaving(false); }
  };

  return (
    <Modal
      open={open} onClose={onClose} size="lg"
      title={isEdit ? 'Edit User Account' : 'Create User Account'}
      description="Staff accounts can sign in to the admin dashboard. Access is controlled by the assigned role."
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" form="user-form" loading={saving}>{isEdit ? 'Save Changes' : 'Create Account'}</Button></>}
    >
      <form id="user-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Full Name" required value={form.name} onChange={(e) => set('name', e.target.value)} error={errors.name} placeholder="e.g. Dr. Ananya Sen" />
          <Input label="Email Address" type="email" required value={form.email} onChange={(e) => set('email', e.target.value)} error={errors.email} placeholder="name@wbbvet.ac.in" />
          <Input label="Phone (optional)" value={form.phone} onChange={(e) => set('phone', e.target.value)} error={errors.phone} />
          <Input label="Designation (optional)" value={form.designation} onChange={(e) => set('designation', e.target.value)} error={errors.designation} placeholder="e.g. Examination Controller" />
          <Select label="Role" required value={form.role} onChange={(e) => set('role', e.target.value)} error={errors.role} options={roles.map((r) => ({ value: r.value, label: r.label }))} />
          {!isEdit && (
            <Input label="Temporary Password" type="password" required value={form.password} onChange={(e) => set('password', e.target.value)} error={errors.password} hint="Minimum 8 characters with at least one letter and one number" placeholder="e.g. Staff@12345" autoComplete="new-password" />
          )}
        </div>
        {selectedRole && (
          <div className="rounded-lg border border-line bg-cream-50 p-4">
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-ink-light"><ShieldCheck className="h-3.5 w-3.5 text-gold-600" />Permissions for {selectedRole.label}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {selectedRole.permissions.map((p) => <span key={p} className="rounded bg-white px-2 py-0.5 font-mono text-[10px] font-medium text-ink-light ring-1 ring-line">{p}</span>)}
            </div>
          </div>
        )}
        <Toggle checked={form.isActive} onChange={(v) => set('isActive', v)} label="Account active" description="Inactive users cannot sign in. Their existing sessions are revoked when deactivated." />
      </form>
    </Modal>
  );
}

function ResetPasswordModal({ open, onClose, user, onDone }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (open) { setPassword(''); setError(''); } }, [open]);

  const handleSubmit = async (e) => {
    e.preventDefault(); setError('');
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) { setError('Password must be at least 8 characters and include a letter and a number'); return; }
    setSaving(true);
    try {
      await usersApi.resetPassword(user.id, password);
      toast.success('Password reset. The user must sign in again.');
      onDone(); onClose();
    } catch (err) { toast.error(getErrorMessage(err)); }
    finally { setSaving(false); }
  };

  return (
    <Modal
      open={open} onClose={onClose} size="sm" title="Reset User Password"
      description={user ? `Set a new temporary password for ${user.name} (${user.email}). Their active sessions will be signed out.` : ''}
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" form="reset-password-form" loading={saving}>Reset Password</Button></>}
    >
      <form id="reset-password-form" onSubmit={handleSubmit} className="space-y-3" noValidate>
        <Input label="New Password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} error={error} hint="Minimum 8 characters with at least one letter and one number" autoComplete="new-password" />
      </form>
    </Modal>
  );
}

export default function Users() {
  const dispatch = useDispatch();
  const currentUser = useSelector((state) => state.auth.user);
  const perms = currentUser?.permissions || [];
  const canWrite = perms.includes('users:write');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search, 400);
  const [filters, setFilters] = useState({ role: '', status: '' });
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [resetUser, setResetUser] = useState(null);

  const rolesFetcher = useCallback(() => usersApi.roles(), []);
  const { data: roles } = useQuery(rolesFetcher, []);
  const roleList = roles || [];

  const params = { page, limit: 12, ...(debounced ? { search: debounced } : {}), ...(filters.role ? { role: filters.role } : {}), ...(filters.status ? { status: filters.status } : {}) };
  const fetcher = useCallback(() => usersApi.list(params), [page, debounced, filters.role, filters.status]);
  const { data, meta, loading, error, refetch } = useQuery(fetcher, [page, debounced, filters.role, filters.status]);
  const users = data?.users || [];

  const setFilter = (k, v) => { setFilters((f) => ({ ...f, [k]: v })); setPage(1); };

  const handleToggle = (user) => {
    dispatch(openConfirm({
      title: user.isActive ? `Deactivate ${user.name}?` : `Activate ${user.name}?`,
      message: user.isActive ? 'The user will no longer be able to sign in and all active sessions will be revoked.' : 'The user will be able to sign in again with their existing password.',
      confirmLabel: user.isActive ? 'Deactivate' : 'Activate', tone: user.isActive ? 'danger' : 'primary',
      onConfirm: async () => {
        try { const res = await usersApi.toggle(user.id); toast.success(res.message || 'User updated'); refetch(); }
        catch (err) { toast.error(getErrorMessage(err)); }
      },
    }));
  };

  const handleDelete = (user) => {
    dispatch(openConfirm({
      title: `Delete ${user.name}?`, message: `The account ${user.email} will be permanently removed. Their activity log history is kept for audit purposes.`, confirmLabel: 'Delete User', tone: 'danger',
      onConfirm: async () => {
        try { await usersApi.remove(user.id); toast.success('User deleted'); refetch(); }
        catch (err) { toast.error(getErrorMessage(err)); }
      },
    }));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Administration</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-ink sm:text-3xl">Users & Roles</h1>
          <p className="mt-1 text-sm text-ink-light">Manage staff accounts for Super Admin, Admin, Examination Controller, Result Manager, Centre Manager and Content Manager roles.</p>
        </div>
        {canWrite && <Button icon={Plus} onClick={() => { setEditing(null); setModalOpen(true); }}>Create User</Button>}
      </div>

      <div className="card overflow-hidden">
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-2 lg:grid-cols-4">
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search by name, email or phone…" className="lg:col-span-2" />
          <Select aria-label="Filter by role" value={filters.role} onChange={(e) => setFilter('role', e.target.value)} placeholder="All roles" options={roleList.map((r) => ({ value: r.value, label: r.label }))} />
          <Select aria-label="Filter by status" value={filters.status} onChange={(e) => setFilter('status', e.target.value)} placeholder="All statuses" options={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }]} />
        </div>

        {loading && !data && <div className="flex justify-center py-16"><Spinner className="h-8 w-8" label="Loading users…" /></div>}
        {error && !data && <ErrorState message="Could not load user accounts." onRetry={refetch} />}
        {!loading && !error && users.length === 0 && (
          <EmptyState icon={UserCog} title="No users found" description={debounced || filters.role || filters.status ? 'Try changing the search or filters.' : 'Create staff accounts and assign roles.'} action={canWrite ? <Button icon={Plus} onClick={() => { setEditing(null); setModalOpen(true); }}>Create User</Button> : null} />
        )}

        {users.length > 0 && (
          <>
            <div className="table-wrap">
              <table className="table min-w-[900px]">
                <thead><tr><th>User</th><th>Role</th><th>Phone / Designation</th><th>Status</th><th>Last Login</th><th className="text-right">Actions</th></tr></thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <div className="flex items-center gap-3">
                          <Avatar name={u.name} src={u.avatar} size="sm" />
                          <div className="min-w-0">
                            <p className="flex items-center gap-1.5 truncate font-semibold text-ink">{u.name}{u.id === currentUser?.id && <span className="badge bg-cream-200 text-[10px] text-ink-light">You</span>}</p>
                            <p className="truncate text-xs text-ink-muted">{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td><span className="badge bg-maroon-50 text-maroon-800"><ShieldCheck className="h-3 w-3" />{ROLES[u.role] || u.roleLabel || u.role}</span></td>
                      <td className="text-xs text-ink-light"><span className="block">{u.phone || '—'}</span><span className="text-ink-muted">{u.designation || '—'}</span></td>
                      <td><span className={`badge ${u.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{u.isActive ? 'Active' : 'Inactive'}</span></td>
                      <td className="whitespace-nowrap text-xs text-ink-light">{u.lastLoginAt ? formatDateTime(u.lastLoginAt) : <span className="text-ink-muted">Never</span>}</td>
                      <td>
                        <div className="flex items-center justify-end gap-1">
                          {canWrite && (
                            <>
                              <button type="button" className="btn-icon" title="Edit user" onClick={() => { setEditing(u); setModalOpen(true); }}><Pencil className="h-4 w-4" /></button>
                              <button type="button" className="btn-icon" title="Reset password" onClick={() => setResetUser(u)}><KeyRound className="h-4 w-4" /></button>
                              <button type="button" className={`btn-icon ${u.isActive ? 'hover:bg-amber-50 hover:text-amber-700' : 'hover:bg-emerald-50 hover:text-emerald-700'}`} title={u.isActive ? 'Deactivate user' : 'Activate user'} onClick={() => handleToggle(u)}><Power className="h-4 w-4" /></button>
                              {u.id !== currentUser?.id && <button type="button" className="btn-icon hover:bg-red-50 hover:text-red-600" title="Delete user" onClick={() => handleDelete(u)}><Trash2 className="h-4 w-4" /></button>}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination meta={meta} onPageChange={setPage} />
          </>
        )}
      </div>

      <UserModal open={modalOpen} onClose={() => setModalOpen(false)} editing={editing} roles={roleList} onSaved={refetch} />
      <ResetPasswordModal open={Boolean(resetUser)} onClose={() => setResetUser(null)} user={resetUser} onDone={refetch} />
      <ConfirmDialogHost />
    </div>
  );
}
