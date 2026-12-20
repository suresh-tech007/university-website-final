import { createPortal } from 'react-dom';
import logoSquare from '../../assets/logo-square.png';
import { STATUS_BADGE } from '../../utils/constants.js';
import { formatDate } from '../../utils/format.js';

/**
 * The single official marksheet template.
 *
 * Rendered identically for:
 *  - student result page / print / (PDF is generated from the same DTO)
 *  - public result page
 *  - admin preview before and after publication
 *
 * `marksheet` must be the DTO returned by the API (`.../marksheet` endpoints).
 */
export default function OfficialMarksheet({ marksheet, className = '' }) {
  if (!marksheet) return null;
  const m = marksheet;
  const s = m.summary || {};
  const v = m.verification || {};
  const subjects = m.subjects || [];
  const student = m.student || {};
  const uni = m.university || {};

  return (
    <div className={`marksheet mx-auto w-full max-w-[820px] overflow-hidden rounded-lg border-2 border-maroon-700 bg-white text-ink shadow-sm ${className}`}>
      {/* Header */}
      <div className="relative flex items-center gap-3 border-b-2 border-maroon-700 bg-cream-50 px-4 py-4 sm:gap-4 sm:px-6">
        <img src={logoSquare} alt="University logo" className="h-16 w-16 shrink-0 object-contain sm:h-[76px] sm:w-[76px]" />
        <div className="min-w-0 flex-1 text-center">
          <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-gold-700 sm:text-[9px]">{uni.boardName}</p>
          <h2 className="font-display text-lg font-bold uppercase leading-tight tracking-wide text-maroon-800 sm:text-[22px]">{uni.name}</h2>
          <p className="mt-0.5 text-[9px] leading-snug text-ink-light sm:text-[10px]">{uni.address}</p>
          <p className="text-[9px] text-ink-light sm:text-[10px]">{m.examDepartment} · {uni.email}</p>
        </div>
        <div className="hidden w-16 shrink-0 sm:block" aria-hidden="true" />
      </div>

      {/* Title band */}
      <div className="border-b border-line px-4 py-2.5 text-center">
        <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-ink sm:text-xs">{m.title}</p>
        <p className="mt-0.5 text-[10px] text-ink-light">
          {m.examSessionName} · Academic Year {m.academicYear} · {m.termLabel}
        </p>
      </div>

      {/* Student details */}
      <div className="grid grid-cols-1 gap-x-6 gap-y-2 border-b border-line px-4 py-3 text-[12px] sm:grid-cols-2 sm:px-6">
        {[
          ['Student Name', student.name],
          ['Enrollment Number', student.enrollmentNo],
          ["Father's Name", student.fatherName || '—'],
          ["Mother's Name", student.motherName || '—'],
          ['Course / Programme', m.courseName],
          ['Semester / Year', m.termLabel],
          ['Examination Session', m.examSessionName],
          ['Study Centre', m.centreName || '—'],
        ].map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-3 border-b border-dashed border-line/70 pb-1.5">
            <span className="shrink-0 text-[9px] font-bold uppercase tracking-wider text-ink-muted">{label}</span>
            <span className="min-w-0 truncate text-right font-semibold text-ink">{value || '—'}</span>
          </div>
        ))}
      </div>

      {/* Subject marks table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[680px] border-collapse text-left text-[11.5px]">
          <thead>
            <tr className="bg-maroon-700 text-[9px] font-bold uppercase tracking-wider text-white">
              <th className="border-b border-maroon-800 px-2.5 py-2 text-center">S.No.</th>
              <th className="border-b border-maroon-800 px-2.5 py-2">Subject Code</th>
              <th className="border-b border-maroon-800 px-2.5 py-2">Subject Name</th>
              <th className="border-b border-maroon-800 px-2 py-2 text-center">Max</th>
              <th className="border-b border-maroon-800 px-2 py-2 text-center">Min</th>
              <th className="border-b border-maroon-800 px-2 py-2 text-center">Internal</th>
              <th className="border-b border-maroon-800 px-2 py-2 text-center">External</th>
              <th className="border-b border-maroon-800 px-2 py-2 text-center">Total</th>
              <th className="border-b border-maroon-800 px-2 py-2 text-center">Grade</th>
              <th className="border-b border-maroon-800 px-2 py-2 text-center">Status</th>
            </tr>
          </thead>
          <tbody>
            {subjects.map((sub, i) => (
              <tr key={sub.subjectCode || i} className={i % 2 === 0 ? 'bg-cream-50/60' : 'bg-white'}>
                <td className="border-b border-line px-2.5 py-2 text-center text-ink-muted">{sub.sNo || i + 1}</td>
                <td className="border-b border-line px-2.5 py-2 font-mono text-[11px] font-semibold text-ink-light">{sub.subjectCode}</td>
                <td className="border-b border-line px-2.5 py-2 font-semibold text-ink">{sub.subjectName}</td>
                <td className="border-b border-line px-2 py-2 text-center">{sub.maxMarks}</td>
                <td className="border-b border-line px-2 py-2 text-center">{sub.minMarks}</td>
                <td className="border-b border-line px-2 py-2 text-center">{sub.internalMarks ?? '—'}</td>
                <td className="border-b border-line px-2 py-2 text-center">{sub.externalMarks ?? '—'}</td>
                <td className="border-b border-line px-2 py-2 text-center font-bold text-ink">
                  {sub.status === 'ABSENT' ? 'AB' : sub.status === 'WITHHELD' ? 'WH' : sub.obtainedMarks}
                </td>
                <td className="border-b border-line px-2 py-2 text-center font-semibold">{sub.grade || '—'}</td>
                <td className="border-b border-line px-2 py-2 text-center">
                  <span className={`badge ${STATUS_BADGE[sub.status] || 'bg-slate-100 text-slate-600'}`}>{sub.status}</span>
                </td>
              </tr>
            ))}
            {subjects.length === 0 && (
              <tr><td colSpan={10} className="px-4 py-6 text-center text-sm text-ink-light">No subject rows recorded.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Summary + verification */}
      <div className="grid gap-4 border-t border-line bg-cream-50/60 px-4 py-4 sm:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] sm:px-6">
        <div className="rounded-lg border border-line bg-white">
          <p className="border-b border-line bg-cream-100 px-3 py-1.5 text-[9px] font-bold uppercase tracking-wider text-maroon-800">Final Result</p>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 px-3 py-2.5 text-[12px]">
            {[
              ['Total Maximum Marks', s.totalMax],
              ['Total Marks Obtained', s.totalObtained],
              ['Percentage', `${Number(s.percentage || 0).toFixed(2)}%`],
              ['Overall Grade', s.grade || '—'],
              ['Division', s.division || '—'],
              ['Result', s.status],
            ].map(([label, value]) => (
              <div key={label} className="flex items-baseline justify-between gap-2">
                <dt className="text-[10px] text-ink-light">{label}</dt>
                <dd className="font-semibold text-ink">{value ?? '—'}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="rounded-lg border border-line bg-white">
          <p className="border-b border-line bg-cream-100 px-3 py-1.5 text-[9px] font-bold uppercase tracking-wider text-maroon-800">Verification</p>
          <div className="flex items-start gap-3 px-3 py-2.5">
            <div className="min-w-0 flex-1 space-y-1.5 text-[10px]">
              <p><span className="block text-[8px] font-bold uppercase tracking-wider text-ink-muted">Marksheet No.</span><span className="break-all font-mono text-[10px] font-semibold text-ink">{v.marksheetNumber || '—'}</span></p>
              <p><span className="block text-[8px] font-bold uppercase tracking-wider text-ink-muted">Verification ID</span><span className="font-mono text-[10px] font-semibold text-maroon-800">{v.verificationId || '—'}</span></p>
              <p className="flex gap-4">
                <span><span className="block text-[8px] font-bold uppercase tracking-wider text-ink-muted">Version</span><span className="font-semibold text-ink">V{v.version || 1}</span></span>
                <span><span className="block text-[8px] font-bold uppercase tracking-wider text-ink-muted">Issue Date</span><span className="font-semibold text-ink">{formatDate(v.issueDate)}</span></span>
              </p>
            </div>
            {v.qrDataUrl && (
              <div className="shrink-0 text-center">
                <img src={v.qrDataUrl} alt="Verification QR code" className="h-[78px] w-[78px] rounded border border-line bg-white p-0.5" />
                <p className="mt-1 text-[7.5px] leading-tight text-ink-muted">Scan to verify</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Signatures */}
      <div className="grid grid-cols-2 gap-6 border-t border-line px-4 py-5 text-center text-[10px] text-ink-light sm:px-6">
        <div>
          <div className="mx-auto mb-1.5 h-9 w-36 border-b border-dashed border-ink-muted sm:w-44" />
          <p className="font-semibold text-ink">Controller of Examinations</p>
          <p className="text-[9px]">Examination Department</p>
        </div>
        <div>
          <div className="mx-auto mb-1.5 h-9 w-36 border-b border-dashed border-ink-muted sm:w-44" />
          <p className="font-semibold text-ink">Registrar / Authorised Signatory</p>
          <p className="text-[9px]">Seal of the University</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-cream-100 px-4 py-2.5 text-[8.5px] leading-relaxed text-ink-muted sm:px-6">
        <p className="max-w-[560px]">
          This is a computer-generated statement of marks. Verify authenticity at {v.verifyUrl || `${window.location.origin}/verify-result`} using the Verification ID above.
          Grades are awarded on the overall percentage as per the University grading scale.
        </p>
        <p className="font-mono font-semibold text-maroon-800">{v.marksheetNumber}</p>
      </div>
    </div>
  );
}

/** Renders the marksheet outside #root so @media print shows only the marksheet. */
export function MarksheetPrintPortal({ marksheet }) {
  if (!marksheet) return null;
  return createPortal(
    <div id="print-root" className="bg-white p-4">
      <OfficialMarksheet marksheet={marksheet} />
    </div>,
    document.body
  );
}
