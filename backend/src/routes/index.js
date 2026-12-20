import { Router } from 'express';
import authRoutes from './auth.routes.js';
import studentRoutes from './student.routes.js';
import courseRoutes from './course.routes.js';
import centreRoutes from './centre.routes.js';
import examRoutes from './exam.routes.js';
import resultRoutes from './result.routes.js';
import noticeRoutes from './notice.routes.js';
import documentRoutes from './document.routes.js';
import contentRoutes from './content.routes.js';
import publicRoutes from './public.routes.js';
import studentPortalRoutes from './studentPortal.routes.js';
import {
  dashboardRouter, reportRouter, userRouter, settingsRouter, logRouter,
} from './admin.routes.js';

const router = Router();

router.get('/health', (_req, res) => res.json({ success: true, message: 'WBBVET API is running', timestamp: new Date().toISOString() }));

router.use('/auth', authRoutes);
router.use('/students', studentRoutes);
router.use('/courses', courseRoutes);
router.use('/centres', centreRoutes);
router.use('/exams', examRoutes);
router.use('/results', resultRoutes);
router.use('/notices', noticeRoutes);
router.use('/documents', documentRoutes);
router.use('/content', contentRoutes);
router.use('/dashboard', dashboardRouter);
router.use('/reports', reportRouter);
router.use('/users', userRouter);
router.use('/settings', settingsRouter);
router.use('/logs', logRouter);
router.use('/public', publicRoutes);
router.use('/student', studentPortalRoutes);

export default router;
