import { Router } from 'express';
import * as exams from '../controllers/examController.js';
import { protect } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import { PERMISSIONS as P } from '../config/constants.js';
import {
  examSessionRules, subjectRules, scheduleRules, idParam,
} from '../validators/index.js';

const router = Router();
router.use(protect);

/* Examination sessions */
router.get('/sessions', requirePermission(P.EXAMS_READ), exams.listSessions);
router.post('/sessions', requirePermission(P.EXAMS_WRITE), examSessionRules, validate, exams.createSession);
router.put('/sessions/:id', requirePermission(P.EXAMS_WRITE), idParam, examSessionRules, validate, exams.updateSession);
router.delete('/sessions/:id', requirePermission(P.EXAMS_WRITE), idParam, validate, exams.deleteSession);

/* Subjects */
router.get('/subjects', requirePermission(P.EXAMS_READ), exams.listSubjects);
router.post('/subjects', requirePermission(P.EXAMS_WRITE), subjectRules, validate, exams.createSubject);
router.put('/subjects/:id', requirePermission(P.EXAMS_WRITE), idParam, subjectRules, validate, exams.updateSubject);
router.delete('/subjects/:id', requirePermission(P.EXAMS_WRITE), idParam, validate, exams.deleteSubject);

/* Schedules */
router.get('/schedules', requirePermission(P.EXAMS_READ), exams.listSchedules);
router.post('/schedules', requirePermission(P.EXAMS_WRITE), scheduleRules, validate, exams.createSchedule);
router.put('/schedules/:id', requirePermission(P.EXAMS_WRITE), idParam, validate, exams.updateSchedule);
router.delete('/schedules/:id', requirePermission(P.EXAMS_WRITE), idParam, validate, exams.deleteSchedule);

export default router;
