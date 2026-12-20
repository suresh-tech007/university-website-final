import { Router } from 'express';
import * as documents from '../controllers/documentController.js';
import { protect } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import { uploadDocument } from '../middleware/upload.js';
import { uploadLimiter } from '../middleware/rateLimit.js';
import { PERMISSIONS as P } from '../config/constants.js';
import { documentRules, idParam } from '../validators/index.js';

const router = Router();
router.use(protect);

router.get('/', requirePermission(P.DOCUMENTS_READ), documents.listDocuments);
router.post('/', requirePermission(P.DOCUMENTS_WRITE), uploadLimiter, uploadDocument, documentRules, validate, documents.createDocument);
router.put('/:id', requirePermission(P.DOCUMENTS_WRITE), uploadLimiter, uploadDocument, idParam, documentRules, validate, documents.updateDocument);
router.delete('/:id', requirePermission(P.DOCUMENTS_WRITE), idParam, validate, documents.deleteDocument);

export default router;
