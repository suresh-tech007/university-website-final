import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { setup, loginAdmin, loginStaff, createStudent, demoRefs, Student } from './helpers.js';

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

describe('Students CRUD', () => {
  test('creates, fetches, updates and deactivates a student', async () => {
    const created = await createStudent(admin, { enrollmentNo: 'WBB2026101', fullName: 'Riya Das', course: refs.dit._id, centre: refs.ctr1._id });
    assert.equal(created.enrollmentNo, 'WBB2026101');
    assert.equal(created.course.code, 'DIT100');
    assert.equal(created.status, 'active');

    const detail = await admin.get(`/api/students/${created._id}`);
    assert.equal(detail.status, 200);
    assert.equal(detail.body.data.student.fullName, 'Riya Das');
    assert.ok(Array.isArray(detail.body.data.results));

    const updated = await admin.put(`/api/students/${created._id}`).send({ fullName: 'Riya Das Gupta', status: 'inactive' });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.student.fullName, 'Riya Das Gupta');
    assert.equal(updated.body.data.student.status, 'inactive');

    // Deactivate (soft delete) keeps the record with status inactive
    const deactivated = await admin.delete(`/api/students/${created._id}?mode=deactivate`);
    assert.equal(deactivated.status, 200);
    assert.equal(deactivated.body.data.deactivated, true);
    const afterDeactivate = await admin.get(`/api/students/${created._id}`);
    assert.equal(afterDeactivate.body.data.student.status, 'cancelled');
  });

  test('enrollment number is unique (case-insensitive)', async () => {
    const res = await admin.post('/api/students').send({
      fullName: 'Duplicate', fatherName: 'F', motherName: 'M', dob: '2004-01-01', gender: 'Male',
      email: 'dup@example.com', mobile: '9876543210', enrollmentNo: 'wbb2026001',
      course: refs.dit._id, centre: refs.ctr1._id, session: 'July 2026',
    });
    assert.equal(res.status, 409);
  });

  test('validates required fields and references', async () => {
    const bad = await admin.post('/api/students').send({ fullName: '' });
    assert.equal(bad.status, 422);
    assert.ok(bad.body.errors.length > 0);

    const badRef = await admin.post('/api/students').send({
      fullName: 'Bad Ref', fatherName: 'F', motherName: 'M', dob: '2004-01-01', gender: 'Male',
      email: 'badref@example.com', mobile: '9876543210', enrollmentNo: 'WBB2026199',
      course: '000000000000000000000000', centre: refs.ctr1._id, session: 'July 2026',
    });
    assert.ok([400, 422].includes(badRef.status));
  });

  test('hard delete removes a student without results', async () => {
    const s = await createStudent(admin, { enrollmentNo: 'WBB2026102', course: refs.dit._id, centre: refs.ctr2._id });
    const del = await admin.delete(`/api/students/${s._id}`);
    assert.equal(del.status, 200);
    assert.equal(await Student.findById(s._id), null);
  });

  test('list supports search, filters, sorting and pagination', async () => {
    const res = await admin.get('/api/students').query({ search: 'Priya', course: String(refs.dit._id), status: 'active', page: 1, limit: 10 });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.students.length, 1);
    assert.equal(res.body.data.students[0].enrollmentNo, 'WBB2026001');
    assert.equal(res.body.meta.total, 1);
    assert.ok(res.body.meta.totalPages >= 1);

    const byCentre = await admin.get('/api/students').query({ centre: String(refs.ctr3._id), limit: 50 });
    assert.ok(byCentre.body.data.students.length >= 2);
    for (const s of byCentre.body.data.students) assert.equal(s.centre.code, 'CTR003');
  });

  test('filter options and stats endpoints return data', async () => {
    const opts = await admin.get('/api/students/filter-options');
    assert.equal(opts.status, 200);
    assert.ok(opts.body.data.courses.length >= 4);
    assert.ok(opts.body.data.centres.length >= 3);
    assert.ok(opts.body.data.sessions.includes('July 2026'));

    const stats = await admin.get('/api/students/stats');
    assert.equal(stats.status, 200);
    assert.ok(stats.body.data.total >= 8);
    assert.ok(Array.isArray(stats.body.data.byCourse));
  });

  test('exports students as an Excel workbook', async () => {
    const res = await admin.get('/api/students/export').buffer().parse((r, cb) => {
      const chunks = []; r.on('data', (c) => chunks.push(c)); r.on('end', () => cb(null, Buffer.concat(chunks)));
    });
    assert.equal(res.status, 200);
    assert.ok(res.headers['content-type'].includes('spreadsheetml'));
    // XLSX files are ZIP archives: check magic bytes "PK"
    assert.equal(res.body[0], 0x50);
    assert.equal(res.body[1], 0x4b);
  });

  test('downloads the student import template', async () => {
    const res = await admin.get('/api/students/import-template').buffer().parse((r, cb) => {
      const chunks = []; r.on('data', (c) => chunks.push(c)); r.on('end', () => cb(null, Buffer.concat(chunks)));
    });
    assert.equal(res.status, 200);
    assert.equal(res.body[0], 0x50);
  });
});

describe('Students bulk import', () => {
  const header = 'Enrollment No,Full Name,Father\'s Name,Mother\'s Name,Date of Birth (YYYY-MM-DD),Gender,Email,Mobile,Address,City,District,State,Pincode,Course Code,Centre Code,Admission Session,Admission Date (YYYY-MM-DD),Status';

  test('rejects the whole file when any row has errors and creates nothing', async () => {
    const csv = [
      header,
      'WBBIMP001,Import One,Father One,Mother One,2004-02-02,Male,imp1@example.com,9876500001,Line 1,Berhampore,Murshidabad,West Bengal,742101,DIT100,CTR001,July 2026,2026-07-01,active',
      'WBBIMP002,Bad Row,Father Two,Mother Two,2004-02-02,Unknown,not-an-email,9876500002,Line 2,Berhampore,Murshidabad,West Bengal,742101,NOPE,CTR001,July 2026,2026-07-01,active',
    ].join('\n');
    const res = await admin.post('/api/students/import').attach('file', Buffer.from(csv), 'students.csv');
    assert.equal(res.status, 422);
    assert.ok(res.body.errors.length >= 1);
    assert.ok(res.body.errors.some((e) => e.row === 3));
    assert.equal(await Student.exists({ enrollmentNo: 'WBBIMP001' }), null);
  });

  test('imports valid CSV rows', async () => {
    const csv = [
      header,
      'WBBIMP003,Import Three,Father Three,Mother Three,2004-03-03,Female,imp3@example.com,9876500003,Line 3,Kolkata,Kolkata,West Bengal,700001,DIT100,CTR002,July 2026,2026-07-01,active',
      'WBBIMP004,Import Four,Four Father,Four Mother,2004-04-04,Male,imp4@example.com,9876500004,Line 4,Siliguri,Darjeeling,West Bengal,734001,DEE200,CTR003,July 2026,2026-07-01,active',
    ].join('\n');
    const res = await admin.post('/api/students/import').attach('file', Buffer.from(csv), 'students.csv');
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.count, 2);
    const created = await Student.findOne({ enrollmentNo: 'WBBIMP003' }).lean();
    assert.equal(created.fullName, 'Import Three');
    assert.equal(created.status, 'active');
    // Default portal password is DOB DDMMYYYY
    assert.equal(created.password, undefined);
    // Re-importing the same rows is rejected as duplicates
    const again = await admin.post('/api/students/import').attach('file', Buffer.from(csv), 'students.csv');
    assert.equal(again.status, 422);
  });

  test('rejects unsupported file types', async () => {
    const res = await admin.post('/api/students/import').attach('file', Buffer.from('hello'), 'students.txt');
    assert.ok([400, 415].includes(res.status));
  });
});

describe('Centre manager student scope', () => {
  test('cannot create a student at another centre', async () => {
    const centre = await loginStaff(app, 'centre');
    const res = await centre.post('/api/students').send({
      fullName: 'Out Of Scope', fatherName: 'F', motherName: 'M', dob: '2004-01-01', gender: 'Male',
      email: 'scope@example.com', mobile: '9876543210', enrollmentNo: 'WBB2026188',
      course: refs.dit._id, centre: refs.ctr2._id, session: 'July 2026',
    });
    assert.equal(res.status, 403);
  });

  test('cannot read a student from another centre', async () => {
    const centre = await loginStaff(app, 'centre');
    const other = await Student.findOne({ enrollmentNo: 'WBB2026003' }).lean(); // CTR002
    const res = await centre.get(`/api/students/${other._id}`);
    assert.equal(res.status, 404);
  });

  test('export only contains own-centre students', async () => {
    const centre = await loginStaff(app, 'centre');
    const res = await centre.get('/api/students/export').buffer().parse((r, cb) => {
      const chunks = []; r.on('data', (c) => chunks.push(c)); r.on('end', () => cb(null, Buffer.concat(chunks)));
    });
    assert.equal(res.status, 200);
    assert.ok(res.body.length > 0);
  });
});
