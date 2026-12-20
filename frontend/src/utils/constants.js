export const UNIVERSITY = {
  name: 'WBBVET University',
  shortName: 'WBBVET',
  boardName: 'West Bengal Board of Vocational Education & Training',
  address: 'Campus: NH-12 (Old NH-34), Dist. Murshidabad, West Bengal, Pin-742165',
  email: 'info@wbbvet.ac.in',
  phone: '+91 3482 000 000',
  motto: 'Skill is the currency of dignity.',
};

export const ROLES = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  exam_controller: 'Examination Controller',
  result_manager: 'Result Manager',
  centre_manager: 'Centre Manager',
  content_manager: 'Content Manager',
};

export const NOTICE_CATEGORIES = ['Admission', 'Examination', 'Results', 'Recruitment', 'General', 'Academic'];
export const DOCUMENT_CATEGORIES = [
  'Admission Forms', 'Examination Forms', 'Syllabus', 'Academic Regulations',
  'University Notifications', 'Circulars', 'Other Documents',
];
export const STUDENT_STATUSES = ['active', 'inactive', 'graduated', 'cancelled'];
export const GENDERS = ['Male', 'Female', 'Other'];
export const COURSE_LEVELS = ['Certificate', 'Diploma', 'Advanced Diploma', 'Undergraduate', 'Postgraduate'];
export const COURSE_STRUCTURES = [
  { value: 'semester', label: 'Semester system' },
  { value: 'year', label: 'Yearly system' },
];
export const PERSON_TYPES = [
  { value: 'administration', label: 'Administration' },
  { value: 'academic_council', label: 'Academic Council' },
  { value: 'chancellor', label: 'Chancellor' },
  { value: 'vice_chancellor', label: 'Vice Chancellor' },
];
export const GALLERY_CATEGORIES = ['Campus', 'Events', 'Academics', 'Examination', 'Students', 'Other'];
export const RESULT_STATUSES = ['PASS', 'FAIL', 'BACKLOG', 'ABSENT', 'WITHHELD'];

export const STATUS_BADGE = {
  active: 'bg-emerald-50 text-emerald-700',
  inactive: 'bg-slate-100 text-slate-600',
  graduated: 'bg-sky-50 text-sky-700',
  cancelled: 'bg-red-50 text-red-700',
  PASS: 'bg-emerald-50 text-emerald-700',
  FAIL: 'bg-red-50 text-red-700',
  BACKLOG: 'bg-amber-50 text-amber-700',
  ABSENT: 'bg-slate-100 text-slate-600',
  WITHHELD: 'bg-purple-50 text-purple-700',
};

export const CATEGORY_BADGE = {
  Admission: 'bg-sky-50 text-sky-700',
  Examination: 'bg-amber-50 text-amber-800',
  Results: 'bg-emerald-50 text-emerald-700',
  Recruitment: 'bg-violet-50 text-violet-700',
  General: 'bg-slate-100 text-slate-700',
  Academic: 'bg-rose-50 text-rose-700',
};
