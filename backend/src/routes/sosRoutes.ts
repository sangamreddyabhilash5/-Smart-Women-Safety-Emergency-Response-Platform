import { Router } from 'express';
import * as sosCtrl from '../controllers/sosController';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { sosLimiter } from '../middleware/rateLimit';
import { createSosSchema, syncSosSchema, updateSosStatusSchema } from '../validations/schemas';

const router = Router();

router.use(authenticate);
router.post('/', sosLimiter, validate(createSosSchema), sosCtrl.triggerSOS);
router.post('/sync', validate(syncSosSchema), sosCtrl.syncOfflineSOS);
router.get('/', sosCtrl.listMyIncidents);
router.get('/:id', sosCtrl.getIncidentById);
router.patch('/:id/status', validate(updateSosStatusSchema), sosCtrl.updateIncidentStatus);

export default router;
