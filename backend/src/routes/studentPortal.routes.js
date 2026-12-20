import { Router } from 'express';
import * as portal from '../controllers/studentAuthController.js';
import { studentProtect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { uploadImage } from '../middleware/upload.js';
import { studentProfileRules, idParam } from '../validators/index.js';

const router = Router();

router.post('/login', authLimiter, portal.login);
router.post('/logout', portal.logout);

router.use(studentProtect);
router.get('/me', portal.me);
router.patch('/profile', uploadImage, studentProfileRules, validate, portal.updateProfile);
router.post('/change-password', portal.changePassword);
router.get('/results', portal.myResults);
router.get('/results/:id', idParam, validate, portal.myResultDetail);
router.get('/results/:id/marksheet', idParam, validate, portal.myMarksheetData);
router.get('/results/:id/pdf', idParam, validate, portal.downloadMyMarksheet);
router.get('/notices', portal.myNotices);
router.get('/documents', portal.myDocuments);

export default router;
