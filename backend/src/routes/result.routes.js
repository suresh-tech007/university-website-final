import { Router } from 'express';
import * as results from '../controllers/resultController.js';
import { protect } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import { uploadImport } from '../middleware/upload.js';
import { uploadLimiter } from '../middleware/rateLimit.js';
import { PERMISSIONS as P } from '../config/constants.js';
import { resultEntryRules, resultCorrectionRules, resultBulkRules, idParam } from '../validators/index.js';

const router = Router();
router.use(protect, results.attachResultScope);

router.get('/', requirePermission(P.RESULTS_READ), results.listResults);
router.get('/summary', requirePermission(P.RESULTS_READ), results.resultSummary);
router.get('/export', requirePermission(P.RESULTS_READ), results.exportResults);
router.get('/import-template', requirePermission(P.RESULTS_IMPORT), results.downloadResultTemplate);
router.get('/entry-template', requirePermission(P.RESULTS_WRITE), results.downloadEntryTemplate);
router.post('/import/preview', requirePermission(P.RESULTS_IMPORT), uploadLimiter, uploadImport, results.previewResultImport);
router.post('/import', requirePermission(P.RESULTS_IMPORT), uploadLimiter, uploadImport, results.importResults);
router.get('/entry-context', requirePermission(P.RESULTS_WRITE), results.entryContext);
router.get('/quick-context', requirePermission(P.RESULTS_WRITE), results.quickEntryContext);
router.post('/entry', requirePermission(P.RESULTS_WRITE), resultEntryRules, validate, results.saveEntry);
router.post('/bulk-entry', requirePermission(P.RESULTS_WRITE), resultBulkRules, validate, results.bulkSaveEntries);
router.post('/verify', requirePermission(P.RESULTS_PUBLISH), results.verifyResults);
router.post('/publish', requirePermission(P.RESULTS_PUBLISH), results.publishResults);
router.post('/unpublish', requirePermission(P.RESULTS_PUBLISH), results.unpublishResults);
router.get('/:id/marksheet', requirePermission(P.RESULTS_READ), idParam, validate, results.adminMarksheetData);
router.get('/:id/pdf', requirePermission(P.RESULTS_READ), idParam, validate, results.adminMarksheetPDF);
router.post('/:id/correct', requirePermission(P.RESULTS_WRITE), idParam, resultCorrectionRules, validate, results.correctResult);
router.get('/:id', requirePermission(P.RESULTS_READ), idParam, validate, results.getResult);
router.put('/:id', requirePermission(P.RESULTS_WRITE), idParam, validate, results.updateResult);
router.delete('/:id', requirePermission(P.RESULTS_DELETE), idParam, validate, results.deleteResult);

export default router;
