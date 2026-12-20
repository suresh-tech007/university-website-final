import { Router } from 'express';
import * as students from '../controllers/studentController.js';
import { protect } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import { uploadImport, uploadStudentFiles } from '../middleware/upload.js';
import { uploadLimiter } from '../middleware/rateLimit.js';
import { PERMISSIONS as P } from '../config/constants.js';
import {
  studentCreateRules, studentUpdateRules, studentPasswordResetRules, idParam,
} from '../validators/index.js';

const router = Router();
router.use(protect, students.attachCentreScope);

router.get('/', requirePermission(P.STUDENTS_READ), students.listStudents);
router.get('/filter-options', requirePermission(P.STUDENTS_READ), students.studentFilterOptions);
router.get('/stats', requirePermission(P.STUDENTS_READ), students.studentStats);
router.get('/import-template', requirePermission(P.STUDENTS_IMPORT), students.downloadStudentTemplate);
router.get('/export', requirePermission(P.STUDENTS_EXPORT), students.exportStudents);
router.post('/import', requirePermission(P.STUDENTS_IMPORT), uploadLimiter, uploadImport, students.importStudents);
router.post('/', requirePermission(P.STUDENTS_WRITE), studentCreateRules, validate, students.createStudent);
router.get('/:id', requirePermission(P.STUDENTS_READ), idParam, validate, students.getStudent);
router.put('/:id', requirePermission(P.STUDENTS_WRITE), idParam, studentUpdateRules, validate, students.updateStudent);
router.delete('/:id', requirePermission(P.STUDENTS_WRITE), idParam, validate, students.deleteStudent);
router.post('/:id/files', requirePermission(P.STUDENTS_WRITE), uploadLimiter, idParam, validate, uploadStudentFiles, students.uploadStudentFiles);
router.delete('/:id/documents/:docId', requirePermission(P.STUDENTS_WRITE), students.deleteStudentDocument);
router.post('/:id/reset-password', requirePermission(P.STUDENTS_WRITE), idParam, studentPasswordResetRules, validate, students.resetStudentPassword);

export default router;
