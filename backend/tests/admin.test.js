import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { setup, login, loginAdmin, loginStaff, demoRefs } from './helpers.js';

let ctx;
let app;
let admin;
let refs;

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
});
after(async () => { await ctx.teardown(); });

describe('Dashboard', () => {
  test('returns stats, charts, latest admissions, activities and results', async () => {
    const res = await admin.get('/api/dashboard');
    assert.equal(res.status, 200);
    const d = res.body.data;
    assert.equal(d.stats.totalStudents, 8);
    assert.equal(d.stats.activeStudents, 8);
    assert.ok(d.stats.totalCourses >= 4);
    assert.ok(d.stats.totalCentres >= 3);
    assert.equal(d.stats.totalExaminations, 1);
    assert.equal(d.stats.publishedResults, 2);
    assert.equal(d.stats.pendingResults, 2);
    assert.ok(d.latestAdmissions.length >= 1);
    assert.ok(d.recentActivities.length >= 1);
    assert.ok(d.latestResults.length >= 1);
    assert.equal(d.charts.admissionsTrend.length, 6);
    assert.ok(d.charts.studentsByCourse.length >= 4);
    assert.ok(Array.isArray(d.charts.resultsByStatus));
  });

  test('centre manager dashboard is scoped to own centre', async () => {
    const centre = await loginStaff(app, 'centre');
    const res = await centre.get('/api/dashboard');
    assert.equal(res.status, 200);
    // Demo CTR001 has 4 students: WBB2026001, 002, 005, 007
    assert.equal(res.body.data.stats.totalStudents, 4);
    assert.ok(res.body.data.latestAdmissions.every((s) => !s.centre || s.centre.code === 'CTR001'));
  });

  test('unauthenticated dashboard is rejected', async () => {
    assert.equal((await request(app).get('/api/dashboard')).status, 401);
  });
});

describe('Reports', () => {
  test('centre-wise report and export', async () => {
    const res = await admin.get('/api/reports/centres');
    assert.equal(res.status, 200);
    assert.ok(res.body.data.rows.length >= 3);
    const ctr1 = res.body.data.rows.find((r) => r.code === 'CTR001');
    assert.equal(ctr1.totalStudents, 4);

    const xlsx = await admin.get('/api/reports/centres/export').buffer().parse(binaryParser);
    assert.equal(xlsx.status, 200);
    assert.equal(xlsx.body[0], 0x50);
    assert.equal(xlsx.body[1], 0x4b);
  });

  test('result report with session filter, export and PDF', async () => {
    const res = await admin.get('/api/reports/results').query({ examSession: String(refs.session._id) });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.summary.total, 4);
    assert.equal(res.body.data.summary.published, 2);
    assert.ok(Array.isArray(res.body.data.gradeDistribution));
    assert.ok(Array.isArray(res.body.data.subjectStats));
    assert.ok(Array.isArray(res.body.data.toppers));

    const xlsx = await admin.get('/api/reports/results/export').query({ examSession: String(refs.session._id) }).buffer().parse(binaryParser);
    assert.equal(xlsx.status, 200);
    assert.equal(xlsx.body[0], 0x50);

    const pdf = await admin.get('/api/reports/results/pdf').query({ examSession: String(refs.session._id) }).buffer().parse(binaryParser);
    assert.equal(pdf.status, 200);
    assert.ok(pdf.headers['content-type'].includes('application/pdf'));
    assert.equal(pdf.body.subarray(0, 4).toString(), '%PDF');
  });

  test('admission report groups by session, course and centre', async () => {
    const res = await admin.get('/api/reports/admissions');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.total, 8);
    assert.ok(res.body.data.bySession.some((s) => s.session === 'July 2026' && s.count === 8));
    assert.ok(res.body.data.byCourse.length >= 4);
    assert.ok(res.body.data.byCentre.length >= 3);
  });

  test('centre manager reports only include own centre', async () => {
    const centre = await loginStaff(app, 'centre');
    const res = await centre.get('/api/reports/centres');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.rows.length, 1);
    assert.equal(res.body.data.rows[0].code, 'CTR001');

    const admissions = await centre.get('/api/reports/admissions');
    assert.equal(admissions.status, 200);
    assert.equal(admissions.body.data.total, 4);
  });

  test('result manager can read reports, content manager cannot', async () => {
    const results = await loginStaff(app, 'results');
    assert.equal((await results.get('/api/reports/results')).status, 200);
    const content = await loginStaff(app, 'content');
    assert.equal((await content.get('/api/reports/results')).status, 403);
  });
});

describe('Users & roles', () => {
  let userId;

  test('lists users and roles without exposing password hashes', async () => {
    const list = await admin.get('/api/users');
    assert.equal(list.status, 200);
    assert.ok(list.body.data.users.length >= 5);
    assert.ok(!/\$2[aby]\$/.test(JSON.stringify(list.body)));

    const roles = await admin.get('/api/users/roles');
    assert.equal(roles.status, 200);
    assert.ok(Array.isArray(roles.body.data.roles));
    assert.equal(roles.body.data.roles.length, 6);
  });

  test('creates, updates, resets password and deletes a staff user', async () => {
    const invalid = await admin.post('/api/users').send({ name: '', email: 'bad', role: 'wizard', password: '123' });
    assert.equal(invalid.status, 422);

    const created = await admin.post('/api/users').send({
      name: 'New Staff', email: 'newstaff@wbbvet.ac.in', role: 'result_manager', password: 'Staff@12345', phone: '9800000000',
    });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    userId = created.body.data.user.id;
    assert.equal(created.body.data.user.role, 'result_manager');
    assert.equal(created.body.data.user.password, undefined);

    const duplicate = await admin.post('/api/users').send({
      name: 'Duplicate', email: 'newstaff@wbbvet.ac.in', role: 'result_manager', password: 'Staff@12345',
    });
    assert.equal(duplicate.status, 409);

    const updated = await admin.put(`/api/users/${userId}`).send({ name: 'Updated Staff', email: 'newstaff@wbbvet.ac.in', role: 'exam_controller', phone: '9800000001' });
    assert.equal(updated.status, 200, JSON.stringify(updated.body));
    assert.equal(updated.body.data.user.role, 'exam_controller');

    const agent = await login(app, 'newstaff@wbbvet.ac.in', 'Staff@12345');
    const reset = await admin.post(`/api/users/${userId}/reset-password`).send({ password: 'ResetPass@123' });
    assert.equal(reset.status, 200);
    // existing sessions revoked
    assert.equal((await agent.get('/api/auth/me')).status, 401);
    const oldLogin = await request(app).post('/api/auth/login').send({ email: 'newstaff@wbbvet.ac.in', password: 'Staff@12345' });
    assert.equal(oldLogin.status, 401);
    const newLogin = await request(app).post('/api/auth/login').send({ email: 'newstaff@wbbvet.ac.in', password: 'ResetPass@123' });
    assert.equal(newLogin.status, 200);
  });

  test('admin cannot create or modify super admins', async () => {
    const created = await admin.post('/api/users').send({
      name: 'Regular Admin', email: 'regular.admin@wbbvet.ac.in', role: 'admin', password: 'Admin@12345',
    });
    assert.equal(created.status, 201);
    const regular = await login(app, 'regular.admin@wbbvet.ac.in', 'Admin@12345');

    const escalate = await regular.post('/api/users').send({
      name: 'Evil', email: 'evil@wbbvet.ac.in', role: 'super_admin', password: 'Evil@12345',
    });
    assert.equal(escalate.status, 403);

    const users = await regular.get('/api/users');
    const superAdmin = users.body.data.users.find((u) => u.role === 'super_admin');
    const demote = await regular.put(`/api/users/${superAdmin.id}`).send({ name: 'Hacked', email: superAdmin.email, role: 'admin' });
    assert.equal(demote.status, 403);
    const toggle = await regular.patch(`/api/users/${superAdmin.id}/toggle`);
    assert.equal(toggle.status, 403);
    const del = await regular.delete(`/api/users/${superAdmin.id}`);
    assert.equal(del.status, 403);

    await regular.delete(`/api/users/${created.body.data.user.id}`).catch(() => {});
  });

  test('cannot delete own account and deletes the test user', async () => {
    const me = await admin.get('/api/auth/me');
    const selfDelete = await admin.delete(`/api/users/${me.body.data.user.id}`);
    assert.equal(selfDelete.status, 400);

    const del = await admin.delete(`/api/users/${userId}`);
    assert.equal(del.status, 200);
    assert.equal(del.body.data.deleted, true);
    assert.equal((await admin.get('/api/users')).body.data.users.some((u) => u.email === 'newstaff@wbbvet.ac.in'), false);
  });
});

describe('Settings & grading scale', () => {
  test('returns the default grade scale', async () => {
    const res = await admin.get('/api/settings/grades');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.grades.length, 7);
    assert.equal(res.body.data.grades[0].grade, 'A+');
    assert.equal(res.body.data.grades[0].minPercentage, 85);
  });

  test('super admin can update and reset the grade scale', async () => {
    const grades = [
      { grade: 'A+', minPercentage: 90, maxPercentage: 100, gradePoint: 10 },
      { grade: 'A', minPercentage: 80, maxPercentage: 89.99, gradePoint: 9 },
      { grade: 'B+', minPercentage: 70, maxPercentage: 79.99, gradePoint: 8 },
      { grade: 'B', minPercentage: 60, maxPercentage: 69.99, gradePoint: 7 },
      { grade: 'C', minPercentage: 50, maxPercentage: 59.99, gradePoint: 6 },
      { grade: 'D', minPercentage: 40, maxPercentage: 49.99, gradePoint: 5 },
      { grade: 'F', minPercentage: 0, maxPercentage: 39.99, gradePoint: 0 },
    ];
    const put = await admin.put('/api/settings/grades').send({ grades });
    assert.equal(put.status, 200, JSON.stringify(put.body));
    assert.equal(put.body.data.grades[0].minPercentage, 90);

    const reset = await admin.post('/api/settings/grades/reset');
    assert.equal(reset.status, 200);
    assert.equal(reset.body.data.grades[0].minPercentage, 85);

    const invalid = await admin.put('/api/settings/grades').send({ grades: [] });
    assert.ok([400, 422].includes(invalid.status));
  });
});

describe('Activity logs', () => {
  test('logs are recorded for mutations and can be filtered', async () => {
    await admin.post('/api/notices').send({ title: 'Log Test Notice', content: 'Testing logs.', isPublished: false });
    const res = await admin.get('/api/logs').query({ module: 'notices', limit: 50 });
    assert.equal(res.status, 200);
    assert.ok(res.body.data.logs.length >= 1);
    assert.ok(res.body.data.logs.every((l) => l.module === 'notices'));
    const entry = res.body.data.logs.find((l) => l.action === 'notice_create');
    assert.ok(entry);
    assert.ok(entry.user?.name || entry.userName || entry.description.includes('Log Test Notice'));
    assert.ok(!/\$2[aby]\$/.test(JSON.stringify(res.body)));

    const search = await admin.get('/api/logs').query({ search: 'Log Test Notice' });
    assert.ok(search.body.data.logs.length >= 1);

    const filters = await admin.get('/api/logs/filters');
    assert.equal(filters.status, 200);
    assert.ok(filters.body.data.modules.includes('notices'));
    assert.ok(filters.body.data.actions.includes('notice_create'));
  });

  test('non-super-admin roles cannot read logs', async () => {
    const content = await loginStaff(app, 'content');
    assert.equal((await content.get('/api/logs')).status, 403);
  });
});
