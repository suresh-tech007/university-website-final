import { Router } from 'express';
import * as centres from '../controllers/centreController.js';
import * as students from '../controllers/studentController.js';
import { protect } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import { PERMISSIONS as P } from '../config/constants.js';
import { centreRules, idParam } from '../validators/index.js';

const router = Router();
router.use(protect, students.attachCentreScope);

router.get('/', requirePermission(P.CENTRES_READ), centres.listCentres);
router.get('/managers', requirePermission(P.CENTRES_READ), centres.centreManagerOptions);
router.get('/stats', requirePermission(P.CENTRES_READ), centres.centreStats);
router.post('/', requirePermission(P.CENTRES_WRITE), centreRules, validate, centres.createCentre);
router.get('/:id', requirePermission(P.CENTRES_READ), idParam, validate, centres.getCentre);
router.put('/:id', requirePermission(P.CENTRES_WRITE), idParam, centreRules, validate, centres.updateCentre);
router.delete('/:id', requirePermission(P.CENTRES_WRITE), idParam, validate, centres.deleteCentre);

export default router;
