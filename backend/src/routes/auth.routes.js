import { Router } from 'express';
import * as auth from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { uploadImage } from '../middleware/upload.js';
import {
  loginRules, changePasswordRules, forgotPasswordRules, resetPasswordRules, idParam,
} from '../validators/index.js';

const router = Router();

router.post('/login', authLimiter, loginRules, validate, auth.login);
router.post('/refresh', auth.refresh);
router.post('/logout', auth.logout);
router.post('/forgot-password', authLimiter, forgotPasswordRules, validate, auth.forgotPassword);
router.post('/reset-password', authLimiter, resetPasswordRules, validate, auth.resetPassword);

router.use(protect);
router.get('/me', auth.me);
router.post('/change-password', changePasswordRules, validate, auth.changePassword);
router.patch('/profile', uploadImage, auth.updateProfile);
router.get('/sessions', auth.listSessions);
router.delete('/sessions/:id', idParam, validate, auth.revokeSession);
router.post('/logout-all', auth.logoutAll);

export default router;
