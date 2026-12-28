import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/User';
import { TrustedContact } from '../models/TrustedContact';
import { PlatformSetting } from '../models/PlatformSetting';
import { signAccessToken } from '../middleware/auth';
import { AppError, asyncHandler } from '../utils/errors';
import { generateOtp, sha256 } from '../utils/inviteCode';
import { sendEmail } from '../services/emailService';
import { env } from '../config/env';
import { recordAudit } from '../utils/audit';

export const register = asyncHandler(async (req: Request, res: Response) => {
  const { fullName, email, phone, password, language, emergencyContact } = req.body;

  const settings = await PlatformSetting.findOne({ key: 'global' });
  if (settings && !settings.allowPublicRegistration) {
    throw new AppError('Public registration is currently disabled by an administrator.', 403);
  }

  const normalizedEmail = email.toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new AppError('An account with this email already exists.', 409, 'EMAIL_EXISTS');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const otp = generateOtp();
  const otpHash = sha256(otp);

  const user = await User.create({
    fullName,
    email: normalizedEmail,
    phone,
    passwordHash,
    language: language || 'en',
    role: 'user', // Never allow self-registration as admin
    emailOtpHash: otpHash,
    emailOtpExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
  });

  if (emergencyContact && emergencyContact.name && emergencyContact.phone) {
    await TrustedContact.create({
      userId: user._id,
      name: emergencyContact.name,
      relationship: emergencyContact.relationship || 'Emergency Contact',
      phone: emergencyContact.phone,
      email: emergencyContact.email || undefined,
      isPrimary: true,
    });
  }

  const emailRes = await sendEmail({
    to: normalizedEmail,
    subject: 'Verify your SafeHer account — OTP Code',
    text: `Hello ${fullName},\n\nYour SafeHer email verification OTP is: ${otp}\nIt expires in 15 minutes.\n\nIf you did not create this account, please ignore this email.`,
    html: `<div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:16px">
      <h2 style="color:#7e22ce;margin:0 0 8px">SafeHer Email Verification</h2>
      <p style="color:#334155;font-size:14px">Hello ${fullName},</p>
      <p style="color:#334155;font-size:14px">Use this 6-digit OTP to confirm your SafeHer account:</p>
      <div style="margin:20px 0;padding:16px;background:#faf5ff;border-radius:12px;text-align:center;font-size:28px;font-weight:800;letter-spacing:8px;color:#581c87">${otp}</div>
      <p style="color:#64748b;font-size:12px">This code expires in 15 minutes. If you did not register, ignore this email.</p>
    </div>`,
  });

  const token = signAccessToken(user._id.toString(), user.role);

  await recordAudit({
    actorId: user._id.toString(),
    actorRole: 'user',
    action: 'user.register',
    targetType: 'User',
    targetId: user._id.toString(),
    summary: `Registered account ${normalizedEmail}`,
    ipAddress: req.ip,
  });

  res.status(201).json({
    success: true,
    message: 'Account created successfully.',
    token,
    user: user.toJSON(),
    verification: {
      emailDeliveryStatus: emailRes.status,
      emailDeliveryDetail: emailRes.detail,
      // Only expose OTP in non-production environments when SMTP is unconfigured/failed for testing
      devOtpPreview: !env.isProd && emailRes.status !== 'sent' ? otp : undefined,
      note:
        emailRes.status === 'sent'
          ? 'Verification OTP sent to your email address.'
          : emailRes.status === 'failed'
          ? `Email delivery failed: ${emailRes.detail}`
          : 'SMTP is not configured on this server; configure SMTP credentials in .env for real email OTP delivery.',
    },
  });
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');

  if (!user || !(await user.comparePassword(password))) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  if (!user.isActive) {
    throw new AppError('Your account has been deactivated. Contact support.', 403, 'ACCOUNT_DEACTIVATED');
  }

  user.lastActiveAt = new Date();
  await user.save();

  const token = signAccessToken(user._id.toString(), user.role);

  res.json({
    success: true,
    message: 'Login successful.',
    token,
    user: user.toJSON(),
  });
});

export const logout = asyncHandler(async (_req: Request, res: Response) => {
  // Stateless JWT logout; client clears token. Provided for complete auth API lifecycle.
  res.json({
    success: true,
    message: 'Logged out successfully. Clear your session token on the client.',
  });
});

export const getMe = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findById(req.user!.id);
  if (!user) throw new AppError('User not found.', 404);
  res.json({ success: true, user: user.toJSON() });
});

export const sendVerificationOtp = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findById(req.user!.id);
  if (!user) throw new AppError('User not found.', 404);
  if (user.isVerified) {
    return res.json({ success: true, message: 'Email is already verified.' });
  }

  const otp = generateOtp();
  user.emailOtpHash = sha256(otp);
  user.emailOtpExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
  await user.save();

  const emailRes = await sendEmail({
    to: user.email,
    subject: 'Your SafeHer verification OTP',
    text: `Your verification OTP is ${otp}. Valid for 15 minutes.`,
    html: `<div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:16px">
      <h2 style="color:#7e22ce;margin:0 0 8px">SafeHer Verification Code</h2>
      <p style="color:#334155;font-size:14px">Your 6-digit confirmation OTP is:</p>
      <div style="margin:20px 0;padding:16px;background:#faf5ff;border-radius:12px;text-align:center;font-size:28px;font-weight:800;letter-spacing:8px;color:#581c87">${otp}</div>
      <p style="color:#64748b;font-size:12px">Valid for 15 minutes.</p>
    </div>`,
  });

  res.json({
    success: true,
    message: emailRes.status === 'sent' ? 'OTP sent to your email.' : 'OTP generated.',
    emailDeliveryStatus: emailRes.status,
    emailDeliveryDetail: emailRes.detail,
    devOtpPreview: !env.isProd && emailRes.status !== 'sent' ? otp : undefined,
  });
});

export const verifyEmail = asyncHandler(async (req: Request, res: Response) => {
  const { email, otp } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() }).select(
    '+emailOtpHash +emailOtpExpiresAt'
  );

  if (!user || !user.emailOtpHash || !user.emailOtpExpiresAt) {
    throw new AppError('Invalid verification request.', 400);
  }
  if (user.emailOtpExpiresAt < new Date()) {
    throw new AppError('OTP has expired. Request a new code.', 400, 'OTP_EXPIRED');
  }
  if (sha256(otp) !== user.emailOtpHash) {
    throw new AppError('Incorrect OTP code.', 400, 'INVALID_OTP');
  }

  user.isVerified = true;
  user.emailOtpHash = undefined;
  user.emailOtpExpiresAt = undefined;
  await user.save();

  res.json({ success: true, message: 'Email verified successfully.', user: user.toJSON() });
});

export const forgotPassword = asyncHandler(async (req: Request, res: Response) => {
  const { email } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() });

  // Prevent user enumeration with uniform message
  if (!user) {
    return res.json({
      success: true,
      message: 'If an account matches that email, a password reset OTP has been generated.',
    });
  }

  const otp = generateOtp();
  user.resetOtpHash = sha256(otp);
  user.resetOtpExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
  await user.save();

  const emailRes = await sendEmail({
    to: user.email,
    subject: 'SafeHer Password Reset OTP',
    text: `Use this OTP to reset your SafeHer password: ${otp}\nIt expires in 15 minutes.`,
    html: `<div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:16px">
      <h2 style="color:#7e22ce;margin:0 0 8px">SafeHer Password Reset</h2>
      <p style="color:#334155;font-size:14px">Use this 6-digit OTP to reset your SafeHer password:</p>
      <div style="margin:20px 0;padding:16px;background:#faf5ff;border-radius:12px;text-align:center;font-size:28px;font-weight:800;letter-spacing:8px;color:#581c87">${otp}</div>
      <p style="color:#64748b;font-size:12px">This code expires in 15 minutes. If you did not request a password reset, ignore this email.</p>
    </div>`,
  });

  res.json({
    success: true,
    message:
      emailRes.status === 'sent'
        ? 'If an account matches that email, a password reset OTP has been sent to your inbox.'
        : 'If an account matches that email, a password reset OTP has been generated.',
    emailDeliveryStatus: emailRes.status,
    emailDeliveryDetail:
      emailRes.status === 'failed'
        ? emailRes.detail?.includes('535')
          ? 'Email server authentication failed (invalid Gmail App Password). Update SMTP_PASS and redeploy.'
          : emailRes.detail
        : undefined,
    devOtpPreview: !env.isProd && emailRes.status !== 'sent' ? otp : undefined,
  });
});

export const resetPassword = asyncHandler(async (req: Request, res: Response) => {
  const { email, otp, newPassword } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() }).select(
    '+resetOtpHash +resetOtpExpiresAt +passwordHash'
  );

  if (!user || !user.resetOtpHash || !user.resetOtpExpiresAt) {
    throw new AppError('Invalid or expired password reset request.', 400);
  }
  if (user.resetOtpExpiresAt < new Date()) {
    throw new AppError('Password reset OTP expired.', 400);
  }
  if (sha256(otp) !== user.resetOtpHash) {
    throw new AppError('Invalid reset OTP.', 400);
  }

  user.passwordHash = await bcrypt.hash(newPassword, 12);
  user.resetOtpHash = undefined;
  user.resetOtpExpiresAt = undefined;
  await user.save();

  await recordAudit({
    actorId: user._id.toString(),
    actorRole: user.role,
    action: 'user.password_reset',
    targetType: 'User',
    targetId: user._id.toString(),
    summary: `Password reset completed for ${user.email}`,
    ipAddress: req.ip,
  });

  res.json({ success: true, message: 'Password updated successfully. You may now log in.' });
});
