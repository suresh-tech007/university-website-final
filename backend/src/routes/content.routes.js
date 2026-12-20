import { Router } from 'express';
import * as content from '../controllers/contentController.js';
import { protect } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import { uploadImage, uploadContentFiles } from '../middleware/upload.js';
import { uploadLimiter } from '../middleware/rateLimit.js';
import { PERMISSIONS as P } from '../config/constants.js';
import {
  pageRules, personRules, faqRules, galleryRules, calendarRules, linkRules, idParam,
} from '../validators/index.js';

const router = Router();
router.use(protect);

const read = requirePermission(P.CONTENT_READ);
const write = requirePermission(P.CONTENT_WRITE);

/* Pages */
router.get('/pages', read, content.listPages);
router.put('/pages/:key', write, pageRules, validate, content.upsertPage);

/* People (administration, academic council, chancellor, vice chancellor) */
router.get('/people', read, content.listPeople);
router.post('/people', write, uploadLimiter, uploadImage, personRules, validate, content.createPerson);
router.put('/people/:id', write, uploadLimiter, uploadImage, idParam, personRules, validate, content.updatePerson);
router.delete('/people/:id', write, idParam, validate, content.deletePerson);

/* FAQs */
router.get('/faqs', read, content.listFaqs);
router.post('/faqs', write, faqRules, validate, content.createFaq);
router.put('/faqs/:id', write, idParam, faqRules, validate, content.updateFaq);
router.delete('/faqs/:id', write, idParam, validate, content.deleteFaq);

/* Gallery */
router.get('/gallery', read, content.listGallery);
router.post('/gallery', write, uploadLimiter, uploadImage, galleryRules, validate, content.createGalleryItem);
router.put('/gallery/:id', write, uploadLimiter, uploadImage, idParam, validate, content.updateGalleryItem);
router.delete('/gallery/:id', write, idParam, validate, content.deleteGalleryItem);

/* Academic calendar */
router.get('/calendar', read, content.listCalendarEvents);
router.post('/calendar', write, calendarRules, validate, content.createCalendarEvent);
router.put('/calendar/:id', write, idParam, calendarRules, validate, content.updateCalendarEvent);
router.delete('/calendar/:id', write, idParam, validate, content.deleteCalendarEvent);

/* Important links */
router.get('/links', read, content.listLinks);
router.post('/links', write, linkRules, validate, content.createLink);
router.put('/links/:id', write, idParam, linkRules, validate, content.updateLink);
router.delete('/links/:id', write, idParam, validate, content.deleteLink);

export { uploadContentFiles };
export default router;
