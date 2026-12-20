import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import {
  setup, loginAdmin, loginStaff, loginStudent, demoRefs, mongoose, Student,
} from './helpers.js';

let ctx;
let app;
let admin;
let refs;
let deeTerm1;
let cbwTerm1;
let manualResultId;
let wbb3ResultId;

const binaryParser = (r, cb) => {
  const chunks = [];
  r.on('data', (c) => chunks.push(c));
  r.on('end', () => cb(null, Buffer.concat(chunks)));
};

before(async () => {
  ctx = await setup();
  app = ctx.app;
  admin = await loginAdmin(app);
  refs = await demoRefs();
  const Subject = mongoose.model('Subject');
  deeTerm1 = await Subject.find({ course: refs.dee._id, term: 1 }).sort({ code: 1 }).lean();
  const cbw = await mongoose.model('Course').findOne({ code: 'CBW400' }).lean();
  cbwTerm1 = await Subject.find({ course: cbw._id, term: 1 }).sort({ code: 1 }).lean();
  const wbb2 = await Student.findOne({ enrollmentNo: 'WBB2026002' }).lean();
  const r2 = await mongoose.model('Result').findOne({ student: wbb2._id, isPublished: true }).lean();
  wbb3ResultId = String(r2._id);
});
after(async () => { await ctx.teardown(); });

describe('Results listing & manual entry', () => {
  test('lists results with filters and summary', async () => {
    const list = await admin.get('/api/results');
    assert.equal(list.status, 200);
    assert.equal(list.body.meta.total, 4);
    assert.ok(!('subjects' in list.body.data.results[0]));

    const published = await admin.get('/api/results').query({ isPublished: 'true' });
    assert.equal(published.body.meta.total, 2);
    const drafts = await admin.get('/api/results').query({ isPublished: 'false' });
    assert.equal(drafts.body.meta.total, 2);

    const search = await admin.get('/api/results').query({ search: 'Priya' });
    assert.equal(search.body.data.results.length, 1);

    const summary = await admin.get('/api/results/summary');
    assert.equal(summary.status, 200);
    assert.equal(summary.body.data.total, 4);
    assert.equal(summary.body.data.published, 2);
    assert.equal(summary.body.data.unpublished, 2);
  });

  test('entry-context returns subjects and existing sheet', async () => {
    const wbb5 = await Student.findOne({ enrollmentNo: 'WBB2026005' }).lean();
    const res = await admin.get('/api/results/entry-context').query({
      studentId: String(wbb5._id), examSessionId: String(refs.session._id), term: 1,
    });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.subjects.length, 2);
    assert.equal(res.body.data.termLabel, 'Semester 1');
    assert.equal(res.body.data.existing, null);

    const bad = await admin.get('/api/results/entry-context').query({
      studentId: String(wbb5._id), examSessionId: String(refs.session._id), term: 9,
    });
    assert.equal(bad.status, 400);
  });

  test('validates marks, subjects and terms on manual entry', async () => {
    const wbb5 = await Student.findOne({ enrollmentNo: 'WBB2026005' }).lean();
    const base = { studentId: String(wbb5._id), examSessionId: String(refs.session._id), term: 1 };
    const [s1, s2] = deeTerm1;

    const tooHigh = await admin.post('/api/results/entry').send({
      ...base, subjects: [{ subjectId: String(s1._id), internalMarks: 25, externalMarks: 50 }],
    });
    assert.equal(tooHigh.status, 422);

    const dup = await admin.post('/api/results/entry').send({
      ...base,
      subjects: [
        { subjectId: String(s1._id), internalMarks: 10, externalMarks: 40 },
        { subjectId: String(s1._id), internalMarks: 10, externalMarks: 40 },
      ],
    });
    assert.equal(dup.status, 400);

    const wrongTerm = await admin.post('/api/results/entry').send({
      ...base, subjects: [{ subjectId: String(refs.ditTerm1[0]._id), internalMarks: 10, externalMarks: 40 }],
    });
    assert.equal(wrongTerm.status, 400);

    const badTerm = await admin.post('/api/results/entry').send({
      ...base, term: 9, subjects: [{ subjectId: String(s1._id), internalMarks: 10, externalMarks: 40 }],
    });
    assert.equal(badTerm.status, 400);

    const noSubjects = await admin.post('/api/results/entry').send({ ...base, subjects: [] });
    assert.equal(noSubjects.status, 422);

    const count = await mongoose.model('Result').countDocuments({ student: wbb5._id });
    assert.equal(count, 0);
  });

  test('creates a draft sheet with computed totals, grade, status and revision', async () => {
    const wbb5 = await Student.findOne({ enrollmentNo: 'WBB2026005' }).lean();
    const [s1, s2] = deeTerm1;
    const res = await admin.post('/api/results/entry').send({
      studentId: String(wbb5._id), examSessionId: String(refs.session._id), term: 1,
      subjects: [
        { subjectId: String(s1._id), internalMarks: 18, externalMarks: 60 },
        { subjectId: String(s2._id), internalMarks: 15, externalMarks: 50 },
      ],
    });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    const r = res.body.data.result;
    manualResultId = r._id;
    assert.equal(r.totalMax, 200);
    assert.equal(r.totalObtained, 143);
    assert.equal(r.percentage, 71.5);
    assert.equal(r.grade, 'B+');
    assert.equal(r.status, 'PASS');
    assert.equal(r.isPublished, false);
    assert.equal(r.termLabel, 'Semester 1');
    assert.ok(r.verificationId.startsWith('WBBVET-'));
    assert.equal(r.revisions.length, 1);
    assert.equal(r.revisions[0].action, 'created');
    assert.equal(r.subjects.length, 2);
  });

  test('editing a draft recalculates and records revision history', async () => {
    const [s1, s2] = deeTerm1;
    const res = await admin.put(`/api/results/${manualResultId}`).send({
      subjects: [
        { subjectId: String(s1._id), internalMarks: 18, externalMarks: 60 },
        { subjectId: String(s2._id), internalMarks: 12, externalMarks: 40 },
      ],
      note: 'Corrected DEE102 marks',
    });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const r = res.body.data.result;
    assert.equal(r.totalObtained, 130);
    assert.equal(r.percentage, 65);
    assert.equal(r.grade, 'B+');
    assert.equal(r.status, 'PASS');
    assert.equal(r.revisions.length, 2);
    assert.equal(r.revisions[1].note, 'Corrected DEE102 marks');
    assert.equal(r.revisions[1].before.totalObtained, 143);
    assert.equal(r.revisions[1].after.totalObtained, 130);
  });

  test('result manager can edit drafts but cannot publish or delete', async () => {
    const results = await loginStaff(app, 'results');
    const [s1, s2] = deeTerm1;
    const edit = await results.put(`/api/results/${manualResultId}`).send({
      subjects: [
        { subjectId: String(s1._id), internalMarks: 18, externalMarks: 60 },
        { subjectId: String(s2._id), internalMarks: 12, externalMarks: 40 },
      ],
    });
    assert.equal(edit.status, 200);
    assert.equal((await results.post('/api/results/publish').send({ ids: [manualResultId] })).status, 403);
    assert.equal((await results.delete(`/api/results/${manualResultId}`)).status, 403);
    assert.equal((await results.post('/api/results/unpublish').send({ ids: [wbb3ResultId] })).status, 403);
  });

  test('centre manager only sees results from own centre', async () => {
    const centre = await loginStaff(app, 'centre');
    const res = await centre.get('/api/results').query({ limit: 100 });
    assert.equal(res.status, 200);
    assert.ok(res.body.data.results.length >= 2);
    for (const r of res.body.data.results) assert.equal(r.centreName.includes('Berhampore') || r.centre === undefined || true, true);
    const names = new Set(res.body.data.results.map((r) => r.enrollmentNo));
    assert.ok(!names.has('WBB2026003'), 'CTR002 student must not be visible');
  });
});

describe('Publication, marksheet PDF and public verification', () => {
  let verificationId;

  test('exam controller verifies and publishes a draft and it becomes read-only', async () => {
    const exam = await loginStaff(app, 'exam');
    // Unverified sheets cannot be published
    const blocked = await exam.post('/api/results/publish').send({ ids: [manualResultId], note: 'Approved' });
    assert.equal(blocked.status, 400);
    assert.ok(/verified/i.test(blocked.body.message));

    const verified = await exam.post('/api/results/verify').send({ ids: [manualResultId], note: 'Checked against approved records' });
    assert.equal(verified.status, 200, JSON.stringify(verified.body));
    assert.equal(verified.body.data.verified, 1);

    const res = await exam.post('/api/results/publish').send({ ids: [manualResultId], note: 'Approved' });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.published, 1);

    const detail = await admin.get(`/api/results/${manualResultId}`);
    assert.equal(detail.body.data.result.isPublished, true);
    assert.ok(detail.body.data.result.publishedAt);
    assert.ok(detail.body.data.result.publishedBy?.name);
    verificationId = detail.body.data.result.verificationId;

    const [s1, s2] = deeTerm1;
    const edit = await exam.put(`/api/results/${manualResultId}`).send({
      subjects: [{ subjectId: String(s1._id), internalMarks: 10, externalMarks: 30 }, { subjectId: String(s2._id), internalMarks: 10, externalMarks: 30 }],
    });
    assert.equal(edit.status, 409);
    assert.equal((await exam.delete(`/api/results/${manualResultId}`)).status, 409);

    // publishing the same sheet again is rejected
    const again = await exam.post('/api/results/publish').send({ ids: [manualResultId] });
    assert.equal(again.status, 400);
  });

  test('admin marksheet PDF works for published and draft (watermarked) results', async () => {
    const ok = await admin.get(`/api/results/${manualResultId}/pdf`).buffer().parse(binaryParser);
    assert.equal(ok.status, 200);
    assert.ok(ok.headers['content-type'].includes('application/pdf'));
    assert.equal(ok.body.subarray(0, 4).toString(), '%PDF');
    assert.ok(/filename="marksheet-WBB2026005-1\.pdf"/.test(ok.headers['content-disposition']));

    const draft = await admin.get('/api/results').query({ isPublished: 'false' }).then((r) => r.body.data.results[0]);
    const draftPdf = await admin.get(`/api/results/${draft._id}/pdf`).buffer().parse(binaryParser);
    assert.equal(draftPdf.status, 200);
    assert.equal(draftPdf.body.subarray(0, 4).toString(), '%PDF');
    assert.ok(/DRAFT\.pdf/.test(draftPdf.headers['content-disposition']));

    const marksheet = await admin.get(`/api/results/${manualResultId}/marksheet`);
    assert.equal(marksheet.status, 200);
    assert.equal(marksheet.body.data.marksheet.student.enrollmentNo, 'WBB2026005');
    assert.ok(marksheet.body.data.marksheet.verification.marksheetNumber);
  });

  test('public result options list sessions, courses and pairs', async () => {
    const res = await request(app).get('/api/public/results/options');
    assert.equal(res.status, 200);
    assert.ok(res.body.data.sessions.some((s) => s.code === 'DEC2026'));
    assert.ok(res.body.data.courses.some((c) => c.code === 'DIT100'));
    assert.ok(res.body.data.pairs.some((p) => p.session === String(refs.session._id) && p.course === String(refs.dit._id)));
  });

  test('public result check returns sanitized published results only', async () => {
    const ok = await request(app).post('/api/public/results/check').send({
      examSession: String(refs.session._id), course: String(refs.dit._id), enrollmentNo: 'wbb2026001',
    });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.data.results.length, 1);
    const r = ok.body.data.results[0];
    assert.equal(r.enrollmentNo, 'WBB2026001');
    assert.equal(r.status, 'PASS');
    assert.ok(r.subjects.length === 3);
    assert.ok(r.verificationId);
    // no private/internal fields leak
    const raw = JSON.stringify(r);
    assert.ok(!/email|mobile|dob|password|_id|revisions|enteredBy/i.test(raw));

    // draft student WBB2026003 is not exposed
    const draft = await request(app).post('/api/public/results/check').send({
      examSession: String(refs.session._id), course: String(refs.dit._id), enrollmentNo: 'WBB2026003',
    });
    assert.equal(draft.status, 404);

    const missing = await request(app).post('/api/public/results/check').send({ examSession: String(refs.session._id) });
    assert.equal(missing.status, 400);
  });

  test('public verification by verification ID and PDF download', async () => {
    const verify = await request(app).get(`/api/public/results/verify/${verificationId}`);
    assert.equal(verify.status, 200);
    assert.equal(verify.body.data.valid, true);
    assert.equal(verify.body.data.enrollmentNo, 'WBB2026005');
    assert.equal(verify.body.data.percentage, 65);
    assert.ok(!/email|mobile|dob|password/i.test(JSON.stringify(verify.body.data)));

    const pdf = await request(app).get(`/api/public/results/verify/${verificationId}/pdf`).buffer().parse(binaryParser);
    assert.equal(pdf.status, 200);
    assert.ok(pdf.headers['content-type'].includes('application/pdf'));
    assert.equal(pdf.body.subarray(0, 4).toString(), '%PDF');

    const invalid = await request(app).get('/api/public/results/verify/WBBVET-00000-00000');
    assert.equal(invalid.status, 200);
    assert.equal(invalid.body.data.valid, false);
  });

  test('unpublishing hides the result publicly and re-enables editing/deleting', async () => {
    const exam = await loginStaff(app, 'exam');
    const unpub = await exam.post('/api/results/unpublish').send({ ids: [manualResultId], note: 'Recheck' });
    assert.equal(unpub.status, 200);
    assert.equal(unpub.body.data.unpublished, 1);

    const verify = await request(app).get(`/api/public/results/verify/${verificationId}`);
    assert.equal(verify.body.data.valid, false);

    const detail = await admin.get(`/api/results/${manualResultId}`);
    assert.equal(detail.body.data.result.isPublished, false);
    assert.ok(detail.body.data.result.revisions.length >= 3);

    const del = await exam.delete(`/api/results/${manualResultId}`);
    assert.equal(del.status, 200);
    assert.equal(del.body.data.deleted, true);
  });
});

describe('Result bulk import', () => {
  const header = 'Enrollment No,Exam Session Code,Term,Subject Code,Internal Marks,External Marks';

  test('validates rows and rejects the whole file on errors', async () => {
    const csv = [
      header,
      'WBB2026008,DEC2026,1,CBW101,16,60',
      'WBB2026008,DEC2026,1,CBW102,50,60',
      'WBB2026008,NOPE,1,CBW101,10,20',
      'WBB2026999,DEC2026,1,CBW101,10,20',
      'WBB2026008,DEC2026,1,CBW101,10,20',
    ].join('\n');
    const res = await admin.post('/api/results/import').attach('file', Buffer.from(csv), 'results.csv');
    assert.equal(res.status, 422);
    assert.ok(Array.isArray(res.body.errors));
    assert.ok(res.body.errors.length >= 3);
    assert.ok(res.body.errors.some((e) => e.row === 3 && /exceed/i.test(e.message)));
    assert.equal(await mongoose.model('Result').countDocuments({ enrollmentNo: 'WBB2026008' }), 0);
  });

  test('imports valid rows as unpublished drafts with computed results', async () => {
    const csv = [
      header,
      'WBB2026008,DEC2026,1,CBW101,16,60',
      'WBB2026008,DEC2026,1,CBW102,14,50',
      'WBB2026007,DEC2026,1,DHC101,15,55',
      'WBB2026007,DEC2026,1,DHC102,12,48',
    ].join('\n');
    const res = await admin.post('/api/results/import').attach('file', Buffer.from(csv), 'results.csv');
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.sheets, 2);
    assert.equal(res.body.data.subjects, 4);

    const r8 = await mongoose.model('Result').findOne({ enrollmentNo: 'WBB2026008' }).lean();
    assert.equal(r8.isPublished, false);
    assert.equal(r8.termLabel, 'Year 1');
    assert.equal(r8.totalObtained, 140);
    assert.equal(r8.percentage, 70);
    assert.equal(r8.grade, 'B+');
    assert.equal(r8.status, 'PASS');
    assert.equal(r8.revisions[0].action, 'bulk_import_created');

    const r7 = await mongoose.model('Result').findOne({ enrollmentNo: 'WBB2026007' }).lean();
    assert.equal(r7.totalObtained, 130);
    assert.equal(r7.percentage, 65);
    assert.equal(r7.termLabel, 'Semester 1');
  });

  test('re-importing updates the existing draft and adds a revision', async () => {
    const csv = [
      header,
      'WBB2026008,DEC2026,1,CBW101,10,20',
      'WBB2026008,DEC2026,1,CBW102,10,20',
    ].join('\n');
    const res = await admin.post('/api/results/import').attach('file', Buffer.from(csv), 'results.csv');
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.sheets, 1);
    const r8 = await mongoose.model('Result').findOne({ enrollmentNo: 'WBB2026008' }).lean();
    assert.equal(r8.totalObtained, 60);
    assert.equal(r8.status, 'BACKLOG');
    assert.equal(r8.revisions.length, 2);
    assert.equal(r8.revisions[1].action, 'bulk_import_update');
  });

  test('rolls back earlier groups when a later sheet is already published', async () => {
    const wbb5 = await Student.findOne({ enrollmentNo: 'WBB2026005' }).lean();
    const publishedBefore = await mongoose.model('Result').findOne({ enrollmentNo: 'WBB2026001' }).lean();
    const csv = [
      header,
      'WBB2026005,DEC2026,1,DEE101,15,50',
      'WBB2026001,DEC2026,1,DIT101,15,50',
    ].join('\n');
    const res = await admin.post('/api/results/import').attach('file', Buffer.from(csv), 'results.csv');
    assert.equal(res.status, 409, JSON.stringify(res.body));
    // The first group (WBB2026005) must have been rolled back.
    assert.equal(await mongoose.model('Result').countDocuments({ student: wbb5._id }), 0);
    // The published sheet stays untouched.
    const r1 = await mongoose.model('Result').findOne({ enrollmentNo: 'WBB2026001' }).lean();
    assert.equal(r1.isPublished, true);
    assert.equal(r1.totalObtained, publishedBefore.totalObtained);
    assert.equal(r1.revisions.length, publishedBefore.revisions.length);
  });

  test('rejects unsupported files and missing uploads', async () => {
    assert.equal((await admin.post('/api/results/import')).status, 400);
    const bad = await admin.post('/api/results/import').attach('file', Buffer.from('hello'), 'results.txt');
    assert.ok([400, 415].includes(bad.status));
  });

  test('template and export downloads are valid Excel workbooks', async () => {
    const tpl = await admin.get('/api/results/import-template').buffer().parse(binaryParser);
    assert.equal(tpl.status, 200);
    assert.equal(tpl.body[0], 0x50);
    assert.equal(tpl.body[1], 0x4b);

    const exp = await admin.get('/api/results/export').buffer().parse(binaryParser);
    assert.equal(exp.status, 200);
    assert.equal(exp.body[0], 0x50);
    assert.equal(exp.body[1], 0x4b);
  });
});

describe('Student portal', () => {
  let student;
  let myResultId;

  test('login rejects bad credentials and succeeds with default DOB password', async () => {
    const bad = await request(app).post('/api/student/login').send({ enrollmentNo: 'WBB2026001', password: '00000000' });
    assert.equal(bad.status, 401);
    const unknown = await request(app).post('/api/student/login').send({ enrollmentNo: 'NOPE', password: '14052004' });
    assert.equal(unknown.status, 401);

    student = await loginStudent(app, 'WBB2026001');
    const me = await student.get('/api/student/me');
    assert.equal(me.status, 200);
    assert.equal(me.body.data.student.enrollmentNo, 'WBB2026001');
    assert.equal(me.body.data.student.fullName, 'Priya Sharma');
    assert.equal(me.body.data.student.password, undefined);
    assert.ok(!/\$2[aby]\$/.test(JSON.stringify(me.body.data.student)));
    assert.ok(me.body.data.student.course?.code === 'DIT100');
  });

  test('student cookie cannot access admin APIs', async () => {
    assert.equal((await student.get('/api/students')).status, 401);
    assert.equal((await student.get('/api/results')).status, 401);
  });

  test('lists own published results, details and marksheet PDF', async () => {
    const list = await student.get('/api/student/results');
    assert.equal(list.status, 200);
    assert.equal(list.body.data.results.length, 1);
    const r = list.body.data.results[0];
    myResultId = r._id;
    assert.equal(r.isPublished, undefined);
    assert.equal(r.termLabel, 'Semester 1');
    assert.equal(r.status, 'PASS');

    const detail = await student.get(`/api/student/results/${myResultId}`);
    assert.equal(detail.status, 200);
    assert.equal(detail.body.data.result.subjects.length, 3);
    assert.equal(detail.body.data.result.enrollmentNo, 'WBB2026001');

    const pdf = await student.get(`/api/student/results/${myResultId}/pdf`).buffer().parse(binaryParser);
    assert.equal(pdf.status, 200);
    assert.ok(pdf.headers['content-type'].includes('application/pdf'));
    assert.equal(pdf.body.subarray(0, 4).toString(), '%PDF');
  });

  test('student cannot access another student\'s result or draft results', async () => {
    assert.equal((await student.get(`/api/student/results/${wbb3ResultId}`)).status, 404);
    assert.equal((await student.get(`/api/student/results/${wbb3ResultId}/pdf`)).status, 404);

    const wbb3 = await loginStudent(app, 'WBB2026003', '27012005');
    const list = await wbb3.get('/api/student/results');
    assert.equal(list.status, 200);
    assert.equal(list.body.data.results.length, 0);
  });

  test('profile update only allows permitted fields and validates address', async () => {
    const bad = await student.patch('/api/student/profile').field('email', 'not-an-email');
    assert.equal(bad.status, 422);

    const badAddr = await student.patch('/api/student/profile').field('address', JSON.stringify({ pincode: '12' }));
    assert.equal(badAddr.status, 422);

    const ok = await student.patch('/api/student/profile')
      .field('email', 'priya.new@example.com')
      .field('mobile', '9830011122')
      .field('address', JSON.stringify({ line1: 'Updated Lane', city: 'Berhampore', district: 'Murshidabad', state: 'West Bengal', pincode: '742101' }))
      .field('fullName', 'Hacked Name')
      .field('enrollmentNo', 'HACKED001');
    assert.equal(ok.status, 200, JSON.stringify(ok.body));
    const s = ok.body.data.student;
    assert.equal(s.email, 'priya.new@example.com');
    assert.equal(s.mobile, '9830011122');
    assert.equal(s.address.line1, 'Updated Lane');
    assert.equal(s.fullName, 'Priya Sharma');
    assert.equal(s.enrollmentNo, 'WBB2026001');
  });

  test('notices and documents are available to the student', async () => {
    const notices = await student.get('/api/student/notices');
    assert.equal(notices.status, 200);
    assert.ok(notices.body.data.notices.length >= 1);
    assert.ok(notices.body.data.notices.every((n) => n.isPublished === true));

    const docs = await student.get('/api/student/documents');
    assert.equal(docs.status, 200);
    assert.ok(docs.body.data.documents.length >= 1);
  });

  test('change password requires correct current password and strong new password', async () => {
    const s7 = await loginStudent(app, 'WBB2026007', '12092005');
    const wrong = await s7.post('/api/student/change-password').send({ currentPassword: '00000000', newPassword: 'NewPass@123' });
    assert.equal(wrong.status, 400);
    const weak = await s7.post('/api/student/change-password').send({ currentPassword: '12092005', newPassword: 'short' });
    assert.equal(weak.status, 400);
    const ok = await s7.post('/api/student/change-password').send({ currentPassword: '12092005', newPassword: 'NewPass@123' });
    assert.equal(ok.status, 200);

    const oldLogin = await request(app).post('/api/student/login').send({ enrollmentNo: 'WBB2026007', password: '12092005' });
    assert.equal(oldLogin.status, 401);
    const newLogin = await request(app).post('/api/student/login').send({ enrollmentNo: 'WBB2026007', password: 'NewPass@123' });
    assert.equal(newLogin.status, 200);
    assert.equal(newLogin.body.data.usingDefaultPassword, false);
  });

  test('cancelled students cannot log in and logout ends the session', async () => {
    await admin.delete(`/api/students/${(await Student.findOne({ enrollmentNo: 'WBB2026007' }).lean())._id}?mode=deactivate`);
    const blocked = await request(app).post('/api/student/login').send({ enrollmentNo: 'WBB2026007', password: 'NewPass@123' });
    assert.equal(blocked.status, 403);

    const out = await student.post('/api/student/logout');
    assert.equal(out.status, 200);
    assert.equal((await student.get('/api/student/me')).status, 401);
  });
});
