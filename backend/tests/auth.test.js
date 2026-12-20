import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { setup, login, loginAdmin, loginStaff, ADMIN, STAFF, STAFF_PASSWORD } from './helpers.js';

let ctx;
let app;

before(async () => {
  ctx = await setup();
  app = ctx.app;
});
after(async () => { await ctx.teardown(); });

describe('Health & public config', () => {
  test('GET /api/health responds', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
  });

  test('GET /api/public/config exposes university info without secrets', async () => {
    const res = await request(app).get('/api/public/config');
    assert.equal(res.status, 200);
    assert.ok(res.body.data.university.name.includes('WBBVET'));
    const raw = JSON.stringify(res.body);
    assert.ok(!raw.includes('Admin@12345'));
    assert.ok(!/jwt|secret|password/i.test(raw));
  });
});

describe('Authentication', () => {
  test('rejects invalid credentials with 401', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: ADMIN.email, password: 'WrongPassword1' });
    assert.equal(res.status, 401);
    assert.equal(res.body.success, false);
  });

  test('rejects malformed login payload with 422 validation errors', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'not-an-email', password: '' });
    assert.equal(res.status, 422);
    assert.ok(Array.isArray(res.body.errors));
  });

  test('logs in, sets HTTP-only cookies, returns safe user and /me works', async () => {
    const agent = request.agent(app);
    const res = await agent.post('/api/auth/login').send(ADMIN);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.user.email, ADMIN.email);
    assert.equal(res.body.data.user.role, 'super_admin');
    assert.ok(!('password' in res.body.data.user));
    const cookies = res.headers['set-cookie'].join(';');
    assert.ok(/HttpOnly/i.test(cookies));
    assert.ok(cookies.includes('wbbvet_at='));

    const me = await agent.get('/api/auth/me');
    assert.equal(me.status, 200);
    assert.equal(me.body.data.user.email, ADMIN.email);
  });

  test('protected route rejects unauthenticated requests', async () => {
    const res = await request(app).get('/api/students');
    assert.equal(res.status, 401);
  });

  test('refresh rotates tokens and logout revokes session', async () => {
    const agent = request.agent(app);
    await agent.post('/api/auth/login').send(ADMIN);
    const refreshed = await agent.post('/api/auth/refresh');
    assert.equal(refreshed.status, 200);
    assert.equal(refreshed.body.data.user.email, ADMIN.email);

    const out = await agent.post('/api/auth/logout');
    assert.equal(out.status, 200);
    const after = await agent.get('/api/auth/me');
    assert.equal(after.status, 401);
  });

  test('change password validates current password and new password rules', async () => {
    const agent = await loginAdmin(app);
    const wrong = await agent.post('/api/auth/change-password').send({ currentPassword: 'Nope12345', newPassword: 'NewPass@123' });
    assert.equal(wrong.status, 400);

    const weak = await agent.post('/api/auth/change-password').send({ currentPassword: ADMIN.password, newPassword: 'short' });
    assert.equal(weak.status, 422);

    // Create a disposable staff account so the shared admin password stays intact.
    const created = await agent.post('/api/users').send({
      name: 'Password Tester', email: 'pwtest@wbbvet.ac.in', role: 'content_manager', password: 'Temp@12345',
    });
    assert.equal(created.status, 201);
    const staff = await login(app, 'pwtest@wbbvet.ac.in', 'Temp@12345');
    const ok = await staff.post('/api/auth/change-password').send({ currentPassword: 'Temp@12345', newPassword: 'NewPass@12345' });
    assert.equal(ok.status, 200);
    const oldLogin = await request(app).post('/api/auth/login').send({ email: 'pwtest@wbbvet.ac.in', password: 'Temp@12345' });
    assert.equal(oldLogin.status, 401);
    const newLogin = await request(app).post('/api/auth/login').send({ email: 'pwtest@wbbvet.ac.in', password: 'NewPass@12345' });
    assert.equal(newLogin.status, 200);
  });

  test('forgot-password + reset-password flow works and revokes old password', async () => {
    const admin = await loginAdmin(app);
    const created = await admin.post('/api/users').send({
      name: 'Reset Tester', email: 'resettest@wbbvet.ac.in', role: 'content_manager', password: 'Temp@12345',
    });
    assert.equal(created.status, 201);

    const forgot = await request(app).post('/api/auth/forgot-password').send({ email: 'resettest@wbbvet.ac.in' });
    assert.equal(forgot.status, 200);
    // In non-production environments the reset link is returned for testing.
    const resetUrl = forgot.body.data?.resetUrl;
    assert.ok(resetUrl, 'expected resetUrl in non-production');
    const token = resetUrl.split('/').pop();

    const reset = await request(app).post('/api/auth/reset-password').send({ token, password: 'Reset@12345' });
    assert.equal(reset.status, 200);

    const oldLogin = await request(app).post('/api/auth/login').send({ email: 'resettest@wbbvet.ac.in', password: 'Temp@12345' });
    assert.equal(oldLogin.status, 401);
    const newLogin = await request(app).post('/api/auth/login').send({ email: 'resettest@wbbvet.ac.in', password: 'Reset@12345' });
    assert.equal(newLogin.status, 200);
  });

  test('forgot-password does not reveal unknown email', async () => {
    const res = await request(app).post('/api/auth/forgot-password').send({ email: 'nobody@wbbvet.ac.in' });
    assert.equal(res.status, 200);
    assert.equal(res.body.data?.resetUrl, undefined);
  });

  test('profile update and session listing/revocation', async () => {
    const agent = await loginStaff(app, 'content');
    const upd = await agent.patch('/api/auth/profile').field('name', 'Sohail Ahmed').field('phone', '9830012345');
    assert.equal(upd.status, 200);
    assert.equal(upd.body.data.user.phone, '9830012345');

    const sessions = await agent.get('/api/auth/sessions');
    assert.equal(sessions.status, 200);
    assert.ok(Array.isArray(sessions.body.data.sessions));
    assert.ok(sessions.body.data.sessions.length >= 1);
    const current = sessions.body.data.sessions.find((s) => s.current);
    assert.ok(current, 'current session should be flagged');
    const other = sessions.body.data.sessions.find((s) => !s.current);
    if (other) {
      const revoke = await agent.delete(`/api/auth/sessions/${other.id}`);
      assert.equal(revoke.status, 200);
    }
    const logoutAll = await agent.post('/api/auth/logout-all');
    assert.equal(logoutAll.status, 200);
    const me = await agent.get('/api/auth/me');
    assert.equal(me.status, 401);
  });
});

describe('RBAC', () => {
  test('content manager cannot manage students, courses or results', async () => {
    const content = await loginStaff(app, 'content');
    const students = await content.get('/api/students');
    assert.equal(students.status, 403);
    const courses = await content.post('/api/courses').send({ name: 'X', code: 'X1' });
    assert.equal(courses.status, 403);
    const results = await content.get('/api/results');
    assert.equal(results.status, 403);
    const users = await content.get('/api/users');
    assert.equal(users.status, 403);
    // ...but can manage notices
    const notices = await content.get('/api/notices');
    assert.equal(notices.status, 200);
  });

  test('result manager can read/write results but cannot publish or delete', async () => {
    const results = await loginStaff(app, 'results');
    assert.equal((await results.get('/api/results')).status, 200);
    const pub = await results.post('/api/results/publish').send({ examSession: '000000000000000000000000' });
    assert.equal(pub.status, 403);
  });

  test('centre manager is scoped to own centre students', async () => {
    const centre = await loginStaff(app, 'centre');
    const res = await centre.get('/api/students?limit=100');
    assert.equal(res.status, 200);
    assert.ok(res.body.data.students.length > 0);
    // Demo centre manager manages CTR001 (Berhampore). All returned students must belong to it.
    for (const s of res.body.data.students) assert.equal(s.centre.code, 'CTR001');
    const denied = await centre.get('/api/users');
    assert.equal(denied.status, 403);
  });

  test('admin cannot change settings (super admin only)', async () => {
    const admin = await loginAdmin(app);
    const created = await admin.post('/api/users').send({
      name: 'Regular Admin', email: 'admin2@wbbvet.ac.in', role: 'admin', password: 'Admin2@12345',
    });
    assert.equal(created.status, 201);
    const regular = await login(app, 'admin2@wbbvet.ac.in', 'Admin2@12345');
    assert.equal((await regular.get('/api/settings/grades')).status, 200);
    const put = await regular.put('/api/settings/grades').send({ grades: [{ grade: 'A', minPercentage: 40, maxPercentage: 100, gradePoint: 9 }] });
    assert.equal(put.status, 403);
  });

  test('deactivated user loses access immediately', async () => {
    const admin = await loginAdmin(app);
    const created = await admin.post('/api/users').send({
      name: 'Temp Staff', email: 'tempstaff@wbbvet.ac.in', role: 'content_manager', password: 'Temp@12345',
    });
    const staff = await login(app, 'tempstaff@wbbvet.ac.in', 'Temp@12345');
    assert.equal((await staff.get('/api/notices')).status, 200);
    const toggle = await admin.patch(`/api/users/${created.body.data.user.id}/toggle`);
    assert.equal(toggle.status, 200);
    const after = await staff.get('/api/notices');
    assert.equal(after.status, 401);
    const loginAttempt = await request(app).post('/api/auth/login').send({ email: 'tempstaff@wbbvet.ac.in', password: 'Temp@12345' });
    assert.ok([401, 403].includes(loginAttempt.status));
  });

  test('staff password constant is valid for demo staff', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: STAFF.exam, password: STAFF_PASSWORD });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.user.role, 'exam_controller');
  });
});
