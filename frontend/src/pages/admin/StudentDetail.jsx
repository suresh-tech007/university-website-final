import { useCallback, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import {
  ArrowLeft, Award, CalendarDays, Download, FileText, KeyRound, Mail, MapPin, Pencil, Phone, Trash2, Upload, UserRound, X, Camera, BookOpen, Building2,
} from 'lucide-react';
import { studentsApi } from '../../services/endpoints.js';
import { useQuery } from '../../hooks/useQuery.js';
import { Button, Spinner, ErrorState, ConfirmDialogHost, Modal } from '../../components/ui/index.jsx';
import { openConfirm } from '../../features/ui/uiSlice.js';
import { StudentFormModal } from './Students.jsx';
import { formatDate, formatFileSize, getErrorMessage } from '../../utils/format.js';
import { STATUS_BADGE, RESULT_STATUSES } from '../../utils/constants.js';

export default function StudentDetail() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const user = useSelector((state) => state.auth.user);
  const perms = user?.permissions || [];
  const canWrite = perms.includes('students:write');

  const fetcher = useCallback(() => studentsApi.get(id), [id]);
  const { data, loading, error, refetch } = useQuery(fetcher, [id]);
  const optionsFetcher = useCallback(() => studentsApi.filterOptions(), []);
  const { data: options } = useQuery(optionsFetcher, []);
  const student = data?.student;
  const results = data?.results || [];

  const photoInput = useRef(null);
  const docInput = useRef(null);
  const [uploading, setUploading] = useState('');
  const [docLabel, setDocLabel] = useState('');
  const [editOpen, setEditOpen] = useState(false);

  const uploadPhoto = async (file) => {
    if (!file) return;
    setUploading('photo');
    try {
      const fd = new FormData();
      fd.append('photo', file);
      await studentsApi.uploadFiles(id, fd);
      toast.success('Photograph updated');
      refetch();
    } catch (err) { toast.error(getErrorMessage(err)); }
    finally { setUploading(''); if (photoInput.current) photoInput.current.value = ''; }
  };

  const uploadDocuments = async (files) => {
    if (!files?.length) return;
    setUploading('docs');
    try {
      const fd = new FormData();
      Array.from(files).forEach((f) => fd.append('documents', f));
      if (docLabel.trim()) fd.append('label', docLabel.trim());
      await studentsApi.uploadFiles(id, fd);
      toast.success(`${files.length} document(s) uploaded`);
      setDocLabel('');
      refetch();
    } catch (err) { toast.error(getErrorMessage(err)); }
    finally { setUploading(''); if (docInput.current) docInput.current.value = ''; }
  };

  const deleteDoc = (doc) => {
    dispatch(openConfirm({
      title: 'Remove this document?',
      message: `"${doc.originalName || doc.label}" will be permanently deleted from the student's record.`,
      confirmLabel: 'Remove Document', tone: 'danger',
      onConfirm: async () => {
        try { await studentsApi.deleteDocument(id, doc._id); toast.success('Document removed'); refetch(); }
        catch (err) { toast.error(getErrorMessage(err)); }
      },
    }));
  };

  const resetPassword = () => {
    dispatch(openConfirm({
      title: 'Reset student portal password?',
      message: 'The password will be reset to the student\'s date of birth in DDMMYYYY format. They will be prompted to change it after signing in.',
      confirmLabel: 'Reset Password',
      onConfirm: async () => {
        try {
          const res = await studentsApi.resetPassword(id);
          toast.success(`Password reset. Default password: ${res.data?.defaultPassword || 'DOB (DDMMYYYY)'}`, { duration: 7000 });
        } catch (err) { toast.error(getErrorMessage(err)); }
      },
    }));
  };

  const deleteStudent = () => {
    dispatch(openConfirm({
      title: 'Delete / deactivate this student?',
      message: 'If the student has any examination results, the record will be deactivated (status: cancelled) instead of deleted.',
      confirmLabel: 'Delete Student', tone: 'danger',
      onConfirm: async () => {
        try {
          const res = await studentsApi.remove(id);
          toast.success(res.message || 'Student removed');
          if (res.data?.deleted) navigate('/admin/students');
          else refetch();
        } catch (err) { toast.error(getErrorMessage(err)); }
      },
    }));
  };

  if (loading && !data) return <div className="flex justify-center py-20"><Spinner className="h-8 w-8" label="Loading student…" /></div>;
  if (error || !student) {
    return (
      <div className="card">
        <ErrorState message="Student could not be loaded." onRetry={refetch} />
        <div className="pb-6 text-center"><Link to="/admin/students" className="btn-outline btn-sm"><ArrowLeft className="h-4 w-4" />Back to students</Link></div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/admin/students" className="inline-flex items-center gap-1.5 text-sm font-semibold text-maroon-700 hover:text-maroon-900"><ArrowLeft className="h-4 w-4" />Back to students</Link>
        {canWrite && (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" icon={Pencil} onClick={() => setEditOpen(true)}>Edit Details</Button>
            <Button variant="outline" size="sm" icon={KeyRound} onClick={resetPassword}>Reset Portal Password</Button>
            <Button variant="outline" size="sm" icon={Trash2} className="!text-red-700 hover:!border-red-200 hover:!bg-red-50" onClick={deleteStudent}>Delete / Deactivate</Button>
          </div>
        )}
      </div>

      {/* Profile header */}
      <div className="card overflow-hidden">
        <div className="h-2 bg-gradient-to-r from-maroon-800 via-maroon-600 to-gold-500" />
        <div className="flex flex-col gap-6 p-6 md:flex-row md:items-start">
          <div className="relative mx-auto shrink-0 md:mx-0">
            {student.photo?.url ? (
              <img src={student.photo.url} alt={student.fullName} className="h-32 w-32 rounded-xl border-4 border-white object-cover shadow-card" />
            ) : (
              <span className="flex h-32 w-32 items-center justify-center rounded-xl bg-maroon-50 font-display text-4xl font-bold text-maroon-700">{student.fullName?.split(' ').slice(0, 2).map((w) => w[0]?.toUpperCase()).join('')}</span>
            )}
            {canWrite && (
              <>
                <button type="button" onClick={() => photoInput.current?.click()} className="absolute -bottom-2 -right-2 flex h-9 w-9 items-center justify-center rounded-full bg-maroon-700 text-white shadow-lg hover:bg-maroon-800" title="Upload photograph">
                  {uploading === 'photo' ? <Spinner className="h-4 w-4 !text-white" /> : <Camera className="h-4 w-4" />}
                </button>
                <input ref={photoInput} type="file" accept="image/*" className="sr-only" onChange={(e) => uploadPhoto(e.target.files?.[0])} />
              </>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">{student.fullName}</h1>
              <span className={`badge px-2.5 py-1 ${STATUS_BADGE[student.status] || 'bg-slate-100 text-slate-600'}`}>{student.status}</span>
            </div>
            <p className="mt-1 font-mono text-sm font-semibold text-maroon-700">{student.enrollmentNo}</p>
            <div className="mt-4 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
              <p className="flex items-center gap-2 text-ink-light"><BookOpen className="h-4 w-4 shrink-0 text-gold-600" /><span><span className="block text-[10px] font-bold uppercase tracking-wider text-ink-muted">Course</span>{student.course?.name || '—'}</span></p>
              <p className="flex items-center gap-2 text-ink-light"><Building2 className="h-4 w-4 shrink-0 text-gold-600" /><span><span className="block text-[10px] font-bold uppercase tracking-wider text-ink-muted">Study Centre</span>{student.centre?.name || '—'}</span></p>
              <p className="flex items-center gap-2 text-ink-light"><CalendarDays className="h-4 w-4 shrink-0 text-gold-600" /><span><span className="block text-[10px] font-bold uppercase tracking-wider text-ink-muted">Session</span>{student.session}</span></p>
              <p className="flex items-center gap-2 text-ink-light"><Mail className="h-4 w-4 shrink-0 text-gold-600" /><span><span className="block text-[10px] font-bold uppercase tracking-wider text-ink-muted">Email</span>{student.email}</span></p>
              <p className="flex items-center gap-2 text-ink-light"><Phone className="h-4 w-4 shrink-0 text-gold-600" /><span><span className="block text-[10px] font-bold uppercase tracking-wider text-ink-muted">Mobile</span>{student.mobile}</span></p>
              <p className="flex items-center gap-2 text-ink-light"><UserRound className="h-4 w-4 shrink-0 text-gold-600" /><span><span className="block text-[10px] font-bold uppercase tracking-wider text-ink-muted">Date of Birth</span>{formatDate(student.dob)}</span></p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {/* Personal details */}
        <div className="card">
          <div className="card-header"><h2 className="card-title">Personal & Admission Details</h2></div>
          <dl className="grid gap-x-6 gap-y-4 p-5 text-sm sm:grid-cols-2">
            {[
              ['Father\'s Name', student.fatherName], ['Mother\'s Name', student.motherName], ['Gender', student.gender],
              ['Admission Date', formatDate(student.admissionDate)], ['Category', student.category || 'General'],
              ['Last Portal Login', student.lastLoginAt ? formatDate(student.lastLoginAt) : 'Never'],
              ['Address', [student.address?.line1, student.address?.city, student.address?.district, student.address?.state, student.address?.pincode].filter(Boolean).join(', ') || '—'],
              ['Portal Password', student.mustChangePassword ? 'Default (DOB) or pending change' : 'Set by student'],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">{k}</dt>
                <dd className="mt-0.5 font-medium text-ink">{v}</dd>
              </div>
            ))}
          </dl>
        </div>

        {/* Documents */}
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Documents</h2>
              <p className="text-xs text-ink-light">{student.documents?.length || 0} file(s) uploaded</p>
            </div>
          </div>
          <div className="p-5">
            {canWrite && (
              <div className="mb-4 rounded-xl border border-dashed border-line bg-cream-50 p-4">
                <p className="text-xs font-semibold text-ink">Upload documents (marksheets, ID proof, certificates — PDF or images)</p>
                <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
                  <input value={docLabel} onChange={(e) => setDocLabel(e.target.value)} placeholder="Label (optional), e.g. Class 10 Marksheet" className="input" aria-label="Document label" />
                  <Button variant="outline" icon={Upload} loading={uploading === 'docs'} onClick={() => docInput.current?.click()} className="shrink-0">Choose & Upload</Button>
                  <input ref={docInput} type="file" multiple accept=".pdf,image/*,.doc,.docx" className="sr-only" onChange={(e) => uploadDocuments(e.target.files)} />
                </div>
              </div>
            )}
            {(!student.documents || student.documents.length === 0) ? (
              <p className="rounded-lg bg-cream-100 px-4 py-6 text-center text-sm text-ink-light">No documents uploaded yet.</p>
            ) : (
              <ul className="divide-y divide-line/70">
                {student.documents.map((doc) => (
                  <li key={doc._id} className="flex items-center gap-3 py-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-maroon-50 text-maroon-700"><FileText className="h-4 w-4" /></span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">{doc.label || doc.originalName}</p>
                      <p className="text-[11px] text-ink-muted">{doc.originalName} · {formatFileSize(doc.size)} · {formatDate(doc.uploadedAt)}</p>
                    </div>
                    <a href={doc.url} target="_blank" rel="noreferrer" className="btn-icon" title="Download"><Download className="h-4 w-4" /></a>
                    {canWrite && <button type="button" className="btn-icon hover:bg-red-50 hover:text-red-600" title="Remove" onClick={() => deleteDoc(doc)}><X className="h-4 w-4" /></button>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Results */}
      <div className="card overflow-hidden">
        <div className="card-header">
          <div>
            <h2 className="card-title">Examination Results</h2>
            <p className="text-xs text-ink-light">{results.length} result sheet(s) on record</p>
          </div>
          {perms.includes('results:write') && <Link to={`/admin/results-entry?studentId=${student._id}`} className="btn-primary btn-sm"><Award className="h-4 w-4" />Enter Result</Link>}
        </div>
        {results.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-ink-light">No results have been entered for this student yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Examination Session</th><th>Term</th><th>Marks</th><th>Percentage</th><th>Grade</th><th>Status</th><th>Published</th><th className="text-right">Action</th></tr></thead>
              <tbody>
                {results.map((r) => (
                  <tr key={r._id}>
                    <td className="font-medium text-ink">{r.examSessionName}</td>
                    <td>{r.termLabel || `Term ${r.term}`}</td>
                    <td>{r.totalObtained} / {r.totalMax}</td>
                    <td className="font-semibold">{Number(r.percentage || 0).toFixed(2)}%</td>
                    <td>{r.grade || '—'}</td>
                    <td><span className={`badge ${STATUS_BADGE[r.status] || 'bg-slate-100 text-slate-600'}`}>{r.status}</span></td>
                    <td>{r.isPublished ? <span className="badge bg-emerald-50 text-emerald-700">Published</span> : <span className="badge bg-amber-50 text-amber-700">Draft</span>}</td>
                    <td className="text-right"><Link to={`/admin/results/${r._id}`} className="btn-outline btn-sm">View</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <StudentFormModal open={editOpen} onClose={() => setEditOpen(false)} editing={student} options={options} onSaved={refetch} />
      <ConfirmDialogHost />
    </div>
  );
}
