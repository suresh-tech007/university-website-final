import { useCallback, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { Download, ExternalLink, FileText, FolderOpen, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import { documentsApi } from '../../services/endpoints.js';
import { useQuery, useDebounce } from '../../hooks/useQuery.js';
import {
  Button, Input, Select, Textarea, Toggle, Modal, Pagination, SearchInput, EmptyState, ErrorState, Spinner, ConfirmDialogHost,
} from '../../components/ui/index.jsx';
import { openConfirm } from '../../features/ui/uiSlice.js';
import { DOCUMENT_CATEGORIES } from '../../utils/constants.js';
import { formatDate, formatFileSize, getErrorMessage, getFieldErrors } from '../../utils/format.js';

const emptyForm = { title: '', category: 'Other Documents', description: '', isActive: true };

function DocumentModal({ open, onClose, editing, onSaved }) {
  const [form, setForm] = useState(emptyForm);
  const [file, setFile] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const isEdit = Boolean(editing);

  useEffect(() => {
    if (!open) return;
    setErrors({}); setFile(null);
    if (editing) setForm({ title: editing.title || '', category: editing.category || 'Other Documents', description: editing.description || '', isActive: editing.isActive !== false });
    else setForm(emptyForm);
  }, [open, editing]);

  const set = (f, v) => setForm((s) => ({ ...s, [f]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault(); setErrors({});
    if (!isEdit && !file) { setErrors({ file: 'Please attach a file to upload' }); toast.error('Please choose a file to upload'); return; }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('title', form.title); fd.append('category', form.category); fd.append('description', form.description);
      fd.append('isActive', String(form.isActive));
      if (file) fd.append('file', file);
      if (isEdit) await documentsApi.update(editing._id, fd);
      else await documentsApi.create(fd);
      toast.success(isEdit ? 'Document updated' : 'Document uploaded');
      onSaved(); onClose();
    } catch (error) {
      setErrors(getFieldErrors(error));
      toast.error(getErrorMessage(error, 'Could not save document'));
    } finally { setSaving(false); }
  };

  return (
    <Modal
      open={open} onClose={onClose} size="md"
      title={isEdit ? 'Edit Document' : 'Upload Document'}
      description="Documents appear on the public Downloads page and in the student portal, grouped by category."
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" form="document-form" loading={saving}>{isEdit ? 'Save Changes' : 'Upload Document'}</Button></>}
    >
      <form id="document-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input label="Document Title" required value={form.title} onChange={(e) => set('title', e.target.value)} error={errors.title} placeholder="e.g. Admission Form 2026-27" />
        <Select label="Category" value={form.category} onChange={(e) => set('category', e.target.value)} error={errors.category} options={DOCUMENT_CATEGORIES} />
        <Textarea label="Description (optional)" rows={2} value={form.description} onChange={(e) => set('description', e.target.value)} error={errors.description} placeholder="What is in this document and who needs it" />
        <div className="rounded-lg border border-line bg-cream-50 p-4">
          <label className="label" htmlFor="doc-file">{isEdit ? 'Replace File (optional)' : 'File'} {!isEdit && <span className="text-maroon-600">*</span>}</label>
          {isEdit && editing?.file?.url && (
            <p className="mb-2 flex items-center gap-2 rounded-md border border-line bg-white px-3 py-2 text-xs text-ink-light"><FileText className="h-3.5 w-3.5 shrink-0 text-gold-600" /><span className="truncate">{editing.file.originalName}</span><span className="ml-auto shrink-0 text-ink-muted">{formatFileSize(editing.file.size)}</span></p>
          )}
          <input id="doc-file" type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.jpg,.jpeg,.png" onChange={(e) => { setFile(e.target.files?.[0] || null); setErrors((er) => ({ ...er, file: undefined })); }} className="block w-full text-sm text-ink-light file:mr-3 file:rounded-md file:border-0 file:bg-maroon-700 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white" />
          {errors.file && <p className="error-text">{errors.file}</p>}
          <p className="label-hint">{file ? `Selected: ${file.name} (${formatFileSize(file.size)})` : 'PDF, Word, Excel, PowerPoint or image up to 10 MB.'}</p>
        </div>
        <Toggle checked={form.isActive} onChange={(v) => set('isActive', v)} label="Visible on website" description="Inactive documents are hidden from the public Downloads page and student portal" />
      </form>
    </Modal>
  );
}

export default function Documents() {
  const dispatch = useDispatch();
  const perms = useSelector((state) => state.auth.user?.permissions || []);
  const canWrite = perms.includes('documents:write');
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const debounced = useDebounce(search, 400);
  const [filters, setFilters] = useState({ category: '', status: '' });
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const params = { page, limit: 12, ...(debounced ? { search: debounced } : {}), ...(filters.category ? { category: filters.category } : {}), ...(filters.status ? { status: filters.status } : {}) };
  const fetcher = useCallback(() => documentsApi.list(params), [page, debounced, filters.category, filters.status]);
  const { data, meta, loading, error, refetch } = useQuery(fetcher, [page, debounced, filters.category, filters.status]);
  const documents = data?.documents || [];

  const setFilter = (k, v) => { setFilters((f) => ({ ...f, [k]: v })); setPage(1); };

  const handleDelete = (doc) => {
    dispatch(openConfirm({
      title: 'Delete this document?', message: `"${doc.title}" and its file will be permanently removed from the website and student portal.`, confirmLabel: 'Delete Document', tone: 'danger',
      onConfirm: async () => {
        try { await documentsApi.remove(doc._id); toast.success('Document deleted'); refetch(); }
        catch (err) { toast.error(getErrorMessage(err)); }
      },
    }));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Website Content</p>
          <h1 className="mt-1 font-display text-2xl font-bold text-ink sm:text-3xl">Documents & Downloads</h1>
          <p className="mt-1 text-sm text-ink-light">Upload admission forms, examination forms, syllabus, regulations, notifications and circulars.</p>
        </div>
        {canWrite && <Button icon={Upload} onClick={() => { setEditing(null); setModalOpen(true); }}>Upload Document</Button>}
      </div>

      <div className="card overflow-hidden">
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-2 lg:grid-cols-4">
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search documents by title or description…" className="lg:col-span-2" />
          <Select aria-label="Filter by category" value={filters.category} onChange={(e) => setFilter('category', e.target.value)} placeholder="All categories" options={DOCUMENT_CATEGORIES} />
          <Select aria-label="Filter by status" value={filters.status} onChange={(e) => setFilter('status', e.target.value)} placeholder="All statuses" options={[{ value: 'active', label: 'Visible' }, { value: 'inactive', label: 'Hidden' }]} />
        </div>

        {loading && !data && <div className="flex justify-center py-16"><Spinner className="h-8 w-8" label="Loading documents…" /></div>}
        {error && !data && <ErrorState message="Could not load documents." onRetry={refetch} />}
        {!loading && !error && documents.length === 0 && (
          <EmptyState icon={FolderOpen} title="No documents found" description={debounced || filters.category || filters.status ? 'Try changing the search or filters.' : 'Upload forms, syllabus and notifications so students can download them.'} action={canWrite ? <Button icon={Upload} onClick={() => { setEditing(null); setModalOpen(true); }}>Upload Document</Button> : null} />
        )}

        {documents.length > 0 && (
          <>
            <div className="table-wrap">
              <table className="table min-w-[900px]">
                <thead><tr><th>Document</th><th>Category</th><th>File</th><th>Downloads</th><th>Uploaded</th><th>Visibility</th><th className="text-right">Actions</th></tr></thead>
                <tbody>
                  {documents.map((d) => (
                    <tr key={d._id}>
                      <td>
                        <div className="flex items-start gap-3">
                          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-maroon-50 text-maroon-700"><FileText className="h-4 w-4" /></span>
                          <div className="min-w-0">
                            <p className="max-w-[320px] truncate font-semibold text-ink">{d.title}</p>
                            {d.description && <p className="max-w-[360px] truncate text-xs text-ink-muted">{d.description}</p>}
                          </div>
                        </div>
                      </td>
                      <td><span className="badge bg-cream-200 text-ink-light">{d.category}</span></td>
                      <td className="whitespace-nowrap text-xs text-ink-light"><span className="block max-w-[180px] truncate">{d.file?.originalName}</span><span className="text-ink-muted">{formatFileSize(d.file?.size)}</span></td>
                      <td className="text-ink-light">{d.downloads ?? 0}</td>
                      <td className="whitespace-nowrap text-ink-light">{formatDate(d.createdAt)}</td>
                      <td><span className={`badge ${d.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{d.isActive ? 'Visible' : 'Hidden'}</span></td>
                      <td>
                        <div className="flex items-center justify-end gap-1">
                          <a href={d.file?.url} target="_blank" rel="noreferrer" className="btn-icon" title="Open / download file"><Download className="h-4 w-4" /></a>
                          {canWrite && (
                            <>
                              <button type="button" className="btn-icon" title="Edit document" onClick={() => { setEditing(d); setModalOpen(true); }}><Pencil className="h-4 w-4" /></button>
                              <button type="button" className="btn-icon hover:bg-red-50 hover:text-red-600" title="Delete document" onClick={() => handleDelete(d)}><Trash2 className="h-4 w-4" /></button>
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

      <DocumentModal open={modalOpen} onClose={() => setModalOpen(false)} editing={editing} onSaved={refetch} />
      <ConfirmDialogHost />
    </div>
  );
}
