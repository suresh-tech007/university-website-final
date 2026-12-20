import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { setup, loginAdmin, loginStaff, demoRefs } from './helpers.js';

let ctx;
let app;
let admin;
let refs;

before(async () => {
  ctx = await setup();
  app = ctx.app;
  admin = await loginAdmin(app);
  refs = await demoRefs();
});
after(async () => { await ctx.teardown(); });

describe('Courses', () => {
  const coursePayload = {
    name: 'Certificate in Web Design', code: 'CWD900', level: 'Certificate', durationMonths: 6,
    structure: 'semester', totalTerms: 2, fees: 9000, seats: 30,
    eligibility: 'Passed Class 10 or equivalent.', description: 'A short programme covering web design fundamentals.',
  };

  test('lists seeded courses with student counts', async () => {
    const res = await admin.get('/api/courses');
    assert.equal(res.status, 200);
    assert.ok(res.body.data.courses.length >= 4);
    const dit = res.body.data.courses.find((c) => c.code === 'DIT100');
    assert.ok(dit.studentCount >= 4);
  });

  test('creates, updates, validates and deletes a course', async () => {
    const invalid = await admin.post('/api/courses').send({ name: '', code: '' });
    assert.equal(invalid.status, 422);

    const created = await admin.post('/api/courses').send(coursePayload);
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const id = created.body.data.course._id;
    assert.equal(created.body.data.course.code, 'CWD900');

    const duplicate = await admin.post('/api/courses').send({ ...coursePayload, name: 'Another' });
    assert.equal(duplicate.status, 409);

    const updated = await admin.put(`/api/courses/${id}`).send({ ...coursePayload, fees: 12000, isFeatured: true });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.course.fees, 12000);
    assert.equal(updated.body.data.course.isFeatured, true);

    const detail = await admin.get(`/api/courses/${id}`);
    assert.equal(detail.status, 200);
    assert.ok(Array.isArray(detail.body.data.course.subjects));

    const del = await admin.delete(`/api/courses/${id}`);
    assert.equal(del.status, 200);
    assert.equal(del.body.data.deleted, true);
  });

  test('deactivates instead of deleting a course that has students', async () => {
    const del = await admin.delete(`/api/courses/${refs.dit._id}`);
    assert.equal(del.status, 200);
    assert.equal(del.body.data.deactivated, true);
    const detail = await admin.get(`/api/courses/${refs.dit._id}`);
    assert.equal(detail.body.data.course.isActive, false);
    // restore for later tests
    await admin.put(`/api/courses/${refs.dit._id}`).send({ ...refs.dit, fees: refs.dit.fees, isActive: true });
  });

  test('public course listing and detail', async () => {
    const list = await request(app).get('/api/public/courses');
    assert.equal(list.status, 200);
    assert.ok(list.body.data.courses.length >= 4);
    const detail = await request(app).get(`/api/public/courses/${refs.dit._id}`);
    assert.equal(detail.status, 200);
    assert.equal(detail.body.data.course.code, 'DIT100');
    assert.ok('syllabusFile' in detail.body.data.course);
  });
});

describe('Study centres', () => {
  const centrePayload = {
    name: 'Test Study Centre', code: 'CTR900', address: { line1: '12 Test Road', city: 'Kolkata', district: 'Kolkata', state: 'West Bengal', pincode: '700001' },
    contactPerson: 'Centre Head', phone: '03312345678', email: 'centre900@wbbvet.ac.in', capacity: 100,
  };

  test('lists centres with manager and counts', async () => {
    const res = await admin.get('/api/centres');
    assert.equal(res.status, 200);
    const ctr1 = res.body.data.centres.find((c) => c.code === 'CTR001');
    assert.ok(ctr1);
    assert.ok(ctr1.manager?.email);
    assert.ok(ctr1.studentCount >= 1);
  });

  test('centre managers, stats and creation/update/delete', async () => {
    const managers = await admin.get('/api/centres/managers');
    assert.equal(managers.status, 200);
    assert.ok(managers.body.data.managers.length >= 1);

    const stats = await admin.get('/api/centres/stats');
    assert.equal(stats.status, 200);
    assert.ok(stats.body.data.byCentre.length >= 3);

    const invalid = await admin.post('/api/centres').send({ name: 'Bad', code: 'BAD' });
    assert.equal(invalid.status, 422);

    const created = await admin.post('/api/centres').send(centrePayload);
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const id = created.body.data.centre._id;

    const updated = await admin.put(`/api/centres/${id}`).send({ ...centrePayload, contactPerson: 'New Head', capacity: 150 });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.centre.contactPerson, 'New Head');

    const detail = await admin.get(`/api/centres/${id}`);
    assert.equal(detail.status, 200);
    assert.ok(Array.isArray(detail.body.data.students));

    const del = await admin.delete(`/api/centres/${id}`);
    assert.equal(del.status, 200);
    assert.equal(del.body.data.deleted, true);
  });

  test('public centres list', async () => {
    const res = await request(app).get('/api/public/centres');
    assert.equal(res.status, 200);
    assert.ok(res.body.data.centres.length >= 3);
  });

  test('centre manager only sees own centre in admin list', async () => {
    const centre = await loginStaff(app, 'centre');
    const res = await centre.get('/api/centres');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.centres.length, 1);
    assert.equal(res.body.data.centres[0].code, 'CTR001');
  });
});

describe('Examinations', () => {
  test('session CRUD and public session list', async () => {
    const invalid = await admin.post('/api/exams/sessions').send({ name: 'Bad', code: 'BAD' });
    assert.equal(invalid.status, 422);

    const created = await admin.post('/api/exams/sessions').send({
      name: 'Semester Examination — June 2027', code: 'JUN2027', academicYear: '2026-27',
      startDate: '2027-06-01', endDate: '2027-06-20', resultPublishDate: '2027-06-30',
    });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const id = created.body.data.session._id;

    const updated = await admin.put(`/api/exams/sessions/${id}`).send({
      name: 'Semester Examination — June 2027 (Revised)', code: 'JUN2027', academicYear: '2026-27',
      startDate: '2027-06-01', endDate: '2027-06-20', resultPublishDate: '2027-06-30',
    });
    assert.equal(updated.status, 200);
    assert.ok(updated.body.data.session.name.includes('Revised'));

    const list = await admin.get('/api/exams/sessions');
    assert.equal(list.status, 200);
    const dec = list.body.data.sessions.find((s) => s.code === 'DEC2026');
    assert.ok(dec);
    assert.ok(dec.resultCount >= 4);

    const pub = await request(app).get('/api/public/exam-sessions');
    assert.equal(pub.status, 200);
    assert.ok(pub.body.data.sessions.some((s) => s.code === 'JUN2027'));

    const del = await admin.delete(`/api/exams/sessions/${id}`);
    assert.equal(del.status, 200);
    assert.equal(del.body.data.deleted, true);
  });

  test('subject CRUD with validation', async () => {
    const invalid = await admin.post('/api/exams/subjects').send({
      name: 'Bad Subject', code: 'BAD1', course: refs.dit._id, term: 1, maxMarks: 50, minMarks: 60,
    });
    assert.equal(invalid.status, 422);

    const created = await admin.post('/api/exams/subjects').send({
      name: 'Web Design Basics', code: 'DIT109', course: refs.dit._id, term: 2, maxMarks: 100, minMarks: 33,
      internalMax: 20, externalMax: 80, credits: 4,
    });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const id = created.body.data.subject._id;

    const duplicate = await admin.post('/api/exams/subjects').send({
      name: 'Duplicate', code: 'DIT109', course: refs.dit._id, term: 2, maxMarks: 100, minMarks: 33,
    });
    assert.equal(duplicate.status, 409);

    const updated = await admin.put(`/api/exams/subjects/${id}`).send({
      name: 'Web Design Fundamentals', code: 'DIT109', course: refs.dit._id, term: 2, maxMarks: 100, minMarks: 33,
      internalMax: 20, externalMax: 80, credits: 4,
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.subject.name, 'Web Design Fundamentals');

    const list = await admin.get('/api/exams/subjects').query({ course: String(refs.dit._id), term: 2 });
    assert.equal(list.status, 200);
    assert.ok(list.body.data.subjects.some((s) => s.code === 'DIT109'));

    const del = await admin.delete(`/api/exams/subjects/${id}`);
    assert.equal(del.status, 200);
    assert.equal(del.body.data.deleted, true);
  });

  test('schedule CRUD and public schedules', async () => {
    const created = await admin.post('/api/exams/schedules').send({
      examSession: refs.session._id, course: refs.dit._id, term: 1, subject: refs.ditTerm1[0]._id,
      examDate: '2026-12-10', startTime: '10:00 AM', durationMinutes: 120, notes: 'Room 101',
    });
    // There may be a clash with the seeded schedule for the same subject; either created or 409.
    assert.ok([201, 409].includes(created.status), JSON.stringify(created.body));

    const list = await admin.get('/api/exams/schedules').query({ examSession: String(refs.session._id) });
    assert.equal(list.status, 200);
    assert.ok(list.body.data.schedules.length >= 3);
    const schedule = list.body.data.schedules[0];

    const updated = await admin.put(`/api/exams/schedules/${schedule._id}`).send({
      examSession: refs.session._id, course: refs.dit._id, term: schedule.term, subject: schedule.subject._id || schedule.subject,
      examDate: '2026-12-11', startTime: '02:00 PM', durationMinutes: 90,
    });
    assert.equal(updated.status, 200, JSON.stringify(updated.body));

    const pub = await request(app).get('/api/public/schedules').query({ examSession: String(refs.session._id) });
    assert.equal(pub.status, 200);
    assert.ok(pub.body.data.schedules.length >= 3);

    if (created.status === 201) {
      const del = await admin.delete(`/api/exams/schedules/${created.body.data.schedule._id}`);
      assert.equal(del.status, 200);
    }
  });
});
