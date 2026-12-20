import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { Award, Building2, CalendarDays, Clock, Download, Eye, FileText, GraduationCap, IdCard, KeyRound, Mail, MapPin, Phone, Save, ShieldAlert, Upload, UserRound, Printer, BadgeCheck, BookOpen } from 'lucide-react';
import { studentApi } from '../../services/endpoints.js';
import { useQuery } from '../../hooks/useQuery.js';
import { Button, Input, Spinner, ErrorState, Avatar, EmptyState } from '../../components/ui/index.jsx';
import { setStudent } from '../../features/auth/studentAuthSlice.js';
import { STATUS_BADGE, UNIVERSITY } from '../../utils/constants.js';
import { formatDate, formatAddress, getErrorMessage, triggerBlobDownload } from '../../utils/format.js';

const EMPTY_ADDRESS = { line1: '', city: '', district: '', state: 'West Bengal', pincode: '' };

export default function StudentProfile() {
  const dispatch = useDispatch();
  const student = useSelector((state) => state.studentAuth.student);
  const [form, setForm] = useState({ email: '', mobile: '', address: EMPTY_ADDRESS });
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState(null);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!student) return;
    setForm({
      email: student.email || '',
      mobile: student.mobile || '',
      address: { ...EMPTY_ADDRESS, ...(student.address || {}) },
    });
  }, [student]);

  useEffect(() => {
    if (!photo) { setPreview(null); return undefined; }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  if (!student) return null;

  const setAddr = (field, value) => setForm((f) => ({ ...f, address: { ...f.address, [field]: value } }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors({});
    const local = {};
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) local.email = 'Enter a valid email address';
    if (!/^[0-9+\-\s]{7,15}$/.test(form.mobile.trim())) local.mobile = 'Enter a valid mobile number';
    if (Object.keys(local).length) { setErrors(local); toast.error('Please correct the highlighted fields'); return; }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('email', form.email.trim());
      fd.append('mobile', form.mobile.trim());
      fd.append('address', JSON.stringify(form.address));
      if (photo) fd.append('image', photo);
      const res = await studentApi.updateProfile(fd);
      if (res.data?.student) dispatch(setStudent(res.data.student));
      toast.success(res.message || 'Profile updated');
      setPhoto(null);
      const fileInput = document.getElementById('student-photo-input');
      if (fileInput) fileInput.value = '';
    } catch (err) {
      const fieldErrors = err?.response?.data?.errors;
      if (Array.isArray(fieldErrors)) {
        const mapped = {};
        fieldErrors.forEach((fe) => { if (fe.field) mapped[fe.field.split('.').pop()] = fe.message; });
        setErrors(mapped);
      }
      toast.error(getErrorMessage(err, 'Could not update profile'));
    } finally {
      setSaving(false);
    }
  };

  const course = student.course || {};
  const centre = student.centre || {};

  return (
    <div className="space-y-5">
      <div>
        <p className="eyebrow">My Account</p>
        <h1 className="mt-1 font-display text-2xl font-bold text-ink sm:text-3xl">My Profile</h1>
        <p className="mt-1 text-sm text-ink-light">Review your enrollment details and keep your contact information up to date. Name, course, centre and enrollment number can only be changed by the University office.</p>
      </div>

      {student.mustChangePassword && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <span className="flex items-center gap-2"><ShieldAlert className="h-4 w-4 shrink-0" />You are still using your default date-of-birth password. Please change it for your account security.</span>
          <Link to="/student/change-password" className="btn-sm btn-primary"><KeyRound className="h-4 w-4" />Change Password</Link>
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
        {/* Identity card */}
        <div className="card h-fit overflow-hidden">
          <div className="h-24 bg-gradient-to-r from-maroon-900 via-maroon-700 to-gold-500" />
          <div className="-mt-14 px-5 pb-5">
            <div className="relative inline-block">
              <Avatar name={student.fullName} src={preview || student.photo} size="lg" className="h-28 w-28 border-4 border-white bg-maroon-50 text-3xl shadow-card" />
              <label htmlFor="student-photo-input" className="absolute -bottom-1 -right-1 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-maroon-700 text-white shadow hover:bg-maroon-800" title="Change photograph">
                <Upload className="h-4 w-4" />
                <input id="student-photo-input" type="file" accept="image/*" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) { if (f.size > 5 * 1024 * 1024) { toast.error('Photo must be 5 MB or smaller'); return; } setPhoto(f); } }} />
              </label>
            </div>
            <h2 className="mt-3 font-display text-xl font-bold text-ink">{student.fullName}</h2>
            <p className="font-mono text-sm font-semibold text-maroon-700">{student.enrollmentNo}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className={`badge ${student.status === 'active' ? 'bg-emerald-50 text-emerald-700' : 'bg-cream-200 text-ink-light'}`}>{student.status === 'active' ? 'Active Student' : student.status}</span>
              <span className="badge bg-cream-200 text-ink-light"><GraduationCap className="h-3 w-3" />{course.code || '—'}</span>
            </div>
            {photo && <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">Selected photo: <strong>{photo.name}</strong>. Click “Save Changes” below to upload it.</p>}
          </div>
          <dl className="divide-y divide-line/70 border-t border-line text-sm">
            {[
              ["Father's Name", student.fatherName],
              ["Mother's Name", student.motherName],
              ['Date of Birth', formatDate(student.dob)],
              ['Gender', student.gender],
              ['Admission Session', student.session],
              ['Admission Date', formatDate(student.admissionDate)],
            ].map(([label, value]) => (
              <div key={label} className="flex items-start justify-between gap-4 px-5 py-3">
                <dt className="text-xs font-semibold uppercase tracking-wider text-ink-muted">{label}</dt>
                <dd className="text-right font-medium text-ink">{value || '—'}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="space-y-5">
          {/* Academic details */}
          <div className="card overflow-hidden">
            <div className="card-header">
              <div><h2 className="card-title">Enrollment Details</h2><p className="text-xs text-ink-light">Maintained by the University and your study centre.</p></div>
            </div>
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <div className="rounded-xl border border-line bg-cream-50 p-4">
                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-ink-muted"><BookOpen className="h-3.5 w-3.5 text-gold-600" />Course / Programme</p>
                <p className="mt-1.5 font-display text-lg font-bold text-ink">{course.name || '—'}</p>
                <p className="mt-0.5 text-xs text-ink-light"><span className="font-mono font-semibold">{course.code}</span>{course.level ? ` · ${course.level}` : ''}{course.durationMonths ? ` · ${course.durationMonths} months` : ''}</p>
              </div>
              <div className="rounded-xl border border-line bg-cream-50 p-4">
                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-ink-muted"><Building2 className="h-3.5 w-3.5 text-gold-600" />Study Centre</p>
                <p className="mt-1.5 font-display text-lg font-bold text-ink">{centre.name || '—'}</p>
                <p className="mt-0.5 text-xs text-ink-light">{centre.code ? `${centre.code} · ` : ''}{formatAddress(centre.address, centre.city || '')}</p>
              </div>
            </div>
          </div>

          {/* Contact form */}
          <form onSubmit={handleSubmit} className="card overflow-hidden" noValidate>
            <div className="card-header">
              <div><h2 className="card-title">Contact Information</h2><p className="text-xs text-ink-light">You can update your email, mobile number, address and photograph.</p></div>
            </div>
            <div className="space-y-4 p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input label="Email Address" type="email" required value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} error={errors.email} autoComplete="email" />
                <Input label="Mobile Number" required value={form.mobile} onChange={(e) => setForm((f) => ({ ...f, mobile: e.target.value }))} error={errors.mobile} placeholder="10-digit mobile number" autoComplete="tel" />
              </div>
              <div className="rounded-xl border border-line bg-cream-50/60 p-4">
                <p className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-ink-light"><MapPin className="h-3.5 w-3.5 text-gold-600" />Address</p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input label="House / Street / Village" value={form.address.line1} onChange={(e) => setAddr('line1', e.target.value)} error={errors.line1} wrapperClassName="sm:col-span-2" autoComplete="address-line1" />
                  <Input label="City / Town" value={form.address.city} onChange={(e) => setAddr('city', e.target.value)} error={errors.city} autoComplete="address-level2" />
                  <Input label="District" value={form.address.district} onChange={(e) => setAddr('district', e.target.value)} error={errors.district} autoComplete="address-level3" />
                  <Input label="State" value={form.address.state} onChange={(e) => setAddr('state', e.target.value)} error={errors.state} autoComplete="address-level1" />
                  <Input label="PIN Code" value={form.address.pincode} onChange={(e) => setAddr('pincode', e.target.value.replace(/\D/g, '').slice(0, 6))} error={errors.pincode} inputMode="numeric" autoComplete="postal-code" />
                </div>
              </div>
              <div className="rounded-lg bg-cream-100 px-4 py-3 text-xs text-ink-light">
                Need to correct your name, date of birth, course or study centre? Contact your study centre office with supporting documents. {UNIVERSITY.name} records are updated by authorised staff only.
              </div>
            </div>
            <div className="flex justify-end border-t border-line bg-cream-50 px-5 py-3.5">
              <Button type="submit" icon={Save} loading={saving}>Save Changes</Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
