import ExcelJS from 'exceljs';

const cleanHeader = (value) =>
  String(value || '')
    .replace(/\uFEFF/g, '')
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .toLowerCase();

const HEADER_ALIASES = {
  enrollmentno: ['enrollment no', 'enrollment number', 'enrollmentno', 'enrolment no', 'enrolment number', 'enrollment'],
  fullname: ['full name', 'student name', 'name', 'student'],
  fathername: ['father name', 'fathers name', "father's name", 'father s name', 'father'],
  mothername: ['mother name', 'mothers name', "mother's name", 'mother s name', 'mother'],
  dob: ['date of birth', 'dob', 'birth date'],
  gender: ['gender', 'sex'],
  email: ['email', 'email address', 'e mail'],
  mobile: ['mobile', 'mobile number', 'phone', 'contact', 'phone number'],
  address: ['address', 'full address'],
  city: ['city', 'town'],
  district: ['district'],
  state: ['state'],
  pincode: ['pincode', 'pin code', 'postal code', 'zip'],
  coursecode: ['course code', 'coursecode', 'course'],
  centrecode: ['centre code', 'center code', 'centrecode', 'centercode', 'study centre', 'study center'],
  session: ['admission session', 'session', 'admission year', 'batch'],
  admissiondate: ['admission date', 'date of admission'],
  status: ['status', 'student status'],
  examsessioncode: ['exam session code', 'examination session code', 'session code', 'exam session'],
  term: ['term', 'semester', 'year', 'sem', 'semester year'],
  subjectcode: ['subject code', 'paper code', 'subjectcode'],
  subjectname: ['subject name', 'paper name'],
  maxmarks: ['max marks', 'maximum marks', 'max'],
  minmarks: ['min marks', 'minimum marks', 'pass marks', 'min'],
  internalmax: ['internal max', 'internal maximum'],
  externalmax: ['external max', 'external maximum'],
  internalmarks: ['internal marks', 'internal', 'internal obtained'],
  externalmarks: ['external marks', 'external', 'external obtained'],
  obtainedmarks: ['obtained marks', 'marks obtained', 'obtained', 'total obtained'],
  absent: ['absent', 'is absent'],
  withheld: ['withheld', 'is withheld'],
  note: ['note', 'remarks'],
};

const truthy = (value) => {
  if (value === true || value === 1) return true;
  const v = String(value ?? '').trim().toLowerCase();
  return ['y', 'yes', 'true', '1', 'a', 'absent'].includes(v);
};

// Headers like "Date of Birth (YYYY-MM-DD)" clean to "date of birth yyyy mm dd", so match by prefix too.
const PREFIX_ALIASES = {
  dob: ['date of birth', 'dob'],
  admissiondate: ['admission date', 'date of admission'],
  absent: ['absent'],
  withheld: ['withheld'],
};

const unwrapCell = (value) => {
  if (value && typeof value === 'object') {
    if (value.text) return value.text;
    if (value.result !== undefined) return value.result;
    if (value.richText) return value.richText.map((t) => t.text).join('');
  }
  return value;
};

const valueOf = (row, key) => {
  const aliases = HEADER_ALIASES[key] || [];
  const prefixes = PREFIX_ALIASES[key] || [];
  for (const [header, value] of Object.entries(row)) {
    const cleaned = cleanHeader(header);
    const matches = aliases.includes(cleaned)
      || prefixes.some((p) => cleaned === p || cleaned.startsWith(`${p} `));
    if (matches) return unwrapCell(value);
  }
  return undefined;
};

export async function readSpreadsheet(buffer, filename = '') {
  const ext = String(filename).toLowerCase().split('.').pop();
  const workbook = new ExcelJS.Workbook();
  if (ext === 'csv' || ext === 'txt') {
    const { Readable } = await import('node:stream');
    const stream = Readable.from(buffer.toString('utf8').replace(/^\uFEFF/, ''));
    await workbook.csv.read(stream);
  } else {
    await workbook.xlsx.load(buffer);
  }
  const sheet = workbook.worksheets[0];
  if (!sheet) return [];
  const headers = [];
  sheet.getRow(1).eachCell((cell, col) => { headers[col] = String(cell.value ?? '').trim(); });
  const rows = [];
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const obj = {};
    let hasValue = false;
    headers.forEach((header, col) => {
      if (!header) return;
      const raw = row.getCell(col).value;
      let value = raw;
      if (value && typeof value === 'object') {
        if (value.text) value = value.text;
        else if (value.result !== undefined) value = value.result;
        else if (value.richText) value = value.richText.map((t) => t.text).join('');
        else if (value instanceof Date) value = value;
      }
      obj[header] = value ?? '';
      if (value !== '' && value !== null && value !== undefined) hasValue = true;
    });
    if (hasValue) rows.push({ ...obj, __row: rowNumber });
  });
  return rows;
}

export function normalizeStudentRow(row) {
  return {
    enrollmentNo: String(valueOf(row, 'enrollmentno') ?? '').trim().toUpperCase(),
    fullName: String(valueOf(row, 'fullname') ?? '').trim(),
    fatherName: String(valueOf(row, 'fathername') ?? '').trim(),
    motherName: String(valueOf(row, 'mothername') ?? '').trim(),
    dob: valueOf(row, 'dob'),
    gender: String(valueOf(row, 'gender') ?? '').trim(),
    email: String(valueOf(row, 'email') ?? '').trim().toLowerCase(),
    mobile: String(valueOf(row, 'mobile') ?? '').trim(),
    address: String(valueOf(row, 'address') ?? '').trim(),
    city: String(valueOf(row, 'city') ?? '').trim(),
    district: String(valueOf(row, 'district') ?? '').trim(),
    state: String(valueOf(row, 'state') ?? 'West Bengal').trim() || 'West Bengal',
    pincode: String(valueOf(row, 'pincode') ?? '').trim(),
    courseCode: String(valueOf(row, 'coursecode') ?? '').trim().toUpperCase(),
    centreCode: String(valueOf(row, 'centrecode') ?? '').trim().toUpperCase(),
    session: String(valueOf(row, 'session') ?? '').trim(),
    admissionDate: valueOf(row, 'admissiondate'),
    status: String(valueOf(row, 'status') ?? 'active').trim().toLowerCase(),
    __row: row.__row,
  };
}

export function normalizeResultRow(row) {
  return {
    enrollmentNo: String(valueOf(row, 'enrollmentno') ?? '').trim().toUpperCase(),
    examSessionCode: String(valueOf(row, 'examsessioncode') ?? '').trim().toUpperCase(),
    term: valueOf(row, 'term'),
    subjectCode: String(valueOf(row, 'subjectcode') ?? '').trim().toUpperCase(),
    subjectName: String(valueOf(row, 'subjectname') ?? '').trim(),
    maxMarks: valueOf(row, 'maxmarks'),
    minMarks: valueOf(row, 'minmarks'),
    internalMax: valueOf(row, 'internalmax'),
    externalMax: valueOf(row, 'externalmax'),
    internalMarks: valueOf(row, 'internalmarks'),
    externalMarks: valueOf(row, 'externalmarks'),
    obtainedMarks: valueOf(row, 'obtainedmarks'),
    absent: truthy(valueOf(row, 'absent')),
    withheld: truthy(valueOf(row, 'withheld')),
    note: String(valueOf(row, 'note') ?? ''),
    __row: row.__row,
  };
}

function styleSheet(sheet) {
  const header = sheet.getRow(1);
  header.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
  header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF6E1423' } };
  header.alignment = { vertical: 'middle', horizontal: 'left' };
  header.height = 22;
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: sheet.columnCount } };
  sheet.columns.forEach((col) => { col.width = Math.max(14, Math.min(34, (col.header?.length || 14) + 4)); });
}

export async function buildWorkbook({ sheets }) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'WBBVET University';
  workbook.created = new Date();
  sheets.forEach(({ name, columns, rows }) => {
    const sheet = workbook.addWorksheet(name.slice(0, 31));
    sheet.columns = columns.map((c) => ({ header: c.header, key: c.key, width: c.width || 18 }));
    rows.forEach((row) => sheet.addRow(row));
    styleSheet(sheet);
    if (rows.length === 0) sheet.addRow(['No records found']);
  });
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

export async function studentImportTemplate() {
  return buildWorkbook({
    sheets: [{
      name: 'Students',
      columns: [
        { header: 'Enrollment No', key: 'enrollmentNo' }, { header: 'Full Name', key: 'fullName' },
        { header: "Father's Name", key: 'fatherName' }, { header: "Mother's Name", key: 'motherName' },
        { header: 'Date of Birth (YYYY-MM-DD)', key: 'dob' }, { header: 'Gender', key: 'gender' },
        { header: 'Email', key: 'email' }, { header: 'Mobile', key: 'mobile' },
        { header: 'Address', key: 'address' }, { header: 'City', key: 'city' },
        { header: 'District', key: 'district' }, { header: 'State', key: 'state' },
        { header: 'Pincode', key: 'pincode' }, { header: 'Course Code', key: 'courseCode' },
        { header: 'Centre Code', key: 'centreCode' }, { header: 'Admission Session', key: 'session' },
        { header: 'Admission Date (YYYY-MM-DD)', key: 'admissionDate' }, { header: 'Status', key: 'status' },
      ],
      rows: [{
        enrollmentNo: 'WBB2026001', fullName: 'Sample Student', fatherName: 'Father Name',
        motherName: 'Mother Name', dob: '2004-05-14', gender: 'Female', email: 'student@example.com',
        mobile: '9876543210', address: 'Village / Post', city: 'Baharampur', district: 'Murshidabad',
        state: 'West Bengal', pincode: '742101', courseCode: 'DIT100', centreCode: 'CTR001',
        session: 'July 2026', admissionDate: '2026-07-01', status: 'active',
      }],
    }],
  });
}

export async function resultImportTemplate() {
  return buildWorkbook({
    sheets: [{
      name: 'Results',
      columns: [
        { header: 'Enrollment No', key: 'enrollmentNo' }, { header: 'Exam Session Code', key: 'examSessionCode' },
        { header: 'Term', key: 'term' }, { header: 'Subject Code', key: 'subjectCode' },
        { header: 'Subject Name', key: 'subjectName' }, { header: 'Max Marks', key: 'maxMarks' },
        { header: 'Min Marks', key: 'minMarks' }, { header: 'Internal Max', key: 'internalMax' },
        { header: 'External Max', key: 'externalMax' }, { header: 'Internal Marks', key: 'internalMarks' },
        { header: 'External Marks', key: 'externalMarks' }, { header: 'Obtained Marks', key: 'obtainedMarks' },
        { header: 'Absent (Y/N)', key: 'absent' }, { header: 'Withheld (Y/N)', key: 'withheld' },
        { header: 'Remarks', key: 'note' },
      ],
      rows: [{
        enrollmentNo: 'WBB2026001', examSessionCode: 'DEC2026', term: 1, subjectCode: 'DIT101',
        subjectName: 'Computer Fundamentals', maxMarks: 100, minMarks: 33, internalMax: 20,
        externalMax: 80, internalMarks: 17, externalMarks: 63, obtainedMarks: '', absent: 'N', withheld: 'N',
        note: '',
      }],
    }],
  });
}

/**
 * Pre-filled marks-entry template for a class: one row per student × subject,
 * with the approved maximum / minimum marks already filled in. The admin only
 * fills the Internal / External (or Obtained) marks columns from the approved
 * examination records.
 */
export async function resultEntryTemplate({ sessionCode, term, students, subjects }) {
  const rows = [];
  for (const student of students) {
    for (const subject of subjects) {
      rows.push({
        enrollmentNo: student.enrollmentNo,
        examSessionCode: sessionCode,
        term,
        subjectCode: subject.code,
        subjectName: subject.name,
        maxMarks: subject.maxMarks,
        minMarks: subject.minMarks,
        internalMax: subject.internalMax || 0,
        externalMax: subject.externalMax || 0,
        internalMarks: '',
        externalMarks: '',
        obtainedMarks: '',
        absent: 'N',
        withheld: 'N',
        note: '',
      });
    }
  }
  return buildWorkbook({
    sheets: [{
      name: 'Results',
      columns: [
        { header: 'Enrollment No', key: 'enrollmentNo' },
        { header: 'Exam Session Code', key: 'examSessionCode' },
        { header: 'Term', key: 'term' },
        { header: 'Subject Code', key: 'subjectCode' },
        { header: 'Subject Name', key: 'subjectName' },
        { header: 'Max Marks', key: 'maxMarks' },
        { header: 'Min Marks', key: 'minMarks' },
        { header: 'Internal Max', key: 'internalMax' },
        { header: 'External Max', key: 'externalMax' },
        { header: 'Internal Marks', key: 'internalMarks' },
        { header: 'External Marks', key: 'externalMarks' },
        { header: 'Obtained Marks', key: 'obtainedMarks' },
        { header: 'Absent (Y/N)', key: 'absent' },
        { header: 'Withheld (Y/N)', key: 'withheld' },
        { header: 'Remarks', key: 'note' },
      ],
      rows: rows.length ? rows : [{
        enrollmentNo: 'WBB2026001', examSessionCode: sessionCode || 'DEC2026', term: term || 1,
        subjectCode: 'DIT101', subjectName: 'Computer Fundamentals', maxMarks: 100, minMarks: 33,
        internalMax: 20, externalMax: 80, internalMarks: '', externalMarks: '', obtainedMarks: '',
        absent: 'N', withheld: 'N', note: '',
      }],
    }],
  });
}

export const EXPORT_COLUMNS = {
  students: [
    { header: 'Enrollment No', key: 'enrollmentNo', width: 18 },
    { header: 'Full Name', key: 'fullName', width: 26 },
    { header: "Father's Name", key: 'fatherName', width: 24 },
    { header: "Mother's Name", key: 'motherName', width: 24 },
    { header: 'Date of Birth', key: 'dob', width: 16 },
    { header: 'Gender', key: 'gender', width: 12 },
    { header: 'Email', key: 'email', width: 28 },
    { header: 'Mobile', key: 'mobile', width: 16 },
    { header: 'Course', key: 'course', width: 28 },
    { header: 'Study Centre', key: 'centre', width: 28 },
    { header: 'Admission Session', key: 'session', width: 18 },
    { header: 'Admission Date', key: 'admissionDate', width: 16 },
    { header: 'Status', key: 'status', width: 12 },
  ],
  results: [
    { header: 'Enrollment No', key: 'enrollmentNo', width: 18 },
    { header: 'Student Name', key: 'studentName', width: 26 },
    { header: 'Course', key: 'courseName', width: 28 },
    { header: 'Centre', key: 'centreName', width: 28 },
    { header: 'Exam Session', key: 'examSessionName', width: 22 },
    { header: 'Term', key: 'term', width: 10 },
    { header: 'Subjects', key: 'subjectCount', width: 10 },
    { header: 'Total Max', key: 'totalMax', width: 12 },
    { header: 'Total Obtained', key: 'totalObtained', width: 14 },
    { header: 'Percentage', key: 'percentage', width: 12 },
    { header: 'Grade', key: 'grade', width: 10 },
    { header: 'Status', key: 'status', width: 12 },
    { header: 'Published', key: 'isPublished', width: 12 },
    { header: 'Verification ID', key: 'verificationId', width: 24 },
  ],
};

export default {
  readSpreadsheet, normalizeStudentRow, normalizeResultRow, buildWorkbook,
  studentImportTemplate, resultImportTemplate, resultEntryTemplate, EXPORT_COLUMNS,
};
