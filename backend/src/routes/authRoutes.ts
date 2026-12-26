import { Router } from 'express';
import * as authCtrl from '../controllers/authController';
import { authenticate } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { authLimiter } from '../middleware/rateLimit';
import {
  registerSchema,
  loginSchema,
  verifyEmailSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from '../validations/schemas';

const router = Router();

router.post('/register', authLimiter, validate(registerSchema), authCtrl.register);
router.post('/login', authLimiter, validate(loginSchema), authCtrl.login);
router.post('/logout', authCtrl.logout);
router.get('/me', authenticate, authCtrl.getMe);
router.post('/send-verification-otp', authenticate, authLimiter, authCtrl.sendVerificationOtp);
router.post('/verify-email', authLimiter, validate(verifyEmailSchema), authCtrl.verifyEmail);
router.post('/forgot-password', authLimiter, validate(forgotPasswordSchema), authCtrl.forgotPassword);
router.post('/reset-password', authLimiter, validate(resetPasswordSchema), authCtrl.resetPassword);

export default router;
