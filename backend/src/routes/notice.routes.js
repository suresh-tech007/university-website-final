import { Router } from 'express';
import * as notices from '../controllers/noticeController.js';
import { protect } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import { uploadDocument } from '../middleware/upload.js';
import { uploadLimiter } from '../middleware/rateLimit.js';
import { PERMISSIONS as P } from '../config/constants.js';
import { noticeRules, idParam } from '../validators/index.js';

const router = Router();
router.use(protect);

router.get('/', requirePermission(P.NOTICES_READ), notices.listNotices);
router.post('/', requirePermission(P.NOTICES_WRITE), uploadLimiter, uploadDocument, noticeRules, validate, notices.createNotice);
router.get('/:id', requirePermission(P.NOTICES_READ), idParam, validate, notices.getNotice);
router.put('/:id', requirePermission(P.NOTICES_WRITE), uploadLimiter, uploadDocument, idParam, noticeRules, validate, notices.updateNotice);
router.delete('/:id', requirePermission(P.NOTICES_WRITE), idParam, validate, notices.deleteNotice);

export default router;
