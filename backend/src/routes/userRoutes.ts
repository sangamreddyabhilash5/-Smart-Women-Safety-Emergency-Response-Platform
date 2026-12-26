import { Router } from 'express';
import * as userCtrl from '../controllers/userController';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { updateProfileSchema, fcmTokenSchema, batteryUpdateSchema } from '../validations/schemas';

const router = Router();

router.use(authenticate);
router.get('/dashboard', userCtrl.getDashboardSummary);
router.patch('/profile', validate(updateProfileSchema), userCtrl.updateProfile);
router.post('/fcm-token', validate(fcmTokenSchema), userCtrl.registerFcmToken);
router.post('/battery', validate(batteryUpdateSchema), userCtrl.updateBatteryStatus);

export default router;
