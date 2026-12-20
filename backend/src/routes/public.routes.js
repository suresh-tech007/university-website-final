import { Router } from 'express';
import * as content from '../controllers/contentController.js';
import * as courses from '../controllers/courseController.js';
import * as centres from '../controllers/centreController.js';
import * as notices from '../controllers/noticeController.js';
import * as documents from '../controllers/documentController.js';
import * as exams from '../controllers/examController.js';
import * as results from '../controllers/resultController.js';
import * as settings from '../controllers/settingsController.js';
import { publicResultLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { idParam } from '../validators/index.js';

const router = Router();

router.get('/config', settings.publicConfig);
router.get('/home', content.publicHome);
router.get('/site', content.publicSite);

router.get('/pages/:key', content.publicPage);
router.get('/courses', courses.publicCourses);
router.get('/courses/:id', idParam, validate, courses.publicCourseDetail);
router.get('/centres', centres.publicCentres);
router.get('/people', content.publicPeople);
router.get('/faqs', content.publicFaqs);
router.get('/gallery', content.publicGallery);
router.get('/calendar', content.publicCalendar);
router.get('/links', content.publicLinks);

router.get('/notices', notices.publicNotices);
router.get('/notices/:idOrSlug', notices.publicNoticeDetail);

router.get('/documents', documents.publicDocuments);
router.get('/documents/:id/download', idParam, validate, documents.downloadDocument);

router.get('/exam-sessions', exams.publicSessions);
router.get('/schedules', exams.publicSchedules);

router.get('/results/options', results.publicResultOptions);
router.post('/results/check', publicResultLimiter, results.publicCheckResult);
router.get('/results/verify/:verificationId/pdf', publicResultLimiter, results.publicMarksheetPDF);
router.get('/results/verify/:verificationId/marksheet', publicResultLimiter, results.publicMarksheetData);
router.get('/results/verify/:verificationId', publicResultLimiter, results.publicVerify);

export default router;
