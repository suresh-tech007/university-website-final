import api from './api.js';

/* ---------------------------------- Auth ---------------------------------- */
export const authApi = {
  me: () => api.get('/auth/me').then((r) => r.data.data),
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data),
  logout: () => api.post('/auth/logout'),
  changePassword: (payload) => api.post('/auth/change-password', payload).then((r) => r.data),
  forgotPassword: (email) => api.post('/auth/forgot-password', { email }).then((r) => r.data),
  resetPassword: (payload) => api.post('/auth/reset-password', payload).then((r) => r.data),
  updateProfile: (formData) => api.patch('/auth/profile', formData, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data),
  sessions: () => api.get('/auth/sessions').then((r) => r.data.data.sessions),
  revokeSession: (id) => api.delete(`/auth/sessions/${id}`).then((r) => r.data),
  logoutAll: () => api.post('/auth/logout-all'),
};

/* -------------------------------- Students -------------------------------- */
export const studentsApi = {
  list: (params) => api.get('/students', { params }).then((r) => r.data),
  get: (id) => api.get(`/students/${id}`).then((r) => r.data.data),
  create: (payload) => api.post('/students', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/students/${id}`, payload).then((r) => r.data),
  remove: (id, mode) => api.delete(`/students/${id}`, { params: mode ? { mode } : {} }).then((r) => r.data),
  filterOptions: () => api.get('/students/filter-options').then((r) => r.data.data),
  uploadFiles: (id, formData) => api.post(`/students/${id}/files`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data),
  deleteDocument: (id, docId) => api.delete(`/students/${id}/documents/${docId}`).then((r) => r.data),
  resetPassword: (id, password) => api.post(`/students/${id}/reset-password`, password ? { password } : {}).then((r) => r.data),
  importFile: (formData) => api.post('/students/import', formData, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data),
  exportFile: (params) => api.get('/students/export', { params, responseType: 'blob' }),
  templateUrl: () => `${api.defaults.baseURL}/students/import-template`,
  downloadTemplate: () => api.get('/students/import-template', { responseType: 'blob' }),
};

/* --------------------------------- Courses -------------------------------- */
export const coursesApi = {
  list: (params) => api.get('/courses', { params }).then((r) => r.data),
  get: (id) => api.get(`/courses/${id}`).then((r) => r.data.data.course),
  create: (payload) => api.post('/courses', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/courses/${id}`, payload).then((r) => r.data),
  remove: (id, mode) => api.delete(`/courses/${id}`, { params: mode ? { mode } : {} }).then((r) => r.data),
};

/* --------------------------------- Centres -------------------------------- */
export const centresApi = {
  list: (params) => api.get('/centres', { params }).then((r) => r.data),
  get: (id) => api.get(`/centres/${id}`).then((r) => r.data.data),
  create: (payload) => api.post('/centres', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/centres/${id}`, payload).then((r) => r.data),
  remove: (id, mode) => api.delete(`/centres/${id}`, { params: mode ? { mode } : {} }).then((r) => r.data),
  managers: () => api.get('/centres/managers').then((r) => r.data.data.managers),
};

/* ------------------------------- Examinations ------------------------------ */
export const examsApi = {
  sessions: (params) => api.get('/exams/sessions', { params }).then((r) => r.data),
  createSession: (payload) => api.post('/exams/sessions', payload).then((r) => r.data),
  updateSession: (id, payload) => api.put(`/exams/sessions/${id}`, payload).then((r) => r.data),
  deleteSession: (id, mode) => api.delete(`/exams/sessions/${id}`, { params: mode ? { mode } : {} }).then((r) => r.data),
  subjects: (params) => api.get('/exams/subjects', { params }).then((r) => r.data),
  createSubject: (payload) => api.post('/exams/subjects', payload).then((r) => r.data),
  updateSubject: (id, payload) => api.put(`/exams/subjects/${id}`, payload).then((r) => r.data),
  deleteSubject: (id, mode) => api.delete(`/exams/subjects/${id}`, { params: mode ? { mode } : {} }).then((r) => r.data),
  schedules: (params) => api.get('/exams/schedules', { params }).then((r) => r.data),
  createSchedule: (payload) => api.post('/exams/schedules', payload).then((r) => r.data),
  updateSchedule: (id, payload) => api.put(`/exams/schedules/${id}`, payload).then((r) => r.data),
  deleteSchedule: (id) => api.delete(`/exams/schedules/${id}`).then((r) => r.data),
};

/* --------------------------------- Results -------------------------------- */
export const resultsApi = {
  list: (params) => api.get('/results', { params }).then((r) => r.data),
  summary: (params) => api.get('/results/summary', { params }).then((r) => r.data.data),
  get: (id) => api.get(`/results/${id}`).then((r) => r.data.data.result),
  entryContext: (params) => api.get('/results/entry-context', { params }).then((r) => r.data.data),
  saveEntry: (payload) => api.post('/results/entry', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/results/${id}`, payload).then((r) => r.data),
  remove: (id) => api.delete(`/results/${id}`).then((r) => r.data),
  publish: (payload) => api.post('/results/publish', payload).then((r) => r.data),
  unpublish: (payload) => api.post('/results/unpublish', payload).then((r) => r.data),
  importFile: (formData) => api.post('/results/import', formData, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data),
  exportFile: (params) => api.get('/results/export', { params, responseType: 'blob' }),
  templateUrl: () => `${api.defaults.baseURL}/results/import-template`,
  downloadTemplate: () => api.get('/results/import-template', { responseType: 'blob' }),
  marksheetUrl: (id) => `${api.defaults.baseURL}/results/${id}/pdf`,
  downloadMarksheet: (id) => api.get(`/results/${id}/pdf`, { responseType: 'blob' }),
  marksheetData: (id) => api.get(`/results/${id}/marksheet`).then((r) => r.data.data.marksheet),
  quickContext: (params) => api.get('/results/quick-context', { params }).then((r) => r.data.data),
  bulkSave: (payload) => api.post('/results/bulk-entry', payload).then((r) => r.data),
  verify: (payload) => api.post('/results/verify', payload).then((r) => r.data),
  correct: (id, payload) => api.post(`/results/${id}/correct`, payload).then((r) => r.data),
  previewImport: (formData) => api.post('/results/import/preview', formData, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data),
  downloadEntryTemplate: (params) => api.get('/results/entry-template', { params, responseType: 'blob' }),
};

/* --------------------------------- Notices -------------------------------- */
export const noticesApi = {
  list: (params) => api.get('/notices', { params }).then((r) => r.data),
  create: (formData) => api.post('/notices', formData, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data),
  update: (id, formData) => api.put(`/notices/${id}`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data),
  remove: (id) => api.delete(`/notices/${id}`).then((r) => r.data),
};

/* -------------------------------- Documents ------------------------------- */
export const documentsApi = {
  list: (params) => api.get('/documents', { params }).then((r) => r.data),
  create: (formData) => api.post('/documents', formData, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data),
  update: (id, formData) => api.put(`/documents/${id}`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data),
  remove: (id) => api.delete(`/documents/${id}`).then((r) => r.data),
};

/* --------------------------------- Content -------------------------------- */
export const contentApi = {
  pages: () => api.get('/content/pages').then((r) => r.data.data.pages),
  savePage: (key, payload) => api.put(`/content/pages/${key}`, payload).then((r) => r.data),
  people: (params) => api.get('/content/people', { params }).then((r) => r.data.data.people),
  createPerson: (formData) => api.post('/content/people', formData, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data),
  updatePerson: (id, formData) => api.put(`/content/people/${id}`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data),
  deletePerson: (id) => api.delete(`/content/people/${id}`).then((r) => r.data),
  faqs: () => api.get('/content/faqs').then((r) => r.data.data.faqs),
  createFaq: (payload) => api.post('/content/faqs', payload).then((r) => r.data),
  updateFaq: (id, payload) => api.put(`/content/faqs/${id}`, payload).then((r) => r.data),
  deleteFaq: (id) => api.delete(`/content/faqs/${id}`).then((r) => r.data),
  gallery: (params) => api.get('/content/gallery', { params }).then((r) => r.data.data.items),
  createGallery: (formData) => api.post('/content/gallery', formData, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data),
  updateGallery: (id, formData) => api.put(`/content/gallery/${id}`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data),
  deleteGallery: (id) => api.delete(`/content/gallery/${id}`).then((r) => r.data),
  calendar: () => api.get('/content/calendar').then((r) => r.data.data.events),
  createEvent: (payload) => api.post('/content/calendar', payload).then((r) => r.data),
  updateEvent: (id, payload) => api.put(`/content/calendar/${id}`, payload).then((r) => r.data),
  deleteEvent: (id) => api.delete(`/content/calendar/${id}`).then((r) => r.data),
  links: () => api.get('/content/links').then((r) => r.data.data.links),
  createLink: (payload) => api.post('/content/links', payload).then((r) => r.data),
  updateLink: (id, payload) => api.put(`/content/links/${id}`, payload).then((r) => r.data),
  deleteLink: (id) => api.delete(`/content/links/${id}`).then((r) => r.data),
};

/* -------------------------- Dashboard / Reports --------------------------- */
export const dashboardApi = {
  get: () => api.get('/dashboard').then((r) => r.data.data),
};

export const reportsApi = {
  centres: () => api.get('/reports/centres').then((r) => r.data.data.rows),
  centresExport: () => api.get('/reports/centres/export', { responseType: 'blob' }),
  results: (params) => api.get('/reports/results', { params }).then((r) => r.data.data),
  resultsExport: (params) => api.get('/reports/results/export', { params, responseType: 'blob' }),
  resultsPdf: (params) => api.get('/reports/results/pdf', { params, responseType: 'blob' }),
  admissions: (params) => api.get('/reports/admissions', { params }).then((r) => r.data.data),
};

/* ------------------------------ Users / Admin ----------------------------- */
export const usersApi = {
  list: (params) => api.get('/users', { params }).then((r) => r.data),
  roles: () => api.get('/users/roles').then((r) => r.data.data.roles),
  create: (payload) => api.post('/users', payload).then((r) => r.data),
  update: (id, payload) => api.put(`/users/${id}`, payload).then((r) => r.data),
  toggle: (id) => api.patch(`/users/${id}/toggle`).then((r) => r.data),
  resetPassword: (id, password) => api.post(`/users/${id}/reset-password`, { password }).then((r) => r.data),
  remove: (id) => api.delete(`/users/${id}`).then((r) => r.data),
};

export const settingsApi = {
  grades: () => api.get('/settings/grades').then((r) => r.data.data.grades),
  updateGrades: (grades) => api.put('/settings/grades', { grades }).then((r) => r.data),
  resetGrades: () => api.post('/settings/grades/reset').then((r) => r.data),
};

export const logsApi = {
  list: (params) => api.get('/logs', { params }).then((r) => r.data),
  filters: () => api.get('/logs/filters').then((r) => r.data.data),
};

/* --------------------------------- Public --------------------------------- */
export const publicApi = {
  config: () => api.get('/public/config').then((r) => r.data.data),
  home: () => api.get('/public/home').then((r) => r.data.data),
  site: () => api.get('/public/site').then((r) => r.data.data),
  page: (key) => api.get(`/public/pages/${key}`).then((r) => r.data.data.page),
  courses: (params) => api.get('/public/courses', { params }).then((r) => r.data.data.courses),
  course: (id) => api.get(`/public/courses/${id}`).then((r) => r.data.data.course),
  centres: () => api.get('/public/centres').then((r) => r.data.data.centres),
  people: (params) => api.get('/public/people', { params }).then((r) => r.data.data.people),
  faqs: () => api.get('/public/faqs').then((r) => r.data.data.faqs),
  gallery: () => api.get('/public/gallery').then((r) => r.data.data.items),
  calendar: () => api.get('/public/calendar').then((r) => r.data.data.events),
  links: () => api.get('/public/links').then((r) => r.data.data.links),
  notices: (params) => api.get('/public/notices', { params }).then((r) => r.data),
  notice: (idOrSlug) => api.get(`/public/notices/${idOrSlug}`).then((r) => r.data.data.notice),
  documents: (params) => api.get('/public/documents', { params }).then((r) => r.data.data.documents),
  documentDownloadUrl: (id) => `${api.defaults.baseURL}/public/documents/${id}/download`,
  sessions: () => api.get('/public/exam-sessions').then((r) => r.data.data.sessions),
  schedules: (params) => api.get('/public/schedules', { params }).then((r) => r.data.data.schedules),
  resultOptions: () => api.get('/public/results/options').then((r) => r.data.data),
  checkResult: (payload) => api.post('/public/results/check', payload).then((r) => r.data.data.results),
  verify: (verificationId) => api.get(`/public/results/verify/${encodeURIComponent(verificationId)}`).then((r) => r.data.data),
  marksheetUrl: (verificationId) => `${api.defaults.baseURL}/public/results/verify/${encodeURIComponent(verificationId)}/pdf`,
  marksheetData: (verificationId) => api.get(`/public/results/verify/${encodeURIComponent(verificationId)}/marksheet`).then((r) => r.data.data.marksheet),
};

/* ----------------------------- Student Portal ----------------------------- */
export const studentApi = {
  me: () => api.get('/student/me').then((r) => r.data.data.student),
  login: (payload) => api.post('/student/login', payload).then((r) => r.data.data),
  logout: () => api.post('/student/logout'),
  updateProfile: (formData) => api.patch('/student/profile', formData, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data),
  changePassword: (payload) => api.post('/student/change-password', payload).then((r) => r.data),
  results: () => api.get('/student/results').then((r) => r.data.data.results),
  result: (id) => api.get(`/student/results/${id}`).then((r) => r.data.data.result),
  downloadMarksheet: (id) => api.get(`/student/results/${id}/pdf`, { responseType: 'blob' }),
  marksheetData: (id) => api.get(`/student/results/${id}/marksheet`).then((r) => r.data.data.marksheet),
  notices: () => api.get('/student/notices').then((r) => r.data.data.notices),
  documents: () => api.get('/student/documents').then((r) => r.data.data.documents),
};
