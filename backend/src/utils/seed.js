/* eslint-disable no-console */
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import config from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import User from '../models/User.js';
import Page from '../models/Page.js';
import GradeScale from '../models/GradeScale.js';
import ImportantLink from '../models/ImportantLink.js';
import Course from '../models/Course.js';
import Centre from '../models/Centre.js';
import Subject from '../models/Subject.js';
import ExamSession from '../models/ExamSession.js';
import ExamSchedule from '../models/ExamSchedule.js';
import Student from '../models/Student.js';
import Result from '../models/Result.js';
import Notice from '../models/Notice.js';
import Document from '../models/Document.js';
import Person from '../models/Person.js';
import Faq from '../models/Faq.js';
import CalendarEvent from '../models/CalendarEvent.js';
import { ROLES, DEFAULT_GRADE_SCALE, PAGE_KEYS } from '../config/constants.js';
import { saveResultSheet, publishSheets, verifySheets } from '../services/resultService.js';
import { uploadBuffer } from '../services/storageService.js';
import { generateReportPDF } from '../services/pdfService.js';

const DEFAULT_PAGES = [
  {
    key: 'about',
    title: 'About WBBVET University',
    subtitle: 'A university built around skill, dignity and employability.',
    body: 'WBBVET University is the academic wing of the West Bengal Board of Vocational Education & Training. We conduct examinations and award certification for vocational and skill-based programmes delivered through a network of affiliated study centres across West Bengal. Our programmes combine hands-on practice with industry-aligned theory so that every graduate can move directly into employment, self-employment or advanced study.',
    sections: [
      { heading: 'Who we are', body: 'Established to bring structure, quality and recognition to vocational education, the University works with experienced trainers, industry partners and community organisations. Our curriculum is designed around real trades — electrical work, information technology, healthcare assistance, beauty and wellness, and emerging technical skills.', items: [] },
      { heading: 'What makes us different', body: '', items: [
        'Competency-based curriculum reviewed with industry practitioners',
        'Examinations conducted twice a year through affiliated study centres',
        'Practical examinations held a day before theory examinations',
        'Fee support and scholarships for candidates from economically weaker backgrounds',
        'Transparent, verifiable digital marksheets with QR-based verification',
      ] },
    ],
  },
  {
    key: 'history',
    title: 'University History',
    subtitle: 'From a skill board to a university for vocational excellence.',
    body: 'The West Bengal Board of Vocational Education & Training was created to organise and certify vocational skill training across the state. Over the years the Board built a network of affiliated training centres and standardised assessment for trades such as electrical work, IT & ITeS, healthcare assistance and beauty & wellness. WBBVET University carries that mandate forward by adding degree-level rigour, credit-based semesters and a digitally verifiable examination system.',
    sections: [
      { heading: 'Milestones', body: '', items: [
        'Formation of the Board to regulate vocational education and training in West Bengal',
        'Affiliation of study centres across districts for Open & Distance Skill Training (ODST)',
        'Introduction of semester-based vocational diplomas and certificates',
        'Launch of the digital examination, result publication and marksheet verification platform',
        'Establishment of WBBVET University for advanced vocational and applied programmes',
      ] },
    ],
  },
  {
    key: 'vision-mission',
    title: 'Vision & Mission',
    subtitle: 'Skill is the currency of dignity.',
    body: 'Our vision is to make high-quality vocational education accessible to every learner in West Bengal, regardless of background or location, and to be recognised as a leader in skill-based higher education in eastern India.',
    sections: [
      { heading: 'Our Vision', body: 'To empower youth through market-relevant vocational education and training that leads to productive employment, entrepreneurship and lifelong learning.', items: [] },
      { heading: 'Our Mission', body: '', items: [
        'Deliver competency-based programmes designed with industry',
        'Expand access through a strong network of affiliated study centres',
        'Maintain fair, transparent and technology-enabled assessment',
        'Support learners from economically weaker backgrounds with fee concessions and mentoring',
        'Continuously upgrade curriculum to match emerging trades and technologies',
      ] },
      { heading: 'Our Values', body: 'Integrity in assessment, dignity in labour, inclusion in access, and excellence in training.', items: [] },
    ],
  },
  {
    key: 'admission',
    title: 'Admission Information',
    subtitle: 'Admissions are open for the July 2026 session.',
    body: 'Admission to WBBVET University programmes is handled through affiliated study centres. Candidates must apply to an active study centre offering the course of their choice, submit the required documents, and pay the prescribed fee. Admission is confirmed once the centre verifies the documents and the University generates an enrollment number.',
    sections: [
      { heading: 'Admission process', body: '', items: [
        'Choose a course and find an active affiliated study centre offering it',
        'Visit the centre with original and photocopy documents',
        'Fill the admission form and submit the prescribed fee',
        'Receive your unique Enrollment Number from the centre',
        'Use your Enrollment Number and date of birth (DDMMYYYY) to sign in to the Student Portal',
      ] },
      { heading: 'Documents required', body: '', items: [
        'Class 10 / equivalent marksheet and certificate (photocopy + original for verification)',
        'Class 12 / ITI / diploma certificate where applicable',
        'Recent passport-size photographs (3 copies)',
        'Photo ID proof (Aadhaar / Voter ID / Passport)',
        'Category certificate, if claiming a fee concession',
      ] },
      { heading: 'Important dates (July 2026 session)', body: 'Enrollment opens in April 2026 and closes on 15 July 2026. Classes begin from 1 August 2026. Practical examinations are held a day before the theory examinations for each semester.', items: [] },
    ],
  },
  {
    key: 'examination',
    title: 'Examination Information',
    subtitle: 'Fair, transparent and digitally verified assessment.',
    body: 'The University conducts semester and annual examinations through affiliated study centres. Examination schedules are published on this website and on centre notice boards. Students must carry their admit card and photo ID to the examination hall. Results are published on the Results page once approved by the Examination Controller.',
    sections: [
      { heading: 'Examination pattern', body: '', items: [
        'Each subject carries a maximum of 100 marks (internal 20 + external 80) unless specified otherwise',
        'Minimum pass marks are 33% in each subject',
        'Practical examinations are conducted a day before the theory examination',
        'A candidate failing in up to two subjects is placed in BACKLOG and may appear in the supplementary examination',
        'Candidates absent in all subjects are marked ABSENT; results may be WITHHELD for disciplinary or verification reasons',
      ] },
      { heading: 'Grading system', body: 'Grades are awarded on the overall percentage: A+ (85% and above), A (75–84.99%), B+ (65–74.99%), B (55–64.99%), C (45–54.99%), D (33–44.99%) and F (below 33%). The grading scale is configurable by the University from the administration dashboard.', items: [] },
    ],
  },
  {
    key: 'contact',
    title: 'Contact Us',
    subtitle: 'We are here to help students, centres and the public.',
    body: 'For admission enquiries, examination matters, result corrections or verification of marksheets, contact the University office using the details below. Office hours are Monday to Saturday, 10:00 AM to 5:00 PM (closed on University holidays).',
    sections: [
      { heading: 'University office', body: 'Campus: NH-12 (Old NH-34), Dist. Murshidabad, West Bengal, Pin-742165\nPhone: +91 3482 000 000\nEmail: info@wbbvet.ac.in', items: [] },
    ],
  },
];

export async function seedEssentials() {
  // Grade scale
  if ((await GradeScale.countDocuments()) === 0) {
    await GradeScale.insertMany(DEFAULT_GRADE_SCALE);
    console.log('✓ Grade scale seeded');
  }

  // Super admin
  const existingAdmin = await User.findOne({ email: config.seed.adminEmail.toLowerCase() });
  if (!existingAdmin) {
    await User.create({
      name: config.seed.adminName,
      email: config.seed.adminEmail,
      password: config.seed.adminPassword,
      role: ROLES.SUPER_ADMIN,
      designation: 'Registrar & Administrator',
      isActive: true,
    });
    // Never print the seed password to production logs.
    console.log(`✓ Super admin created: ${config.seed.adminEmail}${config.isProduction ? ' (password set from SEED_ADMIN_PASSWORD)' : ` / ${config.seed.adminPassword}`}`);
  } else {
    console.log('• Super admin already exists');
  }

  // Pages
  for (const page of DEFAULT_PAGES) {
    const exists = await Page.exists({ key: page.key });
    if (!exists) await Page.create(page);
  }
  console.log('✓ Website pages seeded');

  // Important links
  if ((await ImportantLink.countDocuments()) === 0) {
    await ImportantLink.insertMany([
      { label: 'Check Examination Result', url: `${config.clientUrl}/results`, description: 'View and download published marksheets', order: 1 },
      { label: 'Verify a Marksheet', url: `${config.clientUrl}/verify-result`, description: 'Verify a marksheet using its verification ID', order: 2 },
      { label: 'Student Portal', url: `${config.clientUrl}/student/login`, description: 'Sign in to view your profile and results', order: 3 },
      { label: 'Notices & Announcements', url: `${config.clientUrl}/notices`, description: 'Latest circulars and public notices', order: 4 },
      { label: 'Downloads', url: `${config.clientUrl}/downloads`, description: 'Forms, syllabus and academic regulations', order: 5 },
      { label: 'Academic Calendar', url: `${config.clientUrl}/academic-calendar`, description: 'Important dates for the academic year', order: 6 },
      { label: 'Affiliated Study Centres', url: `${config.clientUrl}/centres`, description: 'Find a centre near you', order: 7 },
      { label: 'Contact Us', url: `${config.clientUrl}/contact`, description: 'Reach the University office', order: 8 },
    ]);
    console.log('✓ Important links seeded');
  }
  return PAGE_KEYS;
}

export async function seedDemo({ extended = false } = {}) {
  console.log('\nSeeding demo data (--demo)…');

  // Staff accounts for each role
  const staff = [
    { name: 'Dr. Ananya Sen', email: 'exam@wbbvet.ac.in', role: ROLES.EXAM_CONTROLLER, designation: 'Controller of Examinations' },
    { name: 'Rahul Chatterjee', email: 'results@wbbvet.ac.in', role: ROLES.RESULT_MANAGER, designation: 'Result Manager' },
    { name: 'Mousumi Das', email: 'centre@wbbvet.ac.in', role: ROLES.CENTRE_MANAGER, designation: 'Centre Manager — Berhampore' },
    { name: 'Sohail Ahmed', email: 'content@wbbvet.ac.in', role: ROLES.CONTENT_MANAGER, designation: 'Content Manager' },
  ];
  const staffDocs = {};
  for (const s of staff) {
    // eslint-disable-next-line no-await-in-loop
    let user = await User.findOne({ email: s.email });
    if (!user) user = await User.create({ ...s, password: 'Staff@12345', isActive: true });
    staffDocs[s.role] = user;
  }
  console.log('✓ Demo staff accounts (password: Staff@12345)');

  // Courses
  const courseDefs = [
    { name: 'Diploma in Information Technology', code: 'DIT100', level: 'Diploma', durationMonths: 24, structure: 'semester', totalTerms: 4, fees: 24000, seats: 60, isFeatured: true, eligibility: 'Passed Class 10 or equivalent from a recognised board.', description: 'A two-year diploma covering computer fundamentals, programming, web development, databases, networking and office automation. Graduates are prepared for IT support, web development and data entry roles.' },
    { name: 'Diploma in Electrical Engineering', code: 'DEE200', level: 'Diploma', durationMonths: 24, structure: 'semester', totalTerms: 4, fees: 26000, seats: 60, isFeatured: true, eligibility: 'Passed Class 10 or equivalent with Mathematics and Science.', description: 'A two-year diploma in electrical wiring, machines, installation, safety practices and renewable energy systems, with strong practical training.' },
    { name: 'Diploma in Healthcare Assistance', code: 'DHC300', level: 'Diploma', durationMonths: 18, structure: 'semester', totalTerms: 3, fees: 21000, seats: 40, isFeatured: true, eligibility: 'Passed Class 12 or equivalent; Class 10 with relevant experience may be considered.', description: 'Training in patient care, first aid, hospital procedures, basic nursing assistance and community health for careers in hospitals, clinics and home care.' },
    { name: 'Certificate in Beauty & Wellness', code: 'CBW400', level: 'Certificate', durationMonths: 6, structure: 'year', totalTerms: 1, fees: 9000, seats: 40, isFeatured: false, eligibility: 'Passed Class 8 or equivalent. No prior experience required.', description: 'A short, practical programme in skin care, hair care, grooming, salon management and customer service for self-employment in the beauty sector.' },
  ];
  const courses = {};
  for (const def of courseDefs) {
    // eslint-disable-next-line no-await-in-loop
    let course = await Course.findOne({ code: def.code });
    if (!course) course = await Course.create({ ...def, isActive: true });
    courses[def.code] = course;
  }
  console.log('✓ Demo courses');

  // Subjects
  const subjectDefs = {
    DIT100: [
      [1, 'DIT101', 'Computer Fundamentals', 100, 33, 20, 80],
      [1, 'DIT102', 'Programming with Python', 100, 33, 20, 80],
      [1, 'DIT103', 'Communication Skills', 50, 17, 10, 40],
      [2, 'DIT201', 'Web Development (HTML, CSS, JS)', 100, 33, 20, 80],
      [2, 'DIT202', 'Database Management Systems', 100, 33, 20, 80],
    ],
    DEE200: [
      [1, 'DEE101', 'Basic Electrical Principles', 100, 33, 20, 80],
      [1, 'DEE102', 'Electrical Wiring & Safety', 100, 33, 20, 80],
      [2, 'DEE201', 'Electrical Machines', 100, 33, 20, 80],
    ],
    DHC300: [
      [1, 'DHC101', 'Anatomy & Physiology Basics', 100, 33, 20, 80],
      [1, 'DHC102', 'First Aid & Patient Care', 100, 33, 20, 80],
    ],
    CBW400: [
      [1, 'CBW101', 'Skin & Hair Care Fundamentals', 100, 33, 20, 80],
      [1, 'CBW102', 'Salon Practice & Customer Service', 100, 33, 20, 80],
    ],
  };
  for (const [courseCode, list] of Object.entries(subjectDefs)) {
    const course = courses[courseCode];
    for (const [term, code, name, maxMarks, minMarks, internalMax, externalMax] of list) {
      // eslint-disable-next-line no-await-in-loop
      const exists = await Subject.findOne({ course: course._id, code });
      if (!exists) {
        // eslint-disable-next-line no-await-in-loop
        await Subject.create({ course: course._id, term, code, name, maxMarks, minMarks, internalMax, externalMax, credits: 4 });
      }
    }
  }
  console.log('✓ Demo subjects');

  // Centres
  const centreDefs = [
    { name: 'Berhampore Central Study Centre', code: 'CTR001', address: { line1: 'Station Road, Near Post Office', city: 'Berhampore', district: 'Murshidabad', state: 'West Bengal', pincode: '742101' }, contactPerson: 'Mousumi Das', phone: '9830000001', email: 'berhampore@wbbvet.ac.in', capacity: 200 },
    { name: 'Kolkata North Study Centre', code: 'CTR002', address: { line1: '12/4 Bidhan Sarani, Shyambazar', city: 'Kolkata', district: 'Kolkata', state: 'West Bengal', pincode: '700004' }, contactPerson: 'Arindam Ghosh', phone: '9830000002', email: 'kolkata@wbbvet.ac.in', capacity: 180 },
    { name: 'Siliguri Hills Study Centre', code: 'CTR003', address: { line1: 'Sevoke Road, Near City Centre', city: 'Siliguri', district: 'Darjeeling', state: 'West Bengal', pincode: '734001' }, contactPerson: 'Pema Bhutia', phone: '9830000003', email: 'siliguri@wbbvet.ac.in', capacity: 120 },
  ];
  const centres = {};
  for (const def of centreDefs) {
    // eslint-disable-next-line no-await-in-loop
    let centre = await Centre.findOne({ code: def.code });
    if (!centre) {
      centre = await Centre.create({ ...def, manager: def.code === 'CTR001' ? staffDocs[ROLES.CENTRE_MANAGER]._id : null, isActive: true });
    }
    centres[def.code] = centre;
  }
  console.log('✓ Demo study centres');

  // Exam session
  let session = await ExamSession.findOne({ code: 'DEC2026' });
  if (!session) {
    session = await ExamSession.create({
      name: 'Semester Examination — December 2026', code: 'DEC2026', academicYear: '2026-27',
      startDate: new Date('2026-12-01'), endDate: new Date('2026-12-20'),
      resultPublishDate: new Date('2026-12-28'), isActive: true,
    });
  }

  // Schedules for DIT100 term 1
  const ditSubjects = await Subject.find({ course: courses.DIT100._id, term: 1 }).sort({ code: 1 });
  const dates = ['2026-12-02', '2026-12-04', '2026-12-06'];
  for (let i = 0; i < ditSubjects.length; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    const exists = await ExamSchedule.exists({ examSession: session._id, course: courses.DIT100._id, term: 1, subject: ditSubjects[i]._id });
    if (!exists) {
      // eslint-disable-next-line no-await-in-loop
      await ExamSchedule.create({
        examSession: session._id, course: courses.DIT100._id, term: 1, subject: ditSubjects[i]._id,
        examDate: new Date(dates[i] || '2026-12-08'), startTime: '10:00 AM', durationMinutes: 120,
        notes: 'Practical examination will be held one day before the theory examination.',
      });
    }
  }
  console.log('✓ Demo examination session & schedule');

  // Students
  const studentDefs = [
    ['WBB2026001', 'Priya Sharma', 'Rajesh Sharma', 'Sunita Sharma', '2004-05-14', 'Female', 'DIT100', 'CTR001', 'July 2026'],
    ['WBB2026002', 'Arjun Mondal', 'Subhash Mondal', 'Rekha Mondal', '2003-11-02', 'Male', 'DIT100', 'CTR001', 'July 2026'],
    ['WBB2026003', 'Sneha Roy', 'Dipak Roy', 'Anita Roy', '2005-01-27', 'Female', 'DIT100', 'CTR002', 'July 2026'],
    ['WBB2026004', 'Imran Hossain', 'Kamal Hossain', 'Rukhsana Begum', '2004-08-19', 'Male', 'DIT100', 'CTR002', 'July 2026'],
    ['WBB2026005', 'Ritu Mahato', 'Bimal Mahato', 'Champa Mahato', '2004-03-08', 'Female', 'DEE200', 'CTR001', 'July 2026'],
    ['WBB2026006', 'Sourav Ghosh', 'Nirmal Ghosh', 'Kavita Ghosh', '2003-06-30', 'Male', 'DEE200', 'CTR003', 'July 2026'],
    ['WBB2026007', 'Fatima Khatun', 'Abdul Karim', 'Nasima Khatun', '2005-09-12', 'Female', 'DHC300', 'CTR001', 'July 2026'],
    ['WBB2026008', 'Ankit Barman', 'Harish Barman', 'Maya Barman', '2002-12-05', 'Male', 'CBW400', 'CTR003', 'July 2026'],
  ];
  const students = {};
  for (const [enrollmentNo, fullName, fatherName, motherName, dob, gender, courseCode, centreCode, sessionName] of studentDefs) {
    // eslint-disable-next-line no-await-in-loop
    let student = await Student.findOne({ enrollmentNo });
    if (!student) {
      // eslint-disable-next-line no-await-in-loop
      student = await Student.create({
        enrollmentNo, fullName, fatherName, motherName, dob: new Date(dob), gender,
        email: `${enrollmentNo.toLowerCase()}@example.com`, mobile: `98765432${enrollmentNo.slice(-2)}`,
        address: { line1: 'Village / Ward 5', city: centres[centreCode].address.city, district: centres[centreCode].address.district, state: 'West Bengal', pincode: centres[centreCode].address.pincode },
        course: courses[courseCode]._id, centre: centres[centreCode]._id, session: sessionName,
        admissionDate: new Date('2026-07-01'), status: 'active',
      });
    }
    students[enrollmentNo] = student;
  }
  console.log('✓ Demo students (portal password = date of birth DDMMYYYY, e.g. 14052004 for WBB2026001)');

  // Results — DIT100 term 1 for 4 students; first two published, rest drafts
  const marks = {
    WBB2026001: { DIT101: [18, 72], DIT102: [17, 68], DIT103: [9, 36] },
    WBB2026002: { DIT101: [14, 52], DIT102: [15, 58], DIT103: [8, 31] },
    WBB2026003: { DIT101: [16, 66], DIT102: [12, 44], DIT103: [7, 28] },
    WBB2026004: { DIT101: [10, 22], DIT102: [9, 25], DIT103: [5, 14] },
  };
  const sheetsToPublish = [];
  for (const [enrollmentNo, subjectMarks] of Object.entries(marks)) {
    // eslint-disable-next-line no-await-in-loop
    const existing = await Result.findOne({ student: students[enrollmentNo]._id, examSession: session._id, term: 1 });
    if (existing) continue;
    const subjects = ditSubjects.map((s) => ({
      subjectId: s._id, internalMarks: subjectMarks[s.code][0], externalMarks: subjectMarks[s.code][1],
    }));
    // eslint-disable-next-line no-await-in-loop
    const sheet = await saveResultSheet({
      student: await Student.findById(students[enrollmentNo]._id).populate('centre', 'name'),
      examSession: session, term: 1, subjects, user: staffDocs[ROLES.EXAM_CONTROLLER], note: 'Demo data', source: 'manual',
    });
    if (enrollmentNo === 'WBB2026001' || enrollmentNo === 'WBB2026002') sheetsToPublish.push(sheet);
  }
  if (sheetsToPublish.length) {
    await verifySheets(sheetsToPublish, staffDocs[ROLES.EXAM_CONTROLLER], 'Demo dataset — verified for demonstration');
    await publishSheets(sheetsToPublish, staffDocs[ROLES.EXAM_CONTROLLER], 'Demo publication');
  }

  // Published term-1 results for the remaining students, so every demo student has a marksheet.
  // Only created for the full CLI demo dataset (not the compact test fixture).
  const otherStudents = extended ? ['WBB2026005', 'WBB2026006', 'WBB2026007', 'WBB2026008'] : [];
  const extraSheets = [];
  for (const enrollmentNo of otherStudents) {
    // eslint-disable-next-line no-await-in-loop
    const existing = await Result.findOne({ student: students[enrollmentNo]._id, examSession: session._id, term: 1 });
    if (existing) continue;
    // eslint-disable-next-line no-await-in-loop
    const termSubjects = await Subject.find({ course: students[enrollmentNo].course, term: 1 }).sort({ code: 1 });
    if (!termSubjects.length) continue;
    const n = Number(enrollmentNo.slice(-2));
    const subjectMarks = termSubjects.map((s, i) => ({
      subjectId: s._id,
      internalMarks: 12 + ((n + i * 3) % 8), // 12–19 out of 20
      externalMarks: 30 + ((n * 7 + i * 11) % 42), // 30–71 out of 80
    }));
    // eslint-disable-next-line no-await-in-loop
    const sheet = await saveResultSheet({
      student: await Student.findById(students[enrollmentNo]._id).populate('centre', 'name'),
      examSession: session, term: 1, subjects: subjectMarks, user: staffDocs[ROLES.EXAM_CONTROLLER], note: 'Demo data', source: 'manual',
    });
    extraSheets.push(sheet);
  }
  if (extraSheets.length) {
    await verifySheets(extraSheets, staffDocs[ROLES.EXAM_CONTROLLER], 'Demo dataset — verified for demonstration');
    await publishSheets(extraSheets, staffDocs[ROLES.EXAM_CONTROLLER], 'Demo publication');
  }
  console.log('✓ Demo results (published for every student, plus drafts)');

  // Notices
  if ((await Notice.countDocuments()) === 0) {
    const now = new Date();
    await Notice.insertMany([
      { title: 'Enrollment open for July 2026 session', slug: 'enrollment-open-july-2026', category: 'Admission', summary: 'Admissions for all diploma and certificate programmes are open through affiliated study centres until 15 July 2026.', content: 'Applications are invited for admission to Diploma in Information Technology, Diploma in Electrical Engineering, Diploma in Healthcare Assistance and Certificate in Beauty & Wellness for the July 2026 session. Candidates should apply through an active affiliated study centre. Free training support is available for SC and ST candidates as per University rules.', publishDate: new Date(now.getTime() - 86400000 * 2), isPublished: true, isPinned: true },
      { title: 'Practical examinations to be held one day before theory examinations', slug: 'practical-exam-schedule-dec-2026', category: 'Examination', summary: 'All study centres are informed that practical examinations for the December 2026 session will be conducted one day before the scheduled theory examination.', content: 'All study centres and candidates are informed that practical examinations for the December 2026 semester examinations will be held one day before the theory examination for each subject. Centres must ensure that laboratories and equipment are ready and that internal marks are uploaded before the theory examination date.', publishDate: new Date(now.getTime() - 86400000 * 5), isPublished: true },
      { title: 'Revised fee structure for SC/ST candidates', slug: 'revised-fee-structure-sc-st', category: 'General', summary: 'The University has notified a revised fee concession structure for SC and ST candidates with effect from the July 2026 session.', content: 'In continuation of the University policy on inclusive access, a revised fee concession is applicable for SC and ST candidates from the July 2026 session. Eligible candidates should submit a valid category certificate at the time of admission. Centres should collect the difference only after verification.', publishDate: new Date(now.getTime() - 86400000 * 9), isPublished: true },
      { title: 'December 2026 examination results — publication schedule', slug: 'dec-2026-result-publication', category: 'Results', summary: 'Results for the December 2026 semester examinations will be published course-wise on the Results page after approval by the Examination Controller.', content: 'Evaluation of answer scripts is in progress. Results will be published on the official Results page as soon as they are approved. Students can check results using their examination session, course and enrollment number, and download a digitally verifiable marksheet.', publishDate: new Date(now.getTime() - 86400000 * 12), isPublished: true },
      { title: 'Recruitment notice: Assistant Trainers (Electrical)', slug: 'recruitment-assistant-trainers-electrical', category: 'Recruitment', summary: 'Applications are invited for the post of Assistant Trainer (Electrical) at affiliated study centres.', content: 'Eligible candidates with a Diploma or B.Tech in Electrical Engineering and at least two years of training experience may apply through the prescribed form available in the Downloads section. Shortlisted candidates will be called for a demonstration class and interview.', publishDate: new Date(now.getTime() - 86400000 * 15), isPublished: true },
      { title: 'Academic calendar for 2026–27 released', slug: 'academic-calendar-2026-27-released', category: 'Academic', summary: 'The academic calendar for the 2026–27 session, including admission, examination and result dates, is now available.', content: 'The Academic Calendar for 2026–27 has been approved by the Academic Council. It covers the admission window, commencement of classes, internal assessment periods, end-semester examinations and result publication dates. Study centres should plan their schedules accordingly.', publishDate: new Date(now.getTime() - 86400000 * 20), isPublished: true },
    ]);
    console.log('✓ Demo notices');
  }

  // Documents (generate a small PDF)
  if ((await Document.countDocuments()) === 0) {
    const pdf = await generateReportPDF({
      title: 'Academic Regulations 2026', subtitle: 'WBBVET University — Academic Regulations for Diploma and Certificate Programmes',
      columns: ['Rule', 'Description'],
      rows: [
        ['Attendance', 'A candidate must attend at least 75% of classes to be eligible for the end-semester examination.'],
        ['Pass marks', 'Minimum 33% in each subject. A candidate failing in up to two subjects is placed in BACKLOG.'],
        ['Backlog', 'Backlog subjects must be cleared within two subsequent examinations.'],
        ['Grading', 'Grades are awarded on overall percentage: A+ 85+, A 75+, B+ 65+, B 55+, C 45+, D 33+, F below 33.'],
        ['Malpractice', 'Any unfair means in the examination hall will result in withholding of the result and disciplinary action.'],
      ],
    });
    const uploaded = await uploadBuffer(pdf, { folder: 'documents', filename: 'Academic-Regulations-2026.pdf' });
    await Document.create({
      title: 'Academic Regulations 2026', category: 'Academic Regulations',
      description: 'University regulations covering attendance, pass marks, backlog and grading for diploma and certificate programmes.',
      file: { url: uploaded.url, publicId: uploaded.publicId, originalName: 'Academic-Regulations-2026.pdf', mimeType: 'application/pdf', size: pdf.length },
      isActive: true,
    });
    console.log('✓ Demo document');
  }

  // People, FAQs, calendar
  if ((await Person.countDocuments()) === 0) {
    await Person.insertMany([
      { type: 'chancellor', name: 'Prof. (Dr.) Subir Kumar Bandyopadhyay', designation: 'Chancellor', qualification: 'Ph.D. (Technical Education), M.Tech', message: 'Vocational education is not a second choice — it is a first-class pathway to dignity and self-reliance. At WBBVET University we are committed to training hands, sharpening minds and opening doors for the youth of West Bengal.', order: 1 },
      { type: 'vice_chancellor', name: 'Prof. (Dr.) Madhumita Ray', designation: 'Vice Chancellor', qualification: 'Ph.D. (Education), M.Ed.', message: 'Our study centres bring quality skill training to every district. We measure our success by the number of graduates who find meaningful work and contribute to their communities.', order: 1 },
      { type: 'administration', name: 'Dr. Ananya Sen', designation: 'Controller of Examinations', qualification: 'Ph.D. (Evaluation & Assessment)', order: 1 },
      { type: 'administration', name: 'Shri Debashis Pal', designation: 'Registrar', qualification: 'M.A., LL.B.', order: 2 },
      { type: 'administration', name: 'Smt. Rina Mukherjee', designation: 'Finance Officer', qualification: 'M.Com., CA (Inter)', order: 3 },
      { type: 'administration', name: 'Dr. Sohail Ahmed', designation: 'Dean of Academic Affairs', qualification: 'Ph.D. (Vocational Education)', order: 4 },
      { type: 'academic_council', name: 'Prof. (Dr.) Madhumita Ray', designation: 'Chairperson, Academic Council', qualification: 'Vice Chancellor', order: 1 },
      { type: 'academic_council', name: 'Dr. Ananya Sen', designation: 'Member Secretary', qualification: 'Controller of Examinations', order: 2 },
      { type: 'academic_council', name: 'Dr. Sohail Ahmed', designation: 'Member', qualification: 'Dean of Academic Affairs', order: 3 },
      { type: 'academic_council', name: 'Prof. Kaushik Bhattacharya', designation: 'Member', qualification: 'Head, Department of Electrical Engineering', order: 4 },
      { type: 'academic_council', name: 'Dr. Farhana Yasmin', designation: 'Member', qualification: 'Head, Department of Healthcare Studies', order: 5 },
      { type: 'academic_council', name: 'Shri Arindam Ghosh', designation: 'Member', qualification: 'Industry Representative — IT & ITeS', order: 6 },
    ]);
    console.log('✓ Demo people');
  }
  if ((await Faq.countDocuments()) === 0) {
    await Faq.insertMany([
      { question: 'How do I check my examination result?', answer: 'Open the Results page, select your examination session and course, enter your Enrollment Number and click "Check Result". Only published results are shown.', order: 1, category: 'Results' },
      { question: 'What is my Student Portal password?', answer: 'Your initial password is your date of birth in DDMMYYYY format (for example, 14052004 for 14 May 2004). You will be prompted to change it after signing in.', order: 2, category: 'Student Portal' },
      { question: 'How can I verify a marksheet?', answer: 'Every marksheet carries a unique Verification ID and a QR code. Open the Verify Marksheet page and enter the Verification ID to confirm the student details and result.', order: 3, category: 'Results' },
      { question: 'What happens if I fail a subject?', answer: 'If you fail in up to two subjects your result status is BACKLOG and you may appear in the supplementary examination for those subjects. Failing in more than two subjects results in FAIL.', order: 4, category: 'Examination' },
      { question: 'Where can I get an admission form?', answer: 'Admission forms are available at every active affiliated study centre and in the Downloads section of this website.', order: 5, category: 'Admission' },
      { question: 'Can I get my marksheet corrected?', answer: 'Contact your study centre within 15 days of result publication. Verified corrections are made by the Examination Controller and the revised marksheet carries an updated verification record.', order: 6, category: 'Results' },
    ]);
    console.log('✓ Demo FAQs');
  }
  if ((await CalendarEvent.countDocuments()) === 0) {
    await CalendarEvent.insertMany([
      { title: 'July 2026 admissions open', startDate: new Date('2026-04-01'), endDate: new Date('2026-07-15'), category: 'Admission', description: 'Enrollment window for the July 2026 session.' },
      { title: 'Classes commence — July 2026 session', startDate: new Date('2026-08-01'), category: 'Academic' },
      { title: 'Internal assessment — Semester examinations', startDate: new Date('2026-11-10'), endDate: new Date('2026-11-20'), category: 'Academic' },
      { title: 'December 2026 examinations', startDate: new Date('2026-12-01'), endDate: new Date('2026-12-20'), category: 'Examination', description: 'Practical examinations one day before each theory examination.' },
      { title: 'Publication of December 2026 results', startDate: new Date('2026-12-28'), category: 'Results' },
    ]);
    console.log('✓ Demo calendar events');
  }
}

async function run() {
  await connectDB();
  await seedEssentials();
  if (process.argv.includes('--demo')) await seedDemo({ extended: true });
  console.log('\nSeed completed successfully.');
  await disconnectDB();
}

const isDirectRun = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];

if (isDirectRun) {
  run().catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  });
}

export { run };
