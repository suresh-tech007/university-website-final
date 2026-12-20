import { Router } from 'express';
import * as courses from '../controllers/courseController.js';
import { protect } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import { uploadDocument } from '../middleware/upload.js';
import { PERMISSIONS as P } from '../config/constants.js';
import { courseRules, idParam } from '../validators/index.js';

const router = Router();
router.use(protect);

router.get('/', requirePermission(P.COURSES_READ), courses.listCourses);
router.post('/', requirePermission(P.COURSES_WRITE), uploadDocument, courseRules, validate, courses.createCourse);
router.get('/:id', requirePermission(P.COURSES_READ), idParam, validate, courses.getCourse);
router.put('/:id', requirePermission(P.COURSES_WRITE), uploadDocument, idParam, courseRules, validate, courses.updateCourse);
router.delete('/:id', requirePermission(P.COURSES_WRITE), idParam, validate, courses.deleteCourse);

export default router;
