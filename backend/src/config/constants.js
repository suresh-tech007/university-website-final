export const ROLES = {
  SUPER_ADMIN: 'super_admin',
  ADMIN: 'admin',
  EXAM_CONTROLLER: 'exam_controller',
  RESULT_MANAGER: 'result_manager',
  CENTRE_MANAGER: 'centre_manager',
  CONTENT_MANAGER: 'content_manager',
};

export const ROLE_LABELS = {
  [ROLES.SUPER_ADMIN]: 'Super Admin',
  [ROLES.ADMIN]: 'Admin',
  [ROLES.EXAM_CONTROLLER]: 'Examination Controller',
  [ROLES.RESULT_MANAGER]: 'Result Manager',
  [ROLES.CENTRE_MANAGER]: 'Centre Manager',
  [ROLES.CONTENT_MANAGER]: 'Content Manager',
};

export const PERMISSIONS = {
  DASHBOARD_VIEW: 'dashboard:view',
  STUDENTS_READ: 'students:read',
  STUDENTS_WRITE: 'students:write',
  STUDENTS_IMPORT: 'students:import',
  STUDENTS_EXPORT: 'students:export',
  COURSES_READ: 'courses:read',
  COURSES_WRITE: 'courses:write',
  CENTRES_READ: 'centres:read',
  CENTRES_WRITE: 'centres:write',
  CENTRES_ALL: 'centres:all',
  EXAMS_READ: 'exams:read',
  EXAMS_WRITE: 'exams:write',
  RESULTS_READ: 'results:read',
  RESULTS_WRITE: 'results:write',
  RESULTS_IMPORT: 'results:import',
  RESULTS_PUBLISH: 'results:publish',
  RESULTS_DELETE: 'results:delete',
  NOTICES_READ: 'notices:read',
  NOTICES_WRITE: 'notices:write',
  DOCUMENTS_READ: 'documents:read',
  DOCUMENTS_WRITE: 'documents:write',
  CONTENT_READ: 'content:read',
  CONTENT_WRITE: 'content:write',
  USERS_READ: 'users:read',
  USERS_WRITE: 'users:write',
  LOGS_READ: 'logs:read',
  REPORTS_READ: 'reports:read',
  SETTINGS_WRITE: 'settings:write',
};

const P = PERMISSIONS;

const ALL = Object.values(P);

export const ROLE_PERMISSIONS = {
  [ROLES.SUPER_ADMIN]: ALL,
  [ROLES.ADMIN]: ALL.filter((p) => p !== P.SETTINGS_WRITE),
  [ROLES.EXAM_CONTROLLER]: [
    P.DASHBOARD_VIEW, P.STUDENTS_READ, P.STUDENTS_EXPORT, P.COURSES_READ, P.CENTRES_READ,
    P.EXAMS_READ, P.EXAMS_WRITE, P.RESULTS_READ, P.RESULTS_WRITE, P.RESULTS_IMPORT,
    P.RESULTS_PUBLISH, P.RESULTS_DELETE, P.NOTICES_READ, P.REPORTS_READ, P.CONTENT_READ,
  ],
  [ROLES.RESULT_MANAGER]: [
    P.DASHBOARD_VIEW, P.STUDENTS_READ, P.COURSES_READ, P.CENTRES_READ, P.EXAMS_READ,
    P.RESULTS_READ, P.RESULTS_WRITE, P.RESULTS_IMPORT, P.REPORTS_READ,
  ],
  [ROLES.CENTRE_MANAGER]: [
    P.DASHBOARD_VIEW, P.STUDENTS_READ, P.STUDENTS_WRITE, P.STUDENTS_IMPORT, P.STUDENTS_EXPORT,
    P.COURSES_READ, P.CENTRES_READ, P.EXAMS_READ, P.RESULTS_READ, P.NOTICES_READ, P.REPORTS_READ,
  ],
  [ROLES.CONTENT_MANAGER]: [
    P.DASHBOARD_VIEW, P.NOTICES_READ, P.NOTICES_WRITE, P.DOCUMENTS_READ, P.DOCUMENTS_WRITE,
    P.CONTENT_READ, P.CONTENT_WRITE, P.COURSES_READ, P.CENTRES_READ,
  ],
};

export const permissionsForRole = (role) => ROLE_PERMISSIONS[role] || [];

export const STUDENT_STATUSES = ['active', 'inactive', 'graduated', 'cancelled'];

export const NOTICE_CATEGORIES = ['Admission', 'Examination', 'Results', 'Recruitment', 'General', 'Academic'];
export const DOCUMENT_CATEGORIES = [
  'Admission Forms', 'Examination Forms', 'Syllabus', 'Academic Regulations',
  'University Notifications', 'Circulars', 'Other Documents',
];
export const RESULT_STATUSES = ['PASS', 'FAIL', 'BACKLOG', 'ABSENT', 'WITHHELD'];
export const SUBJECT_STATUSES = ['PASS', 'FAIL', 'ABSENT', 'WITHHELD'];
export const COURSE_LEVELS = ['Certificate', 'Diploma', 'Advanced Diploma', 'Undergraduate', 'Postgraduate'];
export const COURSE_STRUCTURES = ['semester', 'year'];
export const GENDERS = ['Male', 'Female', 'Other'];
export const PAGE_KEYS = [
  'about', 'history', 'vision-mission', 'admission', 'examination', 'contact', 'academic-calendar-intro',
];
export const PERSON_TYPES = ['administration', 'academic_council', 'chancellor', 'vice_chancellor'];
export const GALLERY_CATEGORIES = ['Campus', 'Events', 'Academics', 'Examination', 'Students', 'Other'];

export const DEFAULT_GRADE_SCALE = [
  { grade: 'A+', label: 'Outstanding', minPercentage: 85, maxPercentage: 100, gradePoint: 10 },
  { grade: 'A', label: 'Excellent', minPercentage: 75, maxPercentage: 84.999, gradePoint: 9 },
  { grade: 'B+', label: 'Very Good', minPercentage: 65, maxPercentage: 74.999, gradePoint: 8 },
  { grade: 'B', label: 'Good', minPercentage: 55, maxPercentage: 64.999, gradePoint: 7 },
  { grade: 'C', label: 'Satisfactory', minPercentage: 45, maxPercentage: 54.999, gradePoint: 6 },
  { grade: 'D', label: 'Pass', minPercentage: 33, maxPercentage: 44.999, gradePoint: 5 },
  { grade: 'F', label: 'Fail', minPercentage: 0, maxPercentage: 32.999, gradePoint: 0 },
];

export const DEFAULT_PASS_PERCENTAGE = 33;
