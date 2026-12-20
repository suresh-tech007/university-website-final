import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { ExternalLink, Eye, FileText, Newspaper, Paperclip, Pencil, Pin, Plus, Trash2, X } from 'lucide-react';
import { noticesApi } from '../../services/endpoints.js';
import { useQuery, useDebounce } from '../../hooks/useQuery.js';
import {
  Button, Input, Select, Textarea, Toggle, Modal, Pagination, SearchInput, EmptyState, ErrorState, Spinner, ConfirmDialogHost,
} from '../../components/ui/index.jsx';
import { openConfirm } from '../../features/ui/uiSlice.js';
import { NOTICE_CATEGORIES, CATEGORY_BADGE } from '../../utils/constants.js';
import { formatDate, toInputDate, getErrorMessage, getFieldErrors } from '../../utils/format.js';

const emptyForm = {
  title: '', category: 'General', summary: '', content: '', publishDate: toInputDate(new Date()), expiryDate: '',
  isPublished: true, isPinned: false,
};

function NoticeModal({ open, onClose, editing, onSaved }) {
  const [form, setForm] = useState(emptyForm);
  const [file, setFile] = useState(null);
  const [removeAttachment, setRemoveAttachment] = useState(false);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const isEdit = Boolean(editing);

  useEffect(() => {
    if (!open) return;
    setErrors({}); setFile(null); setRemoveAttachment(false);
    if (editing) {
      setForm({
        title: editing.title || '', category: editing.category || 'General', summary: editing.summary || '',
        content: editing.content || '', publishDate: toInputDate(editing.publishDate), expiryDate: toInputDate(editing.expiryDate),
        isPublished: editing.isPublished !== false, isPinned: Boolean(editing.isPinned),
      });
    } else setForm(emptyForm);
  }, [open, editing]);

  const set = (f, v) => setForm((s) => ({ ...s, [f]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault(); setErrors({}); setSaving(true);
    try {
      const fd = new FormData();
      fd.append('title', form.title);
      fd.append('category', form.category);
      fd.append('summary', form.summary);
      fd.append('content', form.content);
      if (form.publishDate) fd.append('publishDate', form.publishDate);
      if (form.expiryDate) fd.append('expiryDate', form.expiryDate);
      fd.append('isPublished', String(form.isPublished));
      fd.append('isPinned', String(form.isPinned));
      if (file) fd.append('file', file);
      if (isEdit && removeAttachment) fd.append('removeAttachment', 'true');
      if (isEdit) await noticesApi.update(editing._id, fd);
      else await noticesApi.create(fd);
      toast.success(isEdit ? 'Notice updated' : 'Notice published');
      onSaved(); onClose();
    } catch (error) {
      setErrors(getFieldErrors(error));
      toast.error(getErrorMessage(error, 'Could not save notice'));
    } finally { setSaving(false); }
  };

  const existingAttachment = editing?.attachment?.url && !removeAttachment;

  return (
    <Modal
      open={open} onClose={onClose} size="lg"
      title={isEdit ? 'Edit Notice' : 'Publish New Notice'}
      description="Notices appear on the public website and in the student portal. Drafts stay hidden until published."
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" form="notice-form" loading={saving}>{isEdit ? 'Save Changes' : form.isPublished ? 'Publish Notice' : 'Save Draft'}</Button></>}
    >
      <form id="notice-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input label="Notice Title" required value={form.title} onChange={(e) => set('title', e.target.value)} error={errors.title} placeholder="e.g. Publication of Semester Examination Results — December 2026" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Category" value={form.category} onChange={(e) => set('category', e.target.value)} error={errors.category} options={NOTICE_CATEGORIES} />
          <Input label="Publish Date" type="date" value={form.publishDate} onChange={(e) => set('publishDate', e.target.value)} error={errors.publishDate} hint="Notice becomes visible on this date" />
          <Input label="Expiry Date (optional)" type="date" value={form.expiryDate} onChange={(e) => set('expiryDate', e.target.value)} error={errors.expiryDate} hint="Leave empty for no expiry" />
        </div>
        <Textarea label="Short Summary (optional)" rows={2} value={form.summary} onChange={(e) => set('summary', e.target.value)} error={errors.summary} placeholder="One or two lines shown in notice lists and on the homepage" />
        <Textarea label="Notice Content" required rows={8} value={form.content} onChange={(e) => set('content', e.target.value)} error={errors.content} placeholder={'Write the full notice here.\n\nStart a line with "- " for bullet points, or "## " for a sub-heading.'} />

        <div className="rounded-lg border border-line bg-cream-50 p-4">
          <label className="label" htmlFor="notice-file">Attachment PDF / Document (optional)</label>
          {existingAttachment && (
            <div className="mb-2 flex items-center justify-between gap-2 rounded-md border border-line bg-white px-3 py-2 text-xs">
              <span className="flex min-w-0 items-center gap-2 text-ink-light"><Paperclip className="h-3.5 w-3.5 shrink-0 text-gold-600" /><span className="truncate">{editing.attachment.originalName || 'Current attachment'}</span></span>
              <button type="button" onClick={() => setRemoveAttachment(true)} className="shrink-0 font-semibold text-red-700 hover:underline">Remove</button>
            </div>
          )}
          {removeAttachment && <p className="mb-2 text-xs text-amber-700">The existing attachment will be removed when you save.</p>}
          <input id="notice-file" type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" onChange={(e) => setFile(e.target.files?.[0] || null)} className="block w-full text-sm text-ink-light file:mr-3 file:rounded-md file:border-0 file:bg-maroon-700 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white" />
          <p className="label-hint">{file ? `Selected: ${file.name}` : 'PDF, DOC/DOCX or image up to 10 MB. Choosing a new file replaces the current attachment.'}</p>
        </div>

        <div className="flex flex-wrap gap-x-8 gap-y-3">
          <Toggle checked={form.isPublished} onChange={(v) => set('isPublished', v)} label="Published" description="Visible to the public and students from the publish date" />
          <Toggle checked={form.isPinned} onChange={(v) => set('isPinned', v)} label="Pinned" description="Shown first in notice lists" />
        </div>
      </form>
    </Modal>
  );
}

export default function Notices() {
  const dispatch = useDispatch();
  const perms = useSelector((state) => state.auth.user?.permissions || []);
  const canWrite = perms.includes('notices:write');
  const [searchParams, setSearchParams] = useSearchParams();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search, 400);
  const [filters, setFilters] = useState({ category: '', status: '' });
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  useEffect(() => {
    if (searchParams.get('new') === '1' && canWrite) {
      setEditing(null); setModalOpen(true);
      const next = new URLSearchParams(searchParams); next.delete('new'); setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams, canWrite]);

  const params = { page, limit: 12, ...(debounced ? { search: debounced } : {}), ...(filters.category ? { category: filters.category } : {}), ...(filters.status ? { status: filters.status } : {}) };
  const fetcher = useCallback(() => noticesApi.list(params), [page, debounced, filters.category, filters.status]);
  const { data, meta, loading, error, refetch } = useQuery(fetcher, [page, debounced, filters.category, filters.status]);
  const notices = data?.notices || [];

  const setFilter = (k, v) => { setFilters((f) => ({ ...f, [k]: v })); setPage(1); };

  const handleDelete = (notice) => {
    dispatch(openConfirm({
      title: 'Delete this notice?', message: `"${notice.title}" and its attachment will be permanently removed from the website.`, confirmLabel: 'Delete Notice', tone: 'danger',
      onConfirm: async () => {
        try { await noticesApi.remove(notice._id); toast.success('Notice deleted'); refetch(); }
        catch (err) { toast.error(getErrorMessage(err)); }
      },
    }));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Website Content</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-ink sm:text-3xl">Notices & Announcements</h1>
          <p className="mt-1 text-sm text-ink-light">Create, publish, pin and schedule notices with optional PDF attachments.</p>
        </div>
        {canWrite && <Button icon={Plus} onClick={() => { setEditing(null); setModalOpen(true); }}>New Notice</Button>}
      </div>

      <div className="card overflow-hidden">
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-2 lg:grid-cols-4">
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search notices by title or content…" className="lg:col-span-2" />
          <Select aria-label="Filter by category" value={filters.category} onChange={(e) => setFilter('category', e.target.value)} placeholder="All categories" options={NOTICE_CATEGORIES} />
          <Select aria-label="Filter by status" value={filters.status} onChange={(e) => setFilter('status', e.target.value)} placeholder="All statuses" options={[{ value: 'published', label: 'Published' }, { value: 'draft', label: 'Drafts' }]} />
        </div>

        {loading && !data && <div className="flex justify-center py-16"><Spinner className="h-8 w-8" label="Loading notices…" /></div>}
        {error && !data && <ErrorState message="Could not load notices." onRetry={refetch} />}
        {!loading && !error && notices.length === 0 && (
          <EmptyState icon={Newspaper} title="No notices found" description={debounced || filters.category || filters.status ? 'Try changing the search or filters.' : 'Publish your first notice to share announcements with students and visitors.'} action={canWrite ? <Button icon={Plus} onClick={() => { setEditing(null); setModalOpen(true); }}>New Notice</Button> : null} />
        )}

        {notices.length > 0 && (
          <>
            <div className="table-wrap">
              <table className="table min-w-[960px]">
                <thead><tr><th>Notice</th><th>Category</th><th>Publish Date</th><th>Expiry</th><th>Status</th><th>Views</th><th className="text-right">Actions</th></tr></thead>
                <tbody>
                  {notices.map((n) => {
                    const expired = n.expiryDate && new Date(n.expiryDate) < new Date();
                    return (
                      <tr key={n._id}>
                        <td>
                          <div className="flex items-start gap-2">
                            {n.isPinned && <Pin className="mt-0.5 h-3.5 w-3.5 shrink-0 fill-gold-400 text-gold-600" title="Pinned" />}
                            <div className="min-w-0">
                              <p className="max-w-[380px] truncate font-semibold text-ink">{n.title}</p>
                              {n.attachment?.url && <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-ink-muted"><Paperclip className="h-3 w-3" />{n.attachment.originalName || 'Attachment'}</p>}
                            </div>
                          </div>
                        </td>
                        <td><span className={`badge ${CATEGORY_BADGE[n.category] || 'bg-slate-100 text-slate-700'}`}>{n.category}</span></td>
                        <td className="whitespace-nowrap text-ink-light">{formatDate(n.publishDate)}</td>
                        <td className="whitespace-nowrap text-ink-light">{n.expiryDate ? <span className={expired ? 'text-red-600' : ''}>{formatDate(n.expiryDate)}</span> : <span className="text-ink-muted">Never</span>}</td>
                        <td>
                          {!n.isPublished ? <span className="badge bg-slate-100 text-slate-600">Draft</span>
                            : expired ? <span className="badge bg-amber-50 text-amber-800">Expired</span>
                            : new Date(n.publishDate) > new Date() ? <span className="badge bg-sky-50 text-sky-700">Scheduled</span>
                            : <span className="badge bg-emerald-50 text-emerald-700">Published</span>}
                        </td>
                        <td className="text-ink-light">{n.views ?? 0}</td>
                        <td>
                          <div className="flex items-center justify-end gap-1">
                            {n.isPublished && <Link to={`/notices/${n.slug}`} target="_blank" className="btn-icon" title="View on website"><ExternalLink className="h-4 w-4" /></Link>}
                            {canWrite && (
                              <>
                                <button type="button" className="btn-icon" title="Edit notice" onClick={() => { setEditing(n); setModalOpen(true); }}><Pencil className="h-4 w-4" /></button>
                                <button type="button" className="btn-icon hover:bg-red-50 hover:text-red-600" title="Delete notice" onClick={() => handleDelete(n)}><Trash2 className="h-4 w-4" /></button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination meta={meta} onPageChange={setPage} />
          </>
        )}
      </div>

      <NoticeModal open={modalOpen} onClose={() => setModalOpen(false)} editing={editing} onSaved={refetch} />
      <ConfirmDialogHost />
    </div>
  );
}
