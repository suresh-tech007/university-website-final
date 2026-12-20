import { Router } from 'express';
import * as dashboard from '../controllers/dashboardController.js';
import * as reports from '../controllers/reportController.js';
import * as users from '../controllers/userController.js';
import * as settings from '../controllers/settingsController.js';
import * as logs from '../controllers/logController.js';
import { protect } from '../middleware/auth.js';
import { requirePermission } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import { PERMISSIONS as P } from '../config/constants.js';
import {
  userCreateRules, userUpdateRules, idParam,
} from '../validators/index.js';

/* Dashboard */
export const dashboardRouter = Router();
dashboardRouter.use(protect);
dashboardRouter.get('/', requirePermission(P.DASHBOARD_VIEW), dashboard.dashboard);

/* Reports */
export const reportRouter = Router();
reportRouter.use(protect, requirePermission(P.REPORTS_READ));
reportRouter.get('/centres', reports.centreWiseReport);
reportRouter.get('/centres/export', reports.centreWiseExport);
reportRouter.get('/results', reports.resultReport);
reportRouter.get('/results/export', reports.resultReportExport);
reportRouter.get('/results/pdf', reports.resultReportPDF);
reportRouter.get('/admissions', reports.admissionReport);

/* Users */
export const userRouter = Router();
userRouter.use(protect);
userRouter.get('/roles', requirePermission(P.USERS_READ), users.roleOptions);
userRouter.get('/', requirePermission(P.USERS_READ), users.listUsers);
userRouter.post('/', requirePermission(P.USERS_WRITE), userCreateRules, validate, users.createUser);
userRouter.put('/:id', requirePermission(P.USERS_WRITE), idParam, userUpdateRules, validate, users.updateUser);
userRouter.patch('/:id/toggle', requirePermission(P.USERS_WRITE), idParam, validate, users.toggleUser);
userRouter.post('/:id/reset-password', requirePermission(P.USERS_WRITE), idParam, validate, users.resetUserPassword);
userRouter.delete('/:id', requirePermission(P.USERS_WRITE), idParam, validate, users.deleteUser);

/* Settings */
export const settingsRouter = Router();
settingsRouter.use(protect);
settingsRouter.get('/grades', requirePermission(P.EXAMS_READ), settings.getGrades);
settingsRouter.put('/grades', requirePermission(P.SETTINGS_WRITE), settings.updateGrades);
settingsRouter.post('/grades/reset', requirePermission(P.SETTINGS_WRITE), settings.resetGrades);

/* Activity logs */
export const logRouter = Router();
logRouter.use(protect, requirePermission(P.LOGS_READ));
logRouter.get('/', logs.listLogs);
logRouter.get('/filters', logs.logModules);
