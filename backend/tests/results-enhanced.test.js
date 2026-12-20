import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { setup, loginAdmin, loginStaff, loginStudent, demoRefs, mongoose } from './helpers.js';

let app;
let mongod;
let admin;
let exam;
let refs;

const binaryParser = (res, cb) => {
  const chunks = [];
  res.on('data', (c) => chunks.push(c));
  res.on('end', () => cb(null, Buffer.concat(chunks)));
};

describe('Enhanced result workflow', () => {
  let resultId;

  before(async () => {
    ({ app, mongod } = await setup());
    admin = await loginAdmin(app);
    exam = await loginStaff(app, 'exam');
    refs = await demoRefs();
    const draft = await admin.get('/api/results').query({ isPublished: 'false', examSession: String(refs.session._id), course: String(refs.dit._id) });
    resultId = draft.body.data.results[0]._id;
  });

  after(async () => { await mongoose.disconnect(); await mongod.stop(); });

  test('quick entry context lists students, subjects and existing sheets', async () => {
    const res = await admin.get('/api/results/quick-context').query({
      examSessionId: String(refs.session._id), courseId: String(refs.dit._id), term: 1,
    });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.students.length, 4);
    assert.equal(res.body.data.subjects.length, 3);
    assert.ok(res.body.data.students.some((s) => s.enrollmentNo === 'WBB2026003' && s.existing));

    const bad = await admin.get('/api/results/quick-context').query({ examSessionId: String(refs.session._id) });
    assert.equal(bad.status, 400);
  });

  test('class template download returns an xlsx workbook', async () => {
    const res = await admin.get('/api/results/entry-template').query({
      examSessionId: String(refs.session._id), courseId: String(refs.dit._id), term: 1,
    }).buffer().parse(binaryParser);
    assert.equal(res.status, 200);
    assert.ok(res.headers['content-type'].includes('spreadsheetml'));
    assert.equal(res.body.subarray(0, 2).toString(), 'PK');
  });

  test('bulk entry saves several students as drafts atomically and rejects duplicates', async () => {
    const [s1, s2] = refs.ditTerm2;
    const payload = {
      note: 'Quick entry test',
      entries: [{
        studentId: String((await mongoose.model('Student').findOne({ enrollmentNo: 'WBB2026001' }))._id),
        examSessionId: String(refs.session._id), term: 2,
        subjects: [
          { subjectId: String(s1._id), internalMarks: 18, externalMarks: 70 },
          { subjectId: String(s2._id), internalMarks: 16, externalMarks: 60 },
        ],
      }],
    };
    const res = await admin.post('/api/results/bulk-entry').send(payload);
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.sheets, 1);
    assert.equal(res.body.data.results[0].status, 'PASS');

    // Duplicate subject ids in one entry are rejected
    const dup = await admin.post('/api/results/bulk-entry').send({
      entries: [{ ...payload.entries[0], subjects: [payload.entries[0].subjects[0], payload.entries[0].subjects[0]] }],
    });
    assert.equal(dup.status, 400);
    // Marks above the maximum are rejected with 422
    const tooHigh = await admin.post('/api/results/bulk-entry').send({
      entries: [{ ...payload.entries[0], subjects: [{ subjectId: String(s1._id), internalMarks: 99, externalMarks: 70 }] }],
    });
    assert.equal(tooHigh.status, 422);

    const saved = await mongoose.model('Result').findOne({ term: 2, enrollmentNo: 'WBB2026001' }).lean();
    assert.equal(saved.isPublished, false);
    assert.equal(saved.entryMode, 'quick');
    assert.equal(saved.verified, false);
    assert.ok(saved.marksheetNumber);
  });

  test('import preview validates without writing and reports row errors', async () => {
    const header = 'Enrollment No,Exam Session Code,Term,Subject Code,Internal Marks,External Marks';
    const good = [header, 'WBB2026008,DEC2026,1,CBW101,16,60', 'WBB2026008,DEC2026,1,CBW102,12,50'].join('\n');
    const before = await mongoose.model('Result').countDocuments();
    const preview = await admin.post('/api/results/import/preview').attach('file', Buffer.from(good), 'results.csv');
    assert.equal(preview.status, 200, JSON.stringify(preview.body));
    assert.equal(preview.body.data.valid, true);
    assert.equal(preview.body.data.sheets, 1);
    assert.equal(preview.body.data.preview[0].subjects.length, 2);
    assert.equal(await mongoose.model('Result').countDocuments(), before, 'preview must not write');

    const bad = [header, 'WBB2026008,DEC2026,1,CBW101,99,60', 'WBB9999999,DEC2026,1,CBW101,10,20', 'WBB2026008,DEC2026,1,NOPE,10,20'].join('\n');
    const invalid = await admin.post('/api/results/import/preview').attach('file', Buffer.from(bad), 'bad.csv');
    assert.equal(invalid.status, 200);
    assert.equal(invalid.body.data.valid, false);
    assert.equal(invalid.body.data.errors.length, 3);
  });

  test('correction workflow versions a published result and invalidates the old verification ID', async () => {
    const [s1, s2, s3] = refs.ditTerm1;
    const original = await admin.get(`/api/results/${resultId}`);
    assert.equal(original.body.data.result.isPublished, false);
    const sheet = await mongoose.model('Result').findById(resultId).lean();
    const originalVerification = sheet.verificationId;

    // verify + publish the draft first
    assert.equal((await exam.post('/api/results/verify').send({ ids: [resultId] })).status, 200);
    assert.equal((await exam.post('/api/results/publish').send({ ids: [resultId] })).status, 200);
    const published = await mongoose.model('Result').findById(resultId).lean();
    const oldVerification = published.verificationId;
    assert.ok(oldVerification);
    assert.equal(published.marksheetVersion, 1);
    const oldMarksheetNumber = published.marksheetNumber;
    void originalVerification;

    // correction without a reason is rejected
    const noReason = await exam.post(`/api/results/${resultId}/correct`).send({
      subjects: [{ subjectId: String(s1._id), internalMarks: 20, externalMarks: 75 }],
    });
    assert.equal(noReason.status, 422);

    // correcting a draft directly is rejected
    const draft = await admin.get('/api/results').query({ isPublished: 'false' }).then((r) => r.body.data.results[0]);
    const draftCorrection = await exam.post(`/api/results/${draft._id}/correct`).send({
      reason: 'Should not work on a draft', subjects: [{ subjectId: String(s1._id), internalMarks: 10, externalMarks: 30 }],
    });
    assert.equal(draftCorrection.status, 400);

    // approved correction: all three subjects, corrected marks for DIT101
    const correct = await exam.post(`/api/results/${resultId}/correct`).send({
      reason: 'Revaluation of DIT101 answer script — 6 marks awarded',
      subjects: [
        { subjectId: String(s1._id), internalMarks: 20, externalMarks: 75 },
        { subjectId: String(s2._id), internalMarks: published.subjects.find((s) => s.subjectCode === 'DIT102').internalMarks, externalMarks: published.subjects.find((s) => s.subjectCode === 'DIT102').externalMarks },
        { subjectId: String(s3._id), internalMarks: published.subjects.find((s) => s.subjectCode === 'DIT103').internalMarks, externalMarks: published.subjects.find((s) => s.subjectCode === 'DIT103').externalMarks },
      ],
    });
    assert.equal(correct.status, 200, JSON.stringify(correct.body));
    const corrected = correct.body.data.result;
    assert.equal(corrected.isPublished, false);
    assert.equal(corrected.verified, false);
    assert.equal(corrected.marksheetVersion, 2);
    assert.notEqual(corrected.verificationId, oldVerification);
    assert.notEqual(corrected.marksheetNumber, oldMarksheetNumber);
    assert.equal(corrected.previousVersions.length, 1);
    assert.equal(corrected.previousVersions[0].verificationId, oldVerification);
    assert.equal(corrected.previousVersions[0].marksheetNumber, oldMarksheetNumber);
    assert.ok(corrected.previousVersions[0].subjects.length === 3);
    assert.ok(corrected.supersededVerificationIds.includes(oldVerification));
    const revision = corrected.revisions[corrected.revisions.length - 1];
    assert.equal(revision.action, 'corrected');
    assert.ok(/Revaluation/.test(revision.note));
    assert.ok(revision.before && revision.after);
    assert.equal(revision.changedByName.length > 0, true);

    // old verification reference is invalid and explained as superseded
    const oldVerify = await request(app).get(`/api/public/results/verify/${oldVerification}`);
    assert.equal(oldVerify.body.data.valid, false);
    assert.equal(oldVerify.body.data.superseded, true);

    // cannot republish until re-verified
    const blocked = await exam.post('/api/results/publish').send({ ids: [resultId] });
    assert.equal(blocked.status, 400);

    // re-verify and republish the corrected version
    assert.equal((await exam.post('/api/results/verify').send({ ids: [resultId], note: 'Correction approved by Examination Committee' })).status, 200);
    const republish = await exam.post('/api/results/publish').send({ ids: [resultId], note: 'Revised marksheet published' });
    assert.equal(republish.status, 200);

    const newVerify = await request(app).get(`/api/public/results/verify/${corrected.verificationId}`);
    assert.equal(newVerify.body.data.valid, true);
    assert.equal(newVerify.body.data.marksheetVersion, 2);
    assert.equal(newVerify.body.data.percentage, corrected.percentage);
    assert.ok(corrected.percentage > published.percentage, `expected corrected percentage ${corrected.percentage} to exceed ${published.percentage}`);
    const dit101 = corrected.subjects.find((s) => s.subjectCode === 'DIT101');
    assert.equal(dit101.obtainedMarks, 95);
    assert.equal(dit101.status, 'PASS');

    // public + admin marksheet JSON use the same template data
    const pubSheet = await request(app).get(`/api/public/results/verify/${corrected.verificationId}/marksheet`);
    assert.equal(pubSheet.status, 200);
    const ms = pubSheet.body.data.marksheet;
    assert.equal(ms.student.enrollmentNo, published.enrollmentNo);
    assert.ok(ms.student.motherName);
    assert.equal(ms.subjects.length, 3);
    assert.equal(ms.subjects[0].sNo, 1);
    const expectedPct = Math.round((corrected.totalObtained / corrected.totalMax) * 10000) / 100;
    assert.equal(ms.summary.percentage, expectedPct);
    assert.equal(ms.summary.totalObtained, corrected.subjects.reduce((n, s) => n + s.obtainedMarks, 0));
    assert.ok(ms.summary.division.length > 0);
    assert.ok(ms.verification.qrDataUrl.startsWith('data:image/png;base64,'));
    assert.ok(ms.verification.marksheetNumber);
    assert.equal(ms.verification.version, 2);

    const adminSheet = await admin.get(`/api/results/${resultId}/marksheet`);
    assert.equal(adminSheet.status, 200);
    assert.equal(adminSheet.body.data.marksheet.verification.verificationId, ms.verification.verificationId);
    assert.equal(adminSheet.body.data.marksheet.summary.totalObtained, ms.summary.totalObtained);

    const pdf = await admin.get(`/api/results/${resultId}/pdf`).buffer().parse(binaryParser);
    assert.equal(pdf.status, 200);
    assert.equal(pdf.body.subarray(0, 4).toString(), '%PDF');
    assert.ok(pdf.body.length > 50000, 'PDF should contain the full marksheet');
  });

  test('student portal exposes marksheet JSON for published verified results only', async () => {
    const stu = await loginStudent(app, 'WBB2026001');
    const list = await stu.get('/api/student/results');
    assert.equal(list.status, 200);
    assert.ok(list.body.data.results.length >= 1);
    const id = list.body.data.results[0]._id;
    const sheet = await stu.get(`/api/student/results/${id}/marksheet`);
    assert.equal(sheet.status, 200);
    assert.equal(sheet.body.data.marksheet.student.enrollmentNo, 'WBB2026001');
    assert.ok(sheet.body.data.marksheet.verification.qrDataUrl);
    // internal admin fields are not exposed
    assert.ok(!/revisions|previousVersions|supersededVerificationIds/.test(JSON.stringify(sheet.body.data.marksheet)));

    // draft result of another student is not accessible
    const other = await loginStudent(app, 'WBB2026003', '27012005');
    const otherResults = await other.get('/api/student/results');
    assert.equal(otherResults.body.data.results.length, 0);
    const forbidden = await other.get(`/api/student/results/${id}/marksheet`);
    assert.equal(forbidden.status, 404);
  });

  test('result summary reports verification and correction counts', async () => {
    const res = await admin.get('/api/results/summary');
    assert.equal(res.status, 200);
    assert.ok(res.body.data.verified >= 2);
    assert.ok(res.body.data.corrections >= 1);
  });
});
