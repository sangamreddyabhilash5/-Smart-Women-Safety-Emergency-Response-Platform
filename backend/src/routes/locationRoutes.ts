import { Router } from 'express';
import * as locCtrl from '../controllers/locationController';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { locationUpdateSchema } from '../validations/schemas';

const router = Router();

router.use(authenticate);
router.post('/update', validate(locationUpdateSchema), locCtrl.updateLocation);
router.patch('/sharing', locCtrl.toggleLocationSharing);
router.get('/history', locCtrl.getLocationHistory);
router.delete('/history', locCtrl.clearLocationHistory);
router.get('/shared', locCtrl.getAuthorizedSharedLocations);

export default router;
