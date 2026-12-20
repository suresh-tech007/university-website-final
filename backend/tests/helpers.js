import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { seedEssentials, seedDemo } from '../src/utils/seed.js';
import Student from '../src/models/Student.js';
import User from '../src/models/User.js';

export const ADMIN = { email: 'admin@wbbvet.ac.in', password: 'Admin@12345' };
export const STAFF_PASSWORD = 'Staff@12345';
export const STAFF = {
  exam: 'exam@wbbvet.ac.in',
  results: 'results@wbbvet.ac.in',
  centre: 'centre@wbbvet.ac.in',
  content: 'content@wbbvet.ac.in',
};

/** Boots an isolated in-memory MongoDB, seeds it and returns the Express app. */
export async function setup({ demo = true } = {}) {
  const mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  const originalLog = console.log;
  console.log = () => {};
  try {
    await seedEssentials();
    if (demo) await seedDemo();
  } finally {
    console.log = originalLog;
  }
  const app = createApp();
  return {
    app,
    mongod,
    async teardown() {
      await mongoose.disconnect();
      await mongod.stop();
    },
  };
}

/** Logs in an admin user through a cookie-keeping supertest agent. */
export async function login(app, email, password) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email, password });
  if (res.status !== 200) {
    throw new Error(`Login failed for ${email}: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return agent;
}

export const loginAdmin = (app) => login(app, ADMIN.email, ADMIN.password);
export const loginStaff = (app, role) => login(app, STAFF[role], STAFF_PASSWORD);

/** Logs in a student to the portal. Default password is DOB in DDMMYYYY. */
export async function loginStudent(app, enrollmentNo, password = '14052004') {
  const agent = request.agent(app);
  const res = await agent.post('/api/student/login').send({ enrollmentNo, password });
  if (res.status !== 200) {
    throw new Error(`Student login failed for ${enrollmentNo}: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return agent;
}

export async function createStudent(agent, overrides = {}) {
  const payload = {
    fullName: 'Test Student',
    fatherName: 'Test Father',
    motherName: 'Test Mother',
    dob: '2004-01-15',
    gender: 'Male',
    email: `test.${Date.now()}.${Math.floor(Math.random() * 1e6)}@example.com`,
    mobile: '9876543210',
    enrollmentNo: `WBBTEST${Math.floor(Math.random() * 1e6)}`,
    session: 'July 2026',
    status: 'active',
    address: { line1: 'Village 1', city: 'Berhampore', district: 'Murshidabad', state: 'West Bengal', pincode: '742101' },
    ...overrides,
  };
  const res = await agent.post('/api/students').send(payload);
  if (res.status !== 201) {
    throw new Error(`Create student failed: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return res.body.data.student;
}

/** Looks up reference ids from the seeded demo data. */
export async function demoRefs() {
  const dit = await mongoose.model('Course').findOne({ code: 'DIT100' }).lean();
  const dee = await mongoose.model('Course').findOne({ code: 'DEE200' }).lean();
  const ctr1 = await mongoose.model('Centre').findOne({ code: 'CTR001' }).lean();
  const ctr2 = await mongoose.model('Centre').findOne({ code: 'CTR002' }).lean();
  const ctr3 = await mongoose.model('Centre').findOne({ code: 'CTR003' }).lean();
  const session = await mongoose.model('ExamSession').findOne({ code: 'DEC2026' }).lean();
  const ditTerm1 = await mongoose.model('Subject').find({ course: dit._id, term: 1 }).sort({ code: 1 }).lean();
  const ditTerm2 = await mongoose.model('Subject').find({ course: dit._id, term: 2 }).sort({ code: 1 }).lean();
  return { dit, dee, ctr1, ctr2, ctr3, session, ditTerm1, ditTerm2 };
}

export { mongoose, Student, User };
