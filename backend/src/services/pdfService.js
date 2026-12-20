import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import config from '../config/env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOGO_PATH = path.resolve(__dirname, '../../assets/logo.png');

const MAROON = '#6E1423';
const GOLD = '#B8862F';
const INK = '#211714';
const SLATE = '#5B5049';
const BORDER = '#D9CBB0';
const CREAM = '#FBF6EC';

const PAGE = { width: 595.28, height: 841.89 };
const M = { left: 42, right: 42 };
const CONTENT_W = PAGE.width - M.left - M.right;

const fmtDate = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

const subjectCell = (s) => {
  if (s.status === 'ABSENT') return 'AB';
  if (s.status === 'WITHHELD') return 'WH';
  return s.obtainedMarks ?? '—';
};

const splitCell = (value) => (value === null || value === undefined ? '—' : value);

/**
 * Professional A4 marksheet.
 *
 * `data` is the shared marksheet DTO produced by resultService.buildMarksheetData()
 * so the PDF and the on-screen React template always render identical information.
 * `draft` adds a diagonal "DRAFT" watermark and a notice (admin preview only).
 */
export async function generateMarksheetPDF(data, { draft = false } = {}) {
  const marksheet = data.verification ? data : await normalizeLegacy(data);
  const doc = new PDFDocument({
    size: 'A4',
    margins: { top: 0, bottom: 0, left: 0, right: 0 },
    info: {
      Title: `Marksheet ${marksheet.student.enrollmentNo} — ${marksheet.examSessionName}`,
      Author: marksheet.university.name,
      Subject: marksheet.title,
      Keywords: marksheet.verification.verificationId,
    },
  });

  const chunks = [];
  const done = new Promise((resolve, reject) => {
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  drawPageFrame(doc);

  /* -------------------------------- Header -------------------------------- */
  let y = 46;
  if (fs.existsSync(LOGO_PATH)) {
    try { doc.image(LOGO_PATH, M.left + 2, y - 4, { width: 62, height: 62, fit: [62, 62] }); } catch { /* logo optional */ }
  }
  const headerX = M.left + 74;
  const headerW = CONTENT_W - 74;
  doc.font('Helvetica').fontSize(7.5).fillColor(GOLD)
    .text(marksheet.university.boardName.toUpperCase(), headerX, y + 1, { width: headerW, align: 'center', characterSpacing: 0.8 });
  doc.font('Helvetica-Bold').fontSize(19).fillColor(MAROON)
    .text(marksheet.university.name.toUpperCase(), headerX, y + 13, { width: headerW, align: 'center' });
  doc.font('Helvetica').fontSize(7.6).fillColor(SLATE)
    .text(marksheet.university.address, headerX, y + 38, { width: headerW, align: 'center' })
    .text(`${marksheet.examDepartment}  •  ${marksheet.university.email}`, headerX, y + 49, { width: headerW, align: 'center' });

  y += 68;
  doc.save().strokeColor(MAROON).lineWidth(1.1).moveTo(M.left, y).lineTo(M.left + CONTENT_W, y).stroke().restore();
  doc.save().strokeColor(GOLD).lineWidth(0.5).moveTo(M.left, y + 3).lineTo(M.left + CONTENT_W, y + 3).stroke().restore();

  y += 12;
  doc.font('Helvetica-Bold').fontSize(12).fillColor(INK)
    .text(marksheet.title, M.left, y, { width: CONTENT_W, align: 'center', characterSpacing: 1.4 });
  y += 16;
  doc.font('Helvetica').fontSize(8).fillColor(SLATE)
    .text(`${marksheet.examSessionName}   •   Academic Year ${marksheet.academicYear}   •   ${marksheet.termLabel}`, M.left, y, { width: CONTENT_W, align: 'center' });

  if (draft) {
    doc.font('Helvetica-Bold').fontSize(8).fillColor('#B45309')
      .text('DRAFT — NOT A VALID MARKSHEET (ADMIN PREVIEW)', M.left, y + 12, { width: CONTENT_W, align: 'center' });
  }

  /* ---------------------------- Student details ---------------------------- */
  y += draft ? 30 : 22;
  const detailRows = [
    [['Student Name', marksheet.student.name], ['Enrollment Number', marksheet.student.enrollmentNo]],
    [["Father's Name", marksheet.student.fatherName || '—'], ["Mother's Name", marksheet.student.motherName || '—']],
    [['Course / Programme', marksheet.courseName], ['Semester / Year', marksheet.termLabel]],
    [['Examination Session', marksheet.examSessionName], ['Study Centre', marksheet.centreName || '—']],
  ];
  const detailRowH = 19;
  const detailH = detailRowH * detailRows.length + 12;
  doc.save().roundedRect(M.left, y, CONTENT_W, detailH, 4).lineWidth(0.8).strokeColor(BORDER).stroke().restore();
  let dy = y + 7;
  detailRows.forEach((row, idx) => {
    const colW = CONTENT_W / 2;
    row.forEach(([label, value], col) => {
      const x = M.left + 12 + col * colW;
      doc.font('Helvetica').fontSize(6.3).fillColor(SLATE).text(label.toUpperCase(), x, dy, { width: colW - 24, characterSpacing: 0.4, lineBreak: false, ellipsis: true });
      doc.font('Helvetica-Bold').fontSize(8.7).fillColor(INK).text(String(value || '—'), x, dy + 7, { width: colW - 24, lineBreak: false, ellipsis: true });
    });
    dy += detailRowH;
    if (idx < detailRows.length - 1) {
      doc.save().strokeColor('#EFE6D6').lineWidth(0.5)
        .moveTo(M.left + 8, dy - 4.5).lineTo(M.left + CONTENT_W - 8, dy - 4.5).stroke().restore();
    }
  });

  /* ------------------------------ Marks table ------------------------------ */
  y += detailH + 14;
  const columns = [
    { label: 'S.No.', width: 26, align: 'center' },
    { label: 'Subject Code', width: 62, align: 'left' },
    { label: 'Subject Name', width: 168, align: 'left' },
    { label: 'Max', width: 32, align: 'center' },
    { label: 'Min', width: 32, align: 'center' },
    { label: 'Internal', width: 48, align: 'center' },
    { label: 'External', width: 48, align: 'center' },
    { label: 'Total', width: 38, align: 'center' },
    { label: 'Grade', width: 34, align: 'center' },
    { label: 'Status', width: 50, align: 'center' },
  ];
  const scale = CONTENT_W / columns.reduce((n, c) => n + c.width, 0);
  columns.forEach((c) => { c.width *= scale; });

  const drawHeader = (top) => {
    doc.save().rect(M.left, top, CONTENT_W, 22).fill(MAROON).restore();
    let x = M.left;
    doc.font('Helvetica-Bold').fontSize(7).fillColor('#FFFFFF');
    columns.forEach((col) => {
      doc.text(col.label, x + 3, top + 7.5, { width: col.width - 6, align: col.align });
      x += col.width;
    });
    return top + 22;
  };

  y = drawHeader(y);
  const rows = marksheet.subjects || [];
  const rowH = 19;
  rows.forEach((s, index) => {
    if (y + rowH > PAGE.height - 250) {
      doc.addPage();
      drawPageFrame(doc);
      y = 60;
      y = drawHeader(y);
    }
    if (index % 2 === 0) doc.save().rect(M.left, y, CONTENT_W, rowH).fill(CREAM).restore();
    const values = [
      index + 1, s.subjectCode, s.subjectName, s.maxMarks, s.minMarks,
      splitCell(s.internalMarks), splitCell(s.externalMarks), subjectCell(s), s.grade || '—', s.status,
    ];
    let x = M.left;
    doc.font('Helvetica').fontSize(7.6).fillColor(INK);
    values.forEach((value, i) => {
      const bold = i === 7 || i === 2;
      doc.font(bold ? 'Helvetica-Bold' : 'Helvetica');
      doc.text(String(value ?? '—'), x + 3, y + 6, {
        width: columns[i].width - 6, align: columns[i].align, lineBreak: false, ellipsis: true,
      });
      x += columns[i].width;
    });
    doc.save().strokeColor('#EFE6D6').lineWidth(0.5).moveTo(M.left, y + rowH).lineTo(M.left + CONTENT_W, y + rowH).stroke().restore();
    y += rowH;
  });

  if (!rows.length) {
    doc.font('Helvetica-Oblique').fontSize(8).fillColor(SLATE)
      .text('No subject rows recorded.', M.left, y + 8, { width: CONTENT_W, align: 'center' });
    y += 26;
  }

  /* ---------------------------- Result summary ---------------------------- */
  y += 14;
  const summaryBoxW = CONTENT_W * 0.5;
  const summaryRows = [
    ['Total Maximum Marks', marksheet.summary.totalMax],
    ['Total Marks Obtained', marksheet.summary.totalObtained],
    ['Percentage', `${Number(marksheet.summary.percentage || 0).toFixed(2)}%`],
    ['Overall Grade', marksheet.summary.grade || '—'],
    ['Division', marksheet.summary.division || '—'],
    ['Result', marksheet.summary.status],
  ];
  const summaryRowH = 16;
  const summaryH = 24 + summaryRowH * summaryRows.length + 4;
  doc.save().roundedRect(M.left, y, summaryBoxW, summaryH, 4).lineWidth(0.8).strokeColor(BORDER).stroke().restore();
  doc.save().rect(M.left + 0.5, y + 0.5, summaryBoxW - 1, 17).fill('#F3EADA').restore();
  doc.font('Helvetica-Bold').fontSize(7.5).fillColor(MAROON)
    .text('FINAL RESULT', M.left + 10, y + 6, { width: summaryBoxW - 20 });
  let sy = y + 25;
  summaryRows.forEach(([label, value]) => {
    doc.font('Helvetica').fontSize(8).fillColor(SLATE).text(label, M.left + 10, sy, { width: summaryBoxW - 120, lineBreak: false });
    doc.font('Helvetica-Bold').fontSize(8.5).fillColor(INK)
      .text(String(value ?? '—'), M.left + summaryBoxW - 110, sy - 0.5, { width: 96, align: 'right', lineBreak: false });
    sy += summaryRowH;
  });

  // Verification block
  const verifyX = M.left + summaryBoxW + 12;
  const verifyW = CONTENT_W - summaryBoxW - 12;
  doc.save().roundedRect(verifyX, y, verifyW, summaryH, 4).lineWidth(0.8).strokeColor(BORDER).stroke().restore();
  doc.save().rect(verifyX + 0.5, y + 0.5, verifyW - 1, 17).fill('#F3EADA').restore();
  doc.font('Helvetica-Bold').fontSize(7.5).fillColor(MAROON)
    .text('VERIFICATION', verifyX + 10, y + 6, { width: verifyW - 20 });

  // Marksheet number spans the full width so the long reference never collides with the QR block.
  doc.font('Helvetica').fontSize(6.2).fillColor(SLATE).text('MARKSHEET NO.', verifyX + 10, y + 23, { lineBreak: false });
  doc.font('Helvetica-Bold').fontSize(6.9).fillColor(INK)
    .text(String(marksheet.verification.marksheetNumber || '—'), verifyX + 10, y + 30, { width: verifyW - 20, height: 16, ellipsis: true });

  const qrSize = 56;
  const qrX = verifyX + verifyW - qrSize - 9;
  const qrY = y + 50;
  if (marksheet.verification.qrDataUrl) {
    try {
      const base64 = marksheet.verification.qrDataUrl.split(',')[1];
      doc.image(Buffer.from(base64, 'base64'), qrX, qrY, { width: qrSize, height: qrSize });
    } catch { /* qr optional */ }
  }
  const textW = verifyW - qrSize - 26;
  let vy = y + 52;
  [['Verification ID', marksheet.verification.verificationId || '—']].forEach(([label, value]) => {
    doc.font('Helvetica').fontSize(6.2).fillColor(SLATE).text(label.toUpperCase(), verifyX + 10, vy, { lineBreak: false });
    doc.font('Helvetica-Bold').fontSize(7.2).fillColor(INK).text(String(value), verifyX + 10, vy + 7, { width: textW, lineBreak: false, ellipsis: true });
    vy += 22;
  });
  doc.font('Helvetica').fontSize(6.2).fillColor(SLATE).text('VERSION', verifyX + 10, vy, { lineBreak: false });
  doc.font('Helvetica-Bold').fontSize(7.2).fillColor(INK).text(`V${marksheet.verification.version || 1}`, verifyX + 10, vy + 7, { lineBreak: false });
  doc.font('Helvetica').fontSize(6.2).fillColor(SLATE).text('ISSUE DATE', verifyX + 10 + textW / 2, vy, { lineBreak: false });
  doc.font('Helvetica-Bold').fontSize(7.2).fillColor(INK).text(fmtDate(marksheet.verification.issueDate), verifyX + 10 + textW / 2, vy + 7, { lineBreak: false });
  doc.font('Helvetica').fontSize(5.6).fillColor(SLATE)
    .text('Scan to verify online', qrX - 4, qrY + qrSize + 3, { width: qrSize + 8, align: 'center' });

  /* ------------------------------ Signatures ------------------------------ */
  y += summaryH + 30;
  const signW = 140;
  const signY = Math.min(y + 18, PAGE.height - 118);
  doc.save().strokeColor(SLATE).lineWidth(0.7)
    .moveTo(M.left + 24, signY).lineTo(M.left + 24 + signW, signY).stroke()
    .moveTo(M.left + CONTENT_W - 24 - signW, signY).lineTo(M.left + CONTENT_W - 24, signY).stroke().restore();
  doc.font('Helvetica-Bold').fontSize(7.6).fillColor(INK)
    .text('Controller of Examinations', M.left + 24, signY + 5, { width: signW, align: 'center' })
    .text('Registrar / Authorised Signatory', M.left + CONTENT_W - 24 - signW, signY + 5, { width: signW, align: 'center' });
  doc.font('Helvetica').fontSize(6.2).fillColor(SLATE)
    .text(`${marksheet.university.name} — Examination Department`, M.left + 24, signY + 15, { width: signW, align: 'center' })
    .text('Seal of the University', M.left + CONTENT_W - 24 - signW, signY + 15, { width: signW, align: 'center' });

  /* -------------------------------- Footer -------------------------------- */
  const footerY = PAGE.height - 62;
  doc.save().strokeColor(BORDER).lineWidth(0.5).moveTo(M.left, footerY).lineTo(M.left + CONTENT_W, footerY).stroke().restore();
  doc.font('Helvetica').fontSize(6.3).fillColor(SLATE)
    .text(
      `This is a computer-generated statement of marks. Verify authenticity at ${config.clientUrl}/verify-result using the Verification ID above. `
      + 'Grades are awarded on the overall percentage as per the University grading scale.',
      M.left, footerY + 6, { width: CONTENT_W - 120, align: 'left' }
    );
  doc.font('Helvetica-Bold').fontSize(6.3).fillColor(MAROON)
    .text(`Marksheet ${marksheet.verification.marksheetNumber || ''}`, M.left + CONTENT_W - 116, footerY + 6, { width: 116, align: 'right' });

  if (draft) {
    doc.save();
    doc.rotate(-30, { origin: [PAGE.width / 2, PAGE.height / 2] });
    doc.font('Helvetica-Bold').fontSize(64).fillColor('#6E1423').opacity(0.08)
      .text('DRAFT', 0, PAGE.height / 2 - 40, { width: PAGE.width, align: 'center' });
    doc.restore();
  }

  doc.end();
  return done;
}

function drawPageFrame(doc) {
  doc.save().lineWidth(1.2).strokeColor(MAROON)
    .rect(22, 22, PAGE.width - 44, PAGE.height - 44).stroke().restore();
  doc.save().lineWidth(0.5).strokeColor(GOLD)
    .rect(28, 28, PAGE.width - 56, PAGE.height - 56).stroke().restore();
}

/** Accepts a raw Result document (legacy callers) and builds the shared DTO. */
async function normalizeLegacy(result) {
  const { buildMarksheetData } = await import('./resultService.js');
  return buildMarksheetData(result);
}

/** Generic tabular report PDF used by admin examination reports. */
export async function generateReportPDF({ title, subtitle, columns, rows, summary = [] }) {
  const doc = new PDFDocument({ size: 'A4', margin: 36, layout: columns.length > 6 ? 'landscape' : 'portrait' });
  const chunks = [];
  const done = new Promise((resolve, reject) => {
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });

  const pageWidth = doc.page.width - 72;
  doc.font('Helvetica-Bold').fontSize(15).fillColor(MAROON).text('WBBVET UNIVERSITY', { align: 'center' });
  doc.font('Helvetica').fontSize(8).fillColor(SLATE)
    .text('West Bengal Board of Vocational Education & Training', { align: 'center' })
    .text(title, { align: 'center' });
  if (subtitle) doc.fontSize(7.5).text(subtitle, { align: 'center' });
  doc.moveDown(0.8);

  if (summary.length) {
    doc.font('Helvetica-Bold').fontSize(9).fillColor(INK).text('Summary', { underline: false });
    doc.font('Helvetica').fontSize(8.5);
    summary.forEach((item) => doc.text(`${item.label}: ${item.value}`));
    doc.moveDown(0.6);
  }

  const colWidth = pageWidth / columns.length;
  let y = doc.y;
  const drawHeader = () => {
    doc.save().rect(36, y, pageWidth, 20).fill(MAROON).restore();
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#FFFFFF');
    columns.forEach((col, i) => doc.text(col, 40 + i * colWidth, y + 6, { width: colWidth - 6, ellipsis: true }));
    y += 20;
  };
  drawHeader();

  doc.font('Helvetica').fontSize(7.5);
  rows.forEach((row, idx) => {
    if (y > doc.page.height - 60) {
      doc.addPage();
      y = 40;
      drawHeader();
      doc.font('Helvetica').fontSize(7.5);
    }
    if (idx % 2 === 0) doc.save().rect(36, y, pageWidth, 17).fill(CREAM).restore();
    doc.fillColor(INK);
    row.forEach((cell, i) => doc.text(String(cell ?? ''), 40 + i * colWidth, y + 5, { width: colWidth - 6, lineBreak: false, ellipsis: true }));
    y += 17;
  });

  doc.fontSize(6.5).fillColor(SLATE)
    .text(`Generated ${new Date().toLocaleString('en-GB')} • ${rows.length} row(s)`, 36, doc.page.height - 30);
  doc.end();
  return done;
}

export default { generateMarksheetPDF, generateReportPDF };
