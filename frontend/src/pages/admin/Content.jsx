import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import {
  CalendarDays, ExternalLink, FileText, Image as ImageIcon, Link2, MessageSquareText, Pencil, Plus, Save, Trash2, Upload, UserRound, Eye, X,
} from 'lucide-react';
import { contentApi } from '../../services/endpoints.js';
import { useQuery } from '../../hooks/useQuery.js';
import {
  Button, Input, Select, Textarea, Toggle, Modal, EmptyState, ErrorState, Spinner, ConfirmDialogHost, Field,
} from '../../components/ui/index.jsx';
import { openConfirm } from '../../features/ui/uiSlice.js';
import { PERSON_TYPES, GALLERY_CATEGORIES } from '../../utils/constants.js';
import { formatDate, toInputDate, getErrorMessage, getFieldErrors } from '../../utils/format.js';

function PageHead({ eyebrow, title, description, action }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="mt-1 font-display text-2xl font-bold text-ink sm:text-3xl">{title}</h1>
        <p className="mt-1 max-w-3xl text-sm text-ink-light">{description}</p>
      </div>
      {action}
    </div>
  );
}

function useCanWrite() {
  return useSelector((state) => (state.auth.user?.permissions || []).includes('content:write'));
}

/* ================================ PAGES ================================== */

const PAGE_LABELS = {
  about: 'About University', history: 'University History', 'vision-mission': 'Vision & Mission',
  admission: 'Admission Information', examination: 'Examination Information', contact: 'Contact Us',
  'academic-calendar-intro': 'Academic Calendar Intro',
};

const blankSection = () => ({ heading: '', body: '', items: [] });

export function PagesAdmin() {
  const canWrite = useCanWrite();
  const pagesFetcher = useCallback(() => contentApi.pages(), []);
  const { data: pages, loading, error, refetch } = useQuery(pagesFetcher, []);
  const [selectedKey, setSelectedKey] = useState('about');
  const [form, setForm] = useState({ title: '', subtitle: '', body: '', heroImage: '', sections: [] });
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [dirty, setDirty] = useState(false);

  const keys = useMemo(() => {
    const existing = (pages || []).map((p) => p.key);
    return [...new Set([...Object.keys(PAGE_LABELS), ...existing])];
  }, [pages]);

  useEffect(() => {
    if (!pages) return;
    const page = pages.find((p) => p.key === selectedKey);
    setForm({
      title: page?.title || PAGE_LABELS[selectedKey] || '',
      subtitle: page?.subtitle || '',
      body: page?.body || '',
      heroImage: page?.heroImage || '',
      sections: (page?.sections || []).map((s) => ({ heading: s.heading || '', body: s.body || '', items: s.items || [] })),
    });
    setErrors({}); setDirty(false);
  }, [pages, selectedKey]);

  const set = (f, v) => { setForm((s) => ({ ...s, [f]: v })); setDirty(true); };
  const setSection = (i, f, v) => { setForm((s) => ({ ...s, sections: s.sections.map((sec, idx) => (idx === i ? { ...sec, [f]: v } : sec)) })); setDirty(true); };

  const handleSave = async (e) => {
    e.preventDefault(); setErrors({}); setSaving(true);
    try {
      await contentApi.savePage(selectedKey, {
        title: form.title, subtitle: form.subtitle, body: form.body, heroImage: form.heroImage,
        sections: form.sections
          .filter((s) => s.heading.trim() || s.body.trim() || s.items.length)
          .map((s) => ({ heading: s.heading.trim(), body: s.body.trim(), items: s.items.map((it) => String(it).trim()).filter(Boolean) })),
      });
      toast.success('Page content saved');
      setDirty(false);
      refetch();
    } catch (err) {
      setErrors(getFieldErrors(err));
      toast.error(getErrorMessage(err, 'Could not save page content'));
    } finally { setSaving(false); }
  };

  if (loading && !pages) return <div className="flex justify-center py-16"><Spinner className="h-8 w-8" label="Loading pages…" /></div>;
  if (error && !pages) return <div className="card"><ErrorState message="Could not load website pages." onRetry={refetch} /></div>;

  return (
    <div className="space-y-5">
      <PageHead eyebrow="Website Content" title="Website Pages" description="Edit the text content of public pages — About, History, Vision & Mission, Admission Information, Examination Information and Contact. Changes go live immediately after saving." />

      <div className="grid gap-5 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="card h-fit overflow-hidden">
          <p className="border-b border-line px-4 py-3 text-[10px] font-bold uppercase tracking-[0.18em] text-ink-muted">Public Pages</p>
          <ul className="p-2">
            {keys.map((key) => {
              const saved = (pages || []).find((p) => p.key === key);
              return (
                <li key={key}>
                  <button type="button" onClick={() => setSelectedKey(key)} className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition ${selectedKey === key ? 'bg-maroon-700 text-white' : 'text-ink-light hover:bg-cream-100'}`}>
                    <span className="truncate">{PAGE_LABELS[key] || saved?.title || key}</span>
                    {saved && <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${selectedKey === key ? 'bg-gold-300' : 'bg-emerald-500'}`} title="Content saved" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        <form onSubmit={handleSave} className="card overflow-hidden">
          <div className="card-header">
            <div>
              <h2 className="card-title">{PAGE_LABELS[selectedKey] || selectedKey}</h2>
              <p className="text-xs text-ink-light">Page key: <span className="font-mono">{selectedKey}</span></p>
            </div>
            {dirty && <span className="badge bg-amber-50 text-amber-800">Unsaved changes</span>}
          </div>
          <div className="space-y-5 p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Page Title" required disabled={!canWrite} value={form.title} onChange={(e) => set('title', e.target.value)} error={errors.title} />
              <Input label="Subtitle / Tagline" disabled={!canWrite} value={form.subtitle} onChange={(e) => set('subtitle', e.target.value)} error={errors.subtitle} placeholder="Short line shown under the page heading" />
            </div>
            <Textarea label="Main Body" rows={6} disabled={!canWrite} value={form.body} onChange={(e) => set('body', e.target.value)} error={errors.body} placeholder={'Write paragraphs here. Leave a blank line between paragraphs.\nStart a line with "- " for bullet points.'} hint="Plain text with simple formatting: blank lines create paragraphs, lines starting with “- ” become bullet points." />
            <Input label="Hero Image URL (optional)" disabled={!canWrite} value={form.heroImage} onChange={(e) => set('heroImage', e.target.value)} placeholder="https://… or /uploads/…" />

            <div>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="label !mb-0">Structured Sections</p>
                  <p className="label-hint">Optional subsections with a heading, paragraph and bullet list (e.g. “Objectives”, “Eligibility”).</p>
                </div>
                {canWrite && <Button variant="outline" size="sm" icon={Plus} onClick={() => { setForm((s) => ({ ...s, sections: [...s.sections, blankSection()] })); setDirty(true); }}>Add Section</Button>}
              </div>
              {form.sections.length === 0 && <p className="mt-3 rounded-lg border border-dashed border-line bg-cream-50 px-4 py-5 text-center text-xs text-ink-muted">No sections added. The main body above will be shown on its own.</p>}
              <div className="mt-3 space-y-3">
                {form.sections.map((sec, i) => (
                  <div key={i} className="rounded-xl border border-line bg-cream-50/60 p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="badge bg-maroon-50 text-maroon-800">Section {i + 1}</span>
                      {canWrite && <button type="button" className="btn-icon hover:bg-red-50 hover:text-red-600" onClick={() => { setForm((s) => ({ ...s, sections: s.sections.filter((_, idx) => idx !== i) })); setDirty(true); }} aria-label="Remove section"><Trash2 className="h-4 w-4" /></button>}
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Input label="Heading" disabled={!canWrite} value={sec.heading} onChange={(e) => setSection(i, 'heading', e.target.value)} placeholder="e.g. Vision" />
                      <Textarea label="Bullet Points (one per line)" rows={3} disabled={!canWrite} value={sec.items.join('\n')} onChange={(e) => setSection(i, 'items', e.target.value.split('\n'))} placeholder={'First point\nSecond point'} />
                      <Textarea label="Paragraph" rows={3} disabled={!canWrite} value={sec.body} onChange={(e) => setSection(i, 'body', e.target.value)} wrapperClassName="sm:col-span-2" placeholder="Optional explanatory text for this section" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
          {canWrite && (
            <div className="flex items-center justify-end gap-2 border-t border-line bg-cream-50 px-5 py-3.5">
              <Button type="submit" icon={Save} loading={saving}>Save Page Content</Button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}

/* ================================ PEOPLE ================================= */

const blankPerson = { type: 'administration', name: '', designation: '', qualification: '', bio: '', message: '', email: '', phone: '', order: 0, isActive: true };

function PersonModal({ open, onClose, editing, defaultType, onSaved }) {
  const [form, setForm] = useState(blankPerson);
  const [file, setFile] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const isEdit = Boolean(editing);

  useEffect(() => {
    if (!open) return;
    setErrors({}); setFile(null);
    if (editing) {
      setForm({
        type: editing.type || 'administration', name: editing.name || '', designation: editing.designation || '',
        qualification: editing.qualification || '', bio: editing.bio || '', message: editing.message || '',
        email: editing.email || '', phone: editing.phone || '', order: editing.order || 0, isActive: editing.isActive !== false,
      });
    } else setForm({ ...blankPerson, type: defaultType || 'administration' });
  }, [open, editing, defaultType]);

  const set = (f, v) => setForm((s) => ({ ...s, [f]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault(); setErrors({}); setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, typeof v === 'boolean' ? String(v) : String(v ?? '')));
      if (file) fd.append('image', file);
      if (isEdit) await contentApi.updatePerson(editing._id, fd);
      else await contentApi.createPerson(fd);
      toast.success(isEdit ? 'Person updated' : 'Person added');
      onSaved(); onClose();
    } catch (error) {
      setErrors(getFieldErrors(error));
      toast.error(getErrorMessage(error, 'Could not save person'));
    } finally { setSaving(false); }
  };

  return (
    <Modal
      open={open} onClose={onClose} size="lg"
      title={isEdit ? 'Edit Person' : 'Add Person'}
      description="People appear on the Administration, Chancellor / Vice Chancellor and Academic Council pages."
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" form="person-form" loading={saving}>{isEdit ? 'Save Changes' : 'Add Person'}</Button></>}
    >
      <form id="person-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Section / Type" required value={form.type} onChange={(e) => set('type', e.target.value)} error={errors.type} options={PERSON_TYPES} />
          <Input label="Display Order" type="number" value={form.order} onChange={(e) => set('order', e.target.value)} hint="Lower numbers appear first" />
          <Input label="Full Name" required value={form.name} onChange={(e) => set('name', e.target.value)} error={errors.name} placeholder="e.g. Prof. (Dr.) Subir Kumar Bhowmik" />
          <Input label="Designation" required value={form.designation} onChange={(e) => set('designation', e.target.value)} error={errors.designation} placeholder="e.g. Vice Chancellor" />
          <Input label="Qualification (optional)" value={form.qualification} onChange={(e) => set('qualification', e.target.value)} placeholder="e.g. Ph.D., M.Tech" />
          <Input label="Email (optional)" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} error={errors.email} />
          <Input label="Phone (optional)" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
          <div>
            <label className="label" htmlFor="person-photo">Photograph (optional)</label>
            <input id="person-photo" type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] || null)} className="block w-full text-sm text-ink-light file:mr-3 file:rounded-md file:border-0 file:bg-maroon-700 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white" />
            <p className="label-hint">{file ? `Selected: ${file.name}` : editing?.photo ? 'A photo is attached. Choose a file to replace it.' : 'JPG or PNG, up to 5 MB.'}</p>
          </div>
          <Textarea label="Short Profile / Bio (optional)" rows={3} value={form.bio} onChange={(e) => set('bio', e.target.value)} wrapperClassName="sm:col-span-2" />
          <Textarea label="Message (optional — for Chancellor / Vice Chancellor)" rows={4} value={form.message} onChange={(e) => set('message', e.target.value)} wrapperClassName="sm:col-span-2" placeholder="Message displayed on the Chancellor / Vice Chancellor page" />
        </div>
        <Toggle checked={form.isActive} onChange={(v) => set('isActive', v)} label="Show on website" description="Inactive people are hidden from the public pages" />
      </form>
    </Modal>
  );
}

export function PeopleAdmin() {
  const dispatch = useDispatch();
  const canWrite = useCanWrite();
  const [type, setType] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const fetcher = useCallback(() => contentApi.people(type ? { type } : {}), [type]);
  const { data: people, loading, error, refetch } = useQuery(fetcher, [type]);
  const list = people || [];

  const handleDelete = (person) => {
    dispatch(openConfirm({
      title: `Delete ${person.name}?`, message: 'This person will be removed from the public website. This cannot be undone.', confirmLabel: 'Delete Person', tone: 'danger',
      onConfirm: async () => {
        try { await contentApi.deletePerson(person._id); toast.success('Person deleted'); refetch(); }
        catch (err) { toast.error(getErrorMessage(err)); }
      },
    }));
  };

  return (
    <div className="space-y-5">
      <PageHead
        eyebrow="Website Content" title="People & Leadership"
        description="Manage members of the Administration, Chancellor, Vice Chancellor and Academic Council shown on the public website."
        action={canWrite ? <Button icon={Plus} onClick={() => { setEditing(null); setModalOpen(true); }}>Add Person</Button> : null}
      />

      <div className="card overflow-hidden">
        <div className="flex flex-wrap gap-2 border-b border-line p-4">
          <button type="button" onClick={() => setType('')} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${type === '' ? 'bg-maroon-700 text-white' : 'bg-cream-100 text-ink-light hover:bg-cream-200'}`}>All</button>
          {PERSON_TYPES.map((t) => (
            <button key={t.value} type="button" onClick={() => setType(t.value)} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${type === t.value ? 'bg-maroon-700 text-white' : 'bg-cream-100 text-ink-light hover:bg-cream-200'}`}>{t.label}</button>
          ))}
        </div>

        {loading && !people && <div className="flex justify-center py-16"><Spinner className="h-8 w-8" label="Loading people…" /></div>}
        {error && !people && <ErrorState message="Could not load people." onRetry={refetch} />}
        {!loading && !error && list.length === 0 && (
          <EmptyState icon={UserRound} title="No people added" description="Add members of the administration, leadership and academic council so they appear on the public website." action={canWrite ? <Button icon={Plus} onClick={() => { setEditing(null); setModalOpen(true); }}>Add Person</Button> : null} />
        )}

        {list.length > 0 && (
          <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {list.map((p) => (
              <article key={p._id} className="flex gap-4 rounded-xl border border-line bg-white p-4">
                {p.photo ? <img src={p.photo} alt={p.name} className="h-20 w-16 shrink-0 rounded-lg object-cover" /> : <span className="flex h-20 w-16 shrink-0 items-center justify-center rounded-lg bg-maroon-50 text-maroon-700"><UserRound className="h-7 w-7" /></span>}
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink">{p.name}</p>
                      <p className="truncate text-xs text-ink-light">{p.designation}</p>
                    </div>
                    <span className={`badge shrink-0 ${p.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{p.isActive ? 'Visible' : 'Hidden'}</span>
                  </div>
                  <p className="mt-1.5 text-[11px] text-ink-muted">{PERSON_TYPES.find((t) => t.value === p.type)?.label || p.type} · Order {p.order ?? 0}</p>
                  {p.qualification && <p className="mt-1 truncate text-xs text-ink-light">{p.qualification}</p>}
                  {canWrite && (
                    <div className="mt-2.5 flex gap-1">
                      <button type="button" className="btn-icon" title="Edit person" onClick={() => { setEditing(p); setModalOpen(true); }}><Pencil className="h-4 w-4" /></button>
                      <button type="button" className="btn-icon hover:bg-red-50 hover:text-red-600" title="Delete person" onClick={() => handleDelete(p)}><Trash2 className="h-4 w-4" /></button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      <PersonModal open={modalOpen} onClose={() => setModalOpen(false)} editing={editing} defaultType={type || 'administration'} onSaved={refetch} />
      <ConfirmDialogHost />
    </div>
  );
}

/* ================================ GALLERY ================================ */

const blankGallery = { title: '', category: 'Campus', caption: '', order: 0, isActive: true };

function GalleryModal({ open, onClose, editing, onSaved }) {
  const [form, setForm] = useState(blankGallery);
  const [file, setFile] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const isEdit = Boolean(editing);

  useEffect(() => {
    if (!open) return;
    setErrors({}); setFile(null);
    if (editing) setForm({ title: editing.title || '', category: editing.category || 'Campus', caption: editing.caption || '', order: editing.order || 0, isActive: editing.isActive !== false });
    else setForm(blankGallery);
  }, [open, editing]);

  const set = (f, v) => setForm((s) => ({ ...s, [f]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault(); setErrors({});
    if (!isEdit && !file) { setErrors({ file: 'Please select an image to upload' }); toast.error('Please select an image'); return; }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('title', form.title); fd.append('category', form.category); fd.append('caption', form.caption);
      fd.append('order', String(Number(form.order) || 0)); fd.append('isActive', String(form.isActive));
      if (file) fd.append('image', file);
      if (isEdit) await contentApi.updateGallery(editing._id, fd);
      else await contentApi.createGallery(fd);
      toast.success(isEdit ? 'Gallery image updated' : 'Gallery image added');
      onSaved(); onClose();
    } catch (error) {
      setErrors(getFieldErrors(error));
      toast.error(getErrorMessage(error, 'Could not save gallery image'));
    } finally { setSaving(false); }
  };

  return (
    <Modal
      open={open} onClose={onClose} size="md" title={isEdit ? 'Edit Gallery Image' : 'Add Gallery Image'}
      description="Images appear on the public Gallery page with a lightbox viewer."
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" form="gallery-form" loading={saving}>{isEdit ? 'Save Changes' : 'Add Image'}</Button></>}
    >
      <form id="gallery-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input label="Title" required value={form.title} onChange={(e) => set('title', e.target.value)} error={errors.title} placeholder="e.g. Inaugural ceremony of the new campus block" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Category" value={form.category} onChange={(e) => set('category', e.target.value)} error={errors.category} options={GALLERY_CATEGORIES} />
          <Input label="Display Order" type="number" value={form.order} onChange={(e) => set('order', e.target.value)} hint="Lower numbers appear first" />
        </div>
        <Textarea label="Caption (optional)" rows={2} value={form.caption} onChange={(e) => set('caption', e.target.value)} error={errors.caption} placeholder="Short description shown with the image" />
        <div className="rounded-lg border border-line bg-cream-50 p-4">
          <label className="label" htmlFor="gallery-file">{isEdit ? 'Replace Image (optional)' : 'Image'} {!isEdit && <span className="text-maroon-600">*</span>}</label>
          {isEdit && editing?.imageUrl && <img src={editing.imageUrl} alt="" className="mb-2 h-28 w-full rounded-lg object-cover" />}
          <input id="gallery-file" type="file" accept="image/*" onChange={(e) => { setFile(e.target.files?.[0] || null); setErrors((er) => ({ ...er, file: undefined })); }} className="block w-full text-sm text-ink-light file:mr-3 file:rounded-md file:border-0 file:bg-maroon-700 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-white" />
          {errors.file && <p className="error-text">{errors.file}</p>}
          <p className="label-hint">{file ? `Selected: ${file.name}` : 'JPG, PNG or WebP up to 5 MB.'}</p>
        </div>
        <Toggle checked={form.isActive} onChange={(v) => set('isActive', v)} label="Show on website" description="Inactive images are hidden from the public Gallery" />
      </form>
    </Modal>
  );
}

export function GalleryAdmin() {
  const dispatch = useDispatch();
  const canWrite = useCanWrite();
  const [category, setCategory] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [preview, setPreview] = useState(null);

  const fetcher = useCallback(() => contentApi.gallery(category ? { category } : {}), [category]);
  const { data: items, loading, error, refetch } = useQuery(fetcher, [category]);
  const list = items || [];

  const handleDelete = (item) => {
    dispatch(openConfirm({
      title: 'Delete this gallery image?', message: `"${item.title}" will be removed from the website and its file deleted.`, confirmLabel: 'Delete Image', tone: 'danger',
      onConfirm: async () => {
        try { await contentApi.deleteGallery(item._id); toast.success('Gallery image deleted'); refetch(); }
        catch (err) { toast.error(getErrorMessage(err)); }
      },
    }));
  };

  return (
    <div className="space-y-5">
      <PageHead
        eyebrow="Website Content" title="Gallery"
        description="Upload and organise photographs of campus life, events, academics and examinations."
        action={canWrite ? <Button icon={Upload} onClick={() => { setEditing(null); setModalOpen(true); }}>Add Image</Button> : null}
      />

      <div className="card overflow-hidden">
        <div className="flex flex-wrap gap-2 border-b border-line p-4">
          <button type="button" onClick={() => setCategory('')} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${category === '' ? 'bg-maroon-700 text-white' : 'bg-cream-100 text-ink-light hover:bg-cream-200'}`}>All</button>
          {GALLERY_CATEGORIES.map((c) => (
            <button key={c} type="button" onClick={() => setCategory(c)} className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${category === c ? 'bg-maroon-700 text-white' : 'bg-cream-100 text-ink-light hover:bg-cream-200'}`}>{c}</button>
          ))}
        </div>
        {loading && !items && <div className="flex justify-center py-16"><Spinner className="h-8 w-8" label="Loading gallery…" /></div>}
        {error && !items && <ErrorState message="Could not load gallery images." onRetry={refetch} />}
        {!loading && !error && list.length === 0 && (
          <EmptyState icon={ImageIcon} title="No gallery images" description={category ? `No images in the ${category} category yet.` : 'Upload photographs to showcase the University campus, events and student life.'} action={canWrite ? <Button icon={Upload} onClick={() => { setEditing(null); setModalOpen(true); }}>Add Image</Button> : null} />
        )}
        {list.length > 0 && (
          <div className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {list.map((item) => (
              <figure key={item._id} className="group overflow-hidden rounded-xl border border-line bg-white">
                <div className="relative aspect-[4/3] overflow-hidden bg-cream-100">
                  <img src={item.imageUrl} alt={item.title} className="h-full w-full object-cover transition duration-300 group-hover:scale-105" loading="lazy" />
                  <span className="absolute left-2 top-2"><span className={`badge ${item.isActive ? 'bg-emerald-600/90 text-white' : 'bg-ink/70 text-white'}`}>{item.isActive ? 'Visible' : 'Hidden'}</span></span>
                  <button type="button" onClick={() => setPreview(item)} className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-ink/60 text-white opacity-0 transition group-hover:opacity-100" title="Preview" aria-label="Preview image"><Eye className="h-4 w-4" /></button>
                </div>
                <figcaption className="p-3">
                  <p className="truncate text-sm font-semibold text-ink">{item.title}</p>
                  <p className="mt-0.5 text-[11px] text-ink-muted">{item.category} · Order {item.order ?? 0}</p>
                  {canWrite && (
                    <div className="mt-2 flex gap-1">
                      <button type="button" className="btn-icon" title="Edit image" onClick={() => { setEditing(item); setModalOpen(true); }}><Pencil className="h-4 w-4" /></button>
                      <button type="button" className="btn-icon hover:bg-red-50 hover:text-red-600" title="Delete image" onClick={() => handleDelete(item)}><Trash2 className="h-4 w-4" /></button>
                    </div>
                  )}
                </figcaption>
              </figure>
            ))}
          </div>
        )}
      </div>

      <GalleryModal open={modalOpen} onClose={() => setModalOpen(false)} editing={editing} onSaved={refetch} />
      <Modal open={Boolean(preview)} onClose={() => setPreview(null)} title={preview?.title || 'Preview'} description={preview ? `${preview.category}${preview.caption ? ` — ${preview.caption}` : ''}` : ''} size="xl">
        {preview && <img src={preview.imageUrl} alt={preview.title} className="mx-auto max-h-[70vh] rounded-lg object-contain" />}
      </Modal>
      <ConfirmDialogHost />
    </div>
  );
}

/* ================================ CALENDAR =============================== */

const blankEvent = { title: '', description: '', startDate: '', endDate: '', category: 'Academic', isActive: true };

function EventModal({ open, onClose, editing, onSaved }) {
  const [form, setForm] = useState(blankEvent);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const isEdit = Boolean(editing);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (editing) setForm({ title: editing.title || '', description: editing.description || '', startDate: toInputDate(editing.startDate), endDate: toInputDate(editing.endDate), category: editing.category || 'Academic', isActive: editing.isActive !== false });
    else setForm(blankEvent);
  }, [open, editing]);

  const set = (f, v) => setForm((s) => ({ ...s, [f]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault(); setErrors({}); setSaving(true);
    try {
      const payload = { title: form.title, description: form.description, startDate: form.startDate, category: form.category || 'Academic', isActive: form.isActive };
      if (form.endDate) payload.endDate = form.endDate;
      if (isEdit) await contentApi.updateEvent(editing._id, payload);
      else await contentApi.createEvent(payload);
      toast.success(isEdit ? 'Calendar event updated' : 'Calendar event added');
      onSaved(); onClose();
    } catch (error) {
      setErrors(getFieldErrors(error));
      toast.error(getErrorMessage(error, 'Could not save calendar event'));
    } finally { setSaving(false); }
  };

  return (
    <Modal
      open={open} onClose={onClose} size="md" title={isEdit ? 'Edit Calendar Event' : 'Add Academic Calendar Event'}
      description="Events appear on the public Academic Calendar page in date order."
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" form="event-form" loading={saving}>{isEdit ? 'Save Changes' : 'Add Event'}</Button></>}
    >
      <form id="event-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input label="Event Title" required value={form.title} onChange={(e) => set('title', e.target.value)} error={errors.title} placeholder="e.g. Odd Semester Classes Commence" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Start Date" type="date" required value={form.startDate} onChange={(e) => set('startDate', e.target.value)} error={errors.startDate} />
          <Input label="End Date (optional)" type="date" value={form.endDate} onChange={(e) => set('endDate', e.target.value)} error={errors.endDate} hint="For multi-day events" />
          <Input label="Category" value={form.category} onChange={(e) => set('category', e.target.value)} placeholder="Academic / Examination / Admission / Holiday" list="event-categories" />
          <datalist id="event-categories"><option value="Academic" /><option value="Examination" /><option value="Admission" /><option value="Holiday" /><option value="Result" /><option value="Event" /></datalist>
        </div>
        <Textarea label="Description (optional)" rows={3} value={form.description} onChange={(e) => set('description', e.target.value)} error={errors.description} />
        <Toggle checked={form.isActive} onChange={(v) => set('isActive', v)} label="Show on website" description="Inactive events are hidden from the public Academic Calendar" />
      </form>
    </Modal>
  );
}

export function CalendarAdmin() {
  const dispatch = useDispatch();
  const canWrite = useCanWrite();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const fetcher = useCallback(() => contentApi.calendar(), []);
  const { data: events, loading, error, refetch } = useQuery(fetcher, []);
  const list = events || [];

  const handleDelete = (ev) => {
    dispatch(openConfirm({
      title: 'Delete this calendar event?', message: `"${ev.title}" will be removed from the public Academic Calendar.`, confirmLabel: 'Delete Event', tone: 'danger',
      onConfirm: async () => {
        try { await contentApi.deleteEvent(ev._id); toast.success('Calendar event deleted'); refetch(); }
        catch (err) { toast.error(getErrorMessage(err)); }
      },
    }));
  };

  return (
    <div className="space-y-5">
      <PageHead
        eyebrow="Website Content" title="Academic Calendar"
        description="Publish important academic dates — semester commencement, examinations, result declaration, admissions and holidays."
        action={canWrite ? <Button icon={Plus} onClick={() => { setEditing(null); setModalOpen(true); }}>Add Event</Button> : null}
      />
      <div className="card overflow-hidden">
        {loading && !events && <div className="flex justify-center py-16"><Spinner className="h-8 w-8" label="Loading calendar…" /></div>}
        {error && !events && <ErrorState message="Could not load calendar events." onRetry={refetch} />}
        {!loading && !error && list.length === 0 && (
          <EmptyState icon={CalendarDays} title="No calendar events" description="Add academic dates so students and centres can plan ahead." action={canWrite ? <Button icon={Plus} onClick={() => { setEditing(null); setModalOpen(true); }}>Add Event</Button> : null} />
        )}
        {list.length > 0 && (
          <div className="table-wrap">
            <table className="table min-w-[820px]">
              <thead><tr><th>Date</th><th>Event</th><th>Category</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
              <tbody>
                {list.map((ev) => (
                  <tr key={ev._id}>
                    <td className="whitespace-nowrap">
                      <p className="font-semibold text-ink">{formatDate(ev.startDate)}</p>
                      {ev.endDate && <p className="text-[11px] text-ink-muted">to {formatDate(ev.endDate)}</p>}
                    </td>
                    <td>
                      <p className="font-medium text-ink">{ev.title}</p>
                      {ev.description && <p className="max-w-[420px] truncate text-xs text-ink-muted">{ev.description}</p>}
                    </td>
                    <td><span className="badge bg-cream-200 text-ink-light">{ev.category}</span></td>
                    <td><span className={`badge ${ev.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{ev.isActive ? 'Visible' : 'Hidden'}</span></td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        {canWrite && (
                          <>
                            <button type="button" className="btn-icon" title="Edit event" onClick={() => { setEditing(ev); setModalOpen(true); }}><Pencil className="h-4 w-4" /></button>
                            <button type="button" className="btn-icon hover:bg-red-50 hover:text-red-600" title="Delete event" onClick={() => handleDelete(ev)}><Trash2 className="h-4 w-4" /></button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <EventModal open={modalOpen} onClose={() => setModalOpen(false)} editing={editing} onSaved={refetch} />
      <ConfirmDialogHost />
    </div>
  );
}

/* ================================== FAQ ================================== */

const blankFaq = { question: '', answer: '', category: 'General', order: 0, isActive: true };

function FaqModal({ open, onClose, editing, onSaved }) {
  const [form, setForm] = useState(blankFaq);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const isEdit = Boolean(editing);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (editing) setForm({ question: editing.question || '', answer: editing.answer || '', category: editing.category || 'General', order: editing.order || 0, isActive: editing.isActive !== false });
    else setForm(blankFaq);
  }, [open, editing]);

  const set = (f, v) => setForm((s) => ({ ...s, [f]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault(); setErrors({}); setSaving(true);
    try {
      const payload = { question: form.question, answer: form.answer, category: form.category || 'General', order: Number(form.order) || 0, isActive: form.isActive };
      if (isEdit) await contentApi.updateFaq(editing._id, payload);
      else await contentApi.createFaq(payload);
      toast.success(isEdit ? 'FAQ updated' : 'FAQ added');
      onSaved(); onClose();
    } catch (error) {
      setErrors(getFieldErrors(error));
      toast.error(getErrorMessage(error, 'Could not save FAQ'));
    } finally { setSaving(false); }
  };

  return (
    <Modal
      open={open} onClose={onClose} size="md" title={isEdit ? 'Edit FAQ' : 'Add FAQ'}
      description="Frequently asked questions appear on the public FAQ page."
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" form="faq-form" loading={saving}>{isEdit ? 'Save Changes' : 'Add FAQ'}</Button></>}
    >
      <form id="faq-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input label="Question" required value={form.question} onChange={(e) => set('question', e.target.value)} error={errors.question} placeholder="e.g. How do I check my examination result?" />
        <Textarea label="Answer" required rows={4} value={form.answer} onChange={(e) => set('answer', e.target.value)} error={errors.answer} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Category" value={form.category} onChange={(e) => set('category', e.target.value)} error={errors.category} placeholder="General / Admission / Examination / Results" list="faq-categories" />
          <datalist id="faq-categories"><option value="General" /><option value="Admission" /><option value="Examination" /><option value="Results" /><option value="Student Portal" /></datalist>
          <Input label="Display Order" type="number" value={form.order} onChange={(e) => set('order', e.target.value)} hint="Lower numbers appear first" />
        </div>
        <Toggle checked={form.isActive} onChange={(v) => set('isActive', v)} label="Show on website" description="Inactive FAQs are hidden from the public FAQ page" />
      </form>
    </Modal>
  );
}

export function FaqAdmin() {
  const dispatch = useDispatch();
  const canWrite = useCanWrite();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const fetcher = useCallback(() => contentApi.faqs(), []);
  const { data: faqs, loading, error, refetch } = useQuery(fetcher, []);
  const list = faqs || [];

  const handleDelete = (faq) => {
    dispatch(openConfirm({
      title: 'Delete this FAQ?', message: `"${faq.question}" will be removed from the public FAQ page.`, confirmLabel: 'Delete FAQ', tone: 'danger',
      onConfirm: async () => {
        try { await contentApi.deleteFaq(faq._id); toast.success('FAQ deleted'); refetch(); }
        catch (err) { toast.error(getErrorMessage(err)); }
      },
    }));
  };

  return (
    <div className="space-y-5">
      <PageHead
        eyebrow="Website Content" title="Frequently Asked Questions"
        description="Manage common questions about admissions, examinations, results and the student portal."
        action={canWrite ? <Button icon={Plus} onClick={() => { setEditing(null); setModalOpen(true); }}>Add FAQ</Button> : null}
      />
      <div className="card overflow-hidden">
        {loading && !faqs && <div className="flex justify-center py-16"><Spinner className="h-8 w-8" label="Loading FAQs…" /></div>}
        {error && !faqs && <ErrorState message="Could not load FAQs." onRetry={refetch} />}
        {!loading && !error && list.length === 0 && (
          <EmptyState icon={MessageSquareText} title="No FAQs yet" description="Add answers to the questions students and guardians ask most often." action={canWrite ? <Button icon={Plus} onClick={() => { setEditing(null); setModalOpen(true); }}>Add FAQ</Button> : null} />
        )}
        {list.length > 0 && (
          <ul className="divide-y divide-line/70">
            {list.map((f) => (
              <li key={f._id} className="flex items-start gap-4 p-5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-ink">{f.question}</p>
                    <span className="badge bg-cream-200 text-ink-light">{f.category || 'General'}</span>
                    {f.isActive === false && <span className="badge bg-slate-100 text-slate-600">Hidden</span>}
                  </div>
                  <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-ink-light">{f.answer}</p>
                  <p className="mt-1 text-[11px] text-ink-muted">Order {f.order ?? 0}</p>
                </div>
                {canWrite && (
                  <div className="flex shrink-0 gap-1">
                    <button type="button" className="btn-icon" title="Edit FAQ" onClick={() => { setEditing(f); setModalOpen(true); }}><Pencil className="h-4 w-4" /></button>
                    <button type="button" className="btn-icon hover:bg-red-50 hover:text-red-600" title="Delete FAQ" onClick={() => handleDelete(f)}><Trash2 className="h-4 w-4" /></button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      <FaqModal open={modalOpen} onClose={() => setModalOpen(false)} editing={editing} onSaved={refetch} />
      <ConfirmDialogHost />
    </div>
  );
}

/* ============================= IMPORTANT LINKS =========================== */

const blankLink = { label: '', url: '', description: '', order: 0, isActive: true, openInNewTab: true };

function LinkModal({ open, onClose, editing, onSaved }) {
  const [form, setForm] = useState(blankLink);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const isEdit = Boolean(editing);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (editing) setForm({ label: editing.label || '', url: editing.url || '', description: editing.description || '', order: editing.order || 0, isActive: editing.isActive !== false, openInNewTab: editing.openInNewTab !== false });
    else setForm(blankLink);
  }, [open, editing]);

  const set = (f, v) => setForm((s) => ({ ...s, [f]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault(); setErrors({}); setSaving(true);
    try {
      const payload = { label: form.label, url: form.url, description: form.description, order: Number(form.order) || 0, isActive: form.isActive, openInNewTab: form.openInNewTab };
      if (isEdit) await contentApi.updateLink(editing._id, payload);
      else await contentApi.createLink(payload);
      toast.success(isEdit ? 'Important link updated' : 'Important link added');
      onSaved(); onClose();
    } catch (error) {
      setErrors(getFieldErrors(error));
      toast.error(getErrorMessage(error, 'Could not save important link'));
    } finally { setSaving(false); }
  };

  return (
    <Modal
      open={open} onClose={onClose} size="md" title={isEdit ? 'Edit Important Link' : 'Add Important Link'}
      description="Important links appear on the homepage and in the website footer for quick access to key services."
      footer={<><Button variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" form="link-form" loading={saving}>{isEdit ? 'Save Changes' : 'Add Link'}</Button></>}
    >
      <form id="link-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input label="Link Label" required value={form.label} onChange={(e) => set('label', e.target.value)} error={errors.label} placeholder="e.g. Student Portal" />
        <Input label="URL" required value={form.url} onChange={(e) => set('url', e.target.value)} error={errors.url} placeholder="https://wbbvet.ac.in/student/login or https://example.gov.in" hint="Must include http:// or https://" />
        <Input label="Description (optional)" value={form.description} onChange={(e) => set('description', e.target.value)} error={errors.description} />
        <Input label="Display Order" type="number" value={form.order} onChange={(e) => set('order', e.target.value)} hint="Lower numbers appear first" />
        <div className="flex flex-wrap gap-x-8 gap-y-3">
          <Toggle checked={form.isActive} onChange={(v) => set('isActive', v)} label="Show on website" description="Hidden links are not displayed publicly" />
          <Toggle checked={form.openInNewTab} onChange={(v) => set('openInNewTab', v)} label="Open in new tab" description="Recommended for external websites" />
        </div>
      </form>
    </Modal>
  );
}

export function LinksAdmin() {
  const dispatch = useDispatch();
  const canWrite = useCanWrite();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const fetcher = useCallback(() => contentApi.links(), []);
  const { data: links, loading, error, refetch } = useQuery(fetcher, []);
  const list = links || [];

  const handleDelete = (link) => {
    dispatch(openConfirm({
      title: 'Delete this important link?', message: `"${link.label}" will be removed from the homepage and footer.`, confirmLabel: 'Delete Link', tone: 'danger',
      onConfirm: async () => {
        try { await contentApi.deleteLink(link._id); toast.success('Important link deleted'); refetch(); }
        catch (err) { toast.error(getErrorMessage(err)); }
      },
    }));
  };

  return (
    <div className="space-y-5">
      <PageHead
        eyebrow="Website Content" title="Important Links"
        description="Quick links shown on the homepage and footer — student portal, results, downloads, government portals and more."
        action={canWrite ? <Button icon={Plus} onClick={() => { setEditing(null); setModalOpen(true); }}>Add Link</Button> : null}
      />
      <div className="card overflow-hidden">
        {loading && !links && <div className="flex justify-center py-16"><Spinner className="h-8 w-8" label="Loading links…" /></div>}
        {error && !links && <ErrorState message="Could not load important links." onRetry={refetch} />}
        {!loading && !error && list.length === 0 && (
          <EmptyState icon={Link2} title="No important links" description="Add quick links to key services and resources." action={canWrite ? <Button icon={Plus} onClick={() => { setEditing(null); setModalOpen(true); }}>Add Link</Button> : null} />
        )}
        {list.length > 0 && (
          <div className="table-wrap">
            <table className="table min-w-[820px]">
              <thead><tr><th>Label</th><th>URL</th><th>Order</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
              <tbody>
                {list.map((l) => (
                  <tr key={l._id}>
                    <td>
                      <p className="font-semibold text-ink">{l.label}</p>
                      {l.description && <p className="max-w-[300px] truncate text-xs text-ink-muted">{l.description}</p>}
                    </td>
                    <td className="max-w-[280px]"><a href={l.url} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1.5 truncate text-xs text-maroon-700 hover:underline"><ExternalLink className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{l.url}</span></a></td>
                    <td className="text-ink-light">{l.order ?? 0}</td>
                    <td><span className={`badge ${l.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{l.isActive ? 'Visible' : 'Hidden'}</span></td>
                    <td>
                      <div className="flex items-center justify-end gap-1">
                        {canWrite && (
                          <>
                            <button type="button" className="btn-icon" title="Edit link" onClick={() => { setEditing(l); setModalOpen(true); }}><Pencil className="h-4 w-4" /></button>
                            <button type="button" className="btn-icon hover:bg-red-50 hover:text-red-600" title="Delete link" onClick={() => handleDelete(l)}><Trash2 className="h-4 w-4" /></button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      <LinkModal open={modalOpen} onClose={() => setModalOpen(false)} editing={editing} onSaved={refetch} />
      <ConfirmDialogHost />
    </div>
  );
}
