import { Router } from 'express';
import * as journeyCtrl from '../controllers/journeyController';
import * as reportCtrl from '../controllers/reportController';
import * as notifCtrl from '../controllers/notificationController';
import * as evidenceCtrl from '../controllers/evidenceController';
import * as qrCtrl from '../controllers/qrController';
import * as aiCtrl from '../controllers/aiController';
import * as placesCtrl from '../controllers/placesController';
import * as adminCtrl from '../controllers/adminController';
import { authenticate, authorize } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { uploadMiddleware } from '../middleware/upload';
import { aiChatSchema, createJourneySchema, qrUpdateSchema } from '../validations/schemas';

export const journeyRoutes = Router();
journeyRoutes.use(authenticate);
journeyRoutes.get('/', journeyCtrl.listJourneys);
journeyRoutes.post('/', validate(createJourneySchema), journeyCtrl.startJourney);
journeyRoutes.patch('/:id/location', journeyCtrl.updateJourneyProgress);
journeyRoutes.post('/:id/checkin', journeyCtrl.checkInJourney);
journeyRoutes.post('/:id/extend', journeyCtrl.extendJourneyTimer);
journeyRoutes.post('/:id/check-timer', journeyCtrl.checkMyJourneyTimer);
journeyRoutes.post('/:id/complete', journeyCtrl.completeJourney);
journeyRoutes.post('/:id/cancel', journeyCtrl.cancelJourney);
journeyRoutes.post('/check-overdue', authorize('admin'), journeyCtrl.triggerOverdueCheck);

export const reportRoutes = Router();
reportRoutes.get('/public', reportCtrl.listPublicReports);
reportRoutes.get('/:id/image', reportCtrl.getReportImage);
reportRoutes.use(authenticate);
reportRoutes.get('/mine', reportCtrl.listMyReports);
reportRoutes.post('/', uploadMiddleware.single('image'), reportCtrl.createReport);

export const notificationRoutes = Router();
notificationRoutes.use(authenticate);
notificationRoutes.get('/', notifCtrl.listNotifications);
notificationRoutes.patch('/read-all', notifCtrl.markAllAsRead);
notificationRoutes.patch('/:id/read', notifCtrl.markAsRead);

export const evidenceRoutes = Router();
evidenceRoutes.use(authenticate);
evidenceRoutes.get('/', evidenceCtrl.listEvidence);
evidenceRoutes.post('/', uploadMiddleware.single('file'), evidenceCtrl.uploadEvidence);
evidenceRoutes.get('/:id/download', evidenceCtrl.downloadEvidence);
evidenceRoutes.delete('/:id', evidenceCtrl.deleteEvidence);

export const qrRoutes = Router();
qrRoutes.get('/public/:token', qrCtrl.getPublicQRInfo);
qrRoutes.use(authenticate);
qrRoutes.get('/me', qrCtrl.getMyQR);
qrRoutes.put('/me', validate(qrUpdateSchema), qrCtrl.upsertMyQR);
qrRoutes.post('/me/rotate', qrCtrl.rotateQrToken);

export const aiRoutes = Router();
aiRoutes.use(authenticate);
aiRoutes.post('/chat', validate(aiChatSchema), aiCtrl.chatWithAssistant);

export const placesRoutes = Router();
placesRoutes.use(authenticate);
placesRoutes.get('/nearby', placesCtrl.getNearbyPlaces);

export const adminRoutes = Router();
adminRoutes.use(authenticate, authorize('admin'));
adminRoutes.get('/stats', adminCtrl.getAdminStats);
adminRoutes.get('/users', adminCtrl.listUsers);
adminRoutes.patch('/users/:id', adminCtrl.updateUserStatus);
adminRoutes.get('/incidents', adminCtrl.listAllIncidents);
adminRoutes.get('/reports', adminCtrl.listAllReports);
adminRoutes.patch('/reports/:id/moderate', adminCtrl.moderateReport);
adminRoutes.get('/audit-logs', adminCtrl.getAuditLogs);
adminRoutes.get('/settings', adminCtrl.getSettings);
adminRoutes.put('/settings', adminCtrl.updateSettings);
adminRoutes.get('/export-summary', adminCtrl.exportSummaryReport);
