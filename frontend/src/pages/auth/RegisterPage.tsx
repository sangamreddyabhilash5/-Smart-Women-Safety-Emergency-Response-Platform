import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { MailCheck, RefreshCw, Eye, EyeOff, ArrowRight, ShieldCheck, User, Phone, Mail, Lock } from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

const schema = z.object({
  fullName: z.string().min(2, 'Full name is required'),
  email: z.string().email('Enter a valid email address'),
  phone: z.string().min(7, 'Enter a valid phone number'),
  password: z
    .string()
    .min(8, 'Min 8 characters')
    .regex(/[A-Z]/, 'Include at least 1 uppercase letter')
    .regex(/[a-z]/, 'Include at least 1 lowercase letter')
    .regex(/[0-9]/, 'Include at least 1 number'),
  emergencyName: z.string().optional(),
  emergencyRelationship: z.string().optional(),
  emergencyPhone: z.string().optional(),
  emergencyEmail: z.string().email('Invalid email').optional().or(z.literal('')),
});
type FormData = z.infer<typeof schema>;

export function RegisterPage() {
  const navigate = useNavigate();
  const { login, refreshUser } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [otpStep, setOtpStep] = useState<{
    email: string;
    emailDeliveryStatus?: string;
    devOtp?: string;
    note?: string;
  } | null>(null);
  const [otpValue, setOtpValue] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendInfo, setResendInfo] = useState<string | null>(null);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: FormData) => {
    setServerError(null);
    try {
      const payload = {
        fullName: values.fullName,
        email: values.email,
        phone: values.phone,
        password: values.password,
        emergencyContact:
          values.emergencyName && values.emergencyPhone
            ? {
                name: values.emergencyName,
                relationship: values.emergencyRelationship || 'Family',
                phone: values.emergencyPhone,
                email: values.emergencyEmail || '',
              }
            : undefined,
      };
      const res = await api.post('/auth/register', payload);
      login(res.data.token, res.data.user);
      setOtpStep({
        email: values.email,
        emailDeliveryStatus: res.data.verification?.emailDeliveryStatus,
        devOtp: res.data.verification?.devOtpPreview,
        note: res.data.verification?.note || res.data.verification?.emailDeliveryDetail,
      });
      setResendCooldown(30);
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Registration failed.'));
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpStep) return;
    setVerifying(true);
    setServerError(null);
    try {
      await api.post('/auth/verify-email', { email: otpStep.email, otp: otpValue.trim() });
      await refreshUser();
      navigate('/dashboard');
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'OTP verification failed.'));
    } finally {
      setVerifying(false);
    }
  };

  const handleResendOtp = async () => {
    if (!otpStep || resendCooldown > 0) return;
    setResending(true);
    setServerError(null);
    setResendInfo(null);
    try {
      const res = await api.post('/auth/send-verification-otp');
      setOtpStep((prev) =>
        prev
          ? {
              ...prev,
              emailDeliveryStatus: res.data.emailDeliveryStatus,
              devOtp: res.data.devOtpPreview,
              note: res.data.emailDeliveryDetail || prev.note,
            }
          : prev
      );
      setResendCooldown(30);
      if (res.data.emailDeliveryStatus === 'sent') {
        setResendInfo(`A fresh 6-digit OTP was sent to ${otpStep.email}.`);
      } else {
        setServerError(
          res.data.emailDeliveryStatus === 'failed'
            ? `Failed to send OTP email: ${res.data.emailDeliveryDetail || 'Check SMTP_USER and SMTP_PASS on the server.'}`
            : 'SMTP is not configured on the server; configure SMTP credentials for real email delivery.'
        );
      }
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Could not resend OTP.'));
    } finally {
      setResending(false);
    }
  };

  if (otpStep) {
    const emailSent = otpStep.emailDeliveryStatus === 'sent';
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-50 via-white to-roseaccent-50 p-4 dark:from-slate-950 dark:via-slate-900 dark:to-brand-950/30">
        <div className="card-surface w-full max-w-md p-8 shadow-xl">
          <div className="text-center">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-600 to-roseaccent-500 text-white shadow">
              <MailCheck className="h-7 w-7" />
            </div>
            <p className="text-xs font-bold uppercase tracking-widest text-brand-500">Step 2 of 2</p>
            <h1 className="mt-1 text-2xl font-extrabold">Confirm Your Email</h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              {emailSent ? (
                <>
                  We sent a 6-digit confirmation OTP to <strong>{otpStep.email}</strong>. Check your inbox (and spam folder).
                </>
              ) : (
                <>
                  Enter the 6-digit confirmation OTP for <strong>{otpStep.email}</strong>.
                </>
              )}
            </p>
          </div>

          {!emailSent && (
            <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-left text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
              <p className="font-bold">
                {otpStep.emailDeliveryStatus === 'failed'
                  ? otpStep.devOtp
                    ? 'SMTP Email Delivery Failed — Local Dev OTP:'
                    : 'Could Not Send OTP Email'
                  : otpStep.devOtp
                  ? 'SMTP Not Configured Yet — Local Dev OTP:'
                  : 'Email Service Not Configured'}
              </p>
              {otpStep.devOtp && (
                <p className="mt-1 font-mono text-lg font-extrabold tracking-widest">{otpStep.devOtp}</p>
              )}
              <p className="mt-1 opacity-85">
                {otpStep.emailDeliveryStatus === 'failed'
                  ? otpStep.note || 'Check SMTP_USER and SMTP_PASS (Gmail App Password) on the backend server.'
                  : 'To send real-time OTPs to Gmail/email, add SMTP_HOST, SMTP_USER, and SMTP_PASS in backend environment variables.'}
              </p>
            </div>
          )}

          {resendInfo && (
            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
              {resendInfo}
            </div>
          )}

          {serverError && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              {serverError}
            </div>
          )}

          <form onSubmit={handleVerifyOtp} className="mt-5 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                6-Digit Verification Code
              </label>
              <input
                className="input-field text-center font-mono text-xl font-bold tracking-[0.45em]"
                maxLength={6}
                inputMode="numeric"
                placeholder="000000"
                value={otpValue}
                onChange={(e) => setOtpValue(e.target.value.replace(/\D/g, ''))}
              />
            </div>

            <button
              type="submit"
              disabled={verifying || otpValue.trim().length !== 6}
              className="btn-primary w-full py-3"
            >
              {verifying ? 'Verifying...' : 'Confirm OTP & Open Dashboard'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-5 flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={handleResendOtp}
              disabled={resending || resendCooldown > 0}
              className="inline-flex items-center gap-1.5 font-semibold text-brand-500 hover:underline disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${resending ? 'animate-spin' : ''}`} />
              {resendCooldown > 0 ? `Resend OTP in ${resendCooldown}s` : 'Resend OTP to Email'}
            </button>

            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="font-semibold text-slate-500 hover:underline"
            >
              Verify later →
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-50 via-white to-roseaccent-50 p-4 py-8 dark:from-slate-950 dark:via-slate-900 dark:to-brand-950/30">
      <div className="card-surface w-full max-w-xl p-6 sm:p-7 shadow-xl">
        <div className="mb-5 text-center">
          <Link to="/" className="inline-block">
            <img src="/icons/safeher-icon.svg" alt="SafeHer" className="mx-auto mb-2.5 h-10 w-10 rounded-xl shadow" />
          </Link>
          <p className="text-xs font-bold uppercase tracking-widest text-brand-500">Step 1 of 2</p>
          <h1 className="mt-1 text-2xl font-extrabold">Create Your SafeHer Account</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Set up your profile and optional primary emergency contact
          </p>
        </div>

        {serverError && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Full Name *
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input className="input-field pl-10" placeholder="Enter your full name" {...register('fullName')} />
              </div>
              {errors.fullName && <p className="mt-1 text-xs text-red-600">{errors.fullName.message}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Phone Number *
              </label>
              <div className="relative">
                <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input className="input-field pl-10" placeholder="Enter 10-digit mobile number" {...register('phone')} />
              </div>
              {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone.message}</p>}
            </div>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Email Address *
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  className="input-field pl-10"
                  placeholder="Enter your email address"
                  {...register('email')}
                />
              </div>
              {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Password *
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="input-field pl-10 pr-10"
                  placeholder="8+ chars (A-Z, a-z, 0-9)"
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>}
            </div>
          </div>

          <div className="rounded-xl border border-brand-200/80 bg-brand-50/50 p-3.5 dark:border-brand-900 dark:bg-brand-950/30">
            <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-brand-700 dark:text-brand-300">
              Primary Emergency Contact (Optional)
            </h3>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <input className="input-field" placeholder="Trusted contact name" {...register('emergencyName')} />
              <input
                className="input-field"
                placeholder="Relationship (Mother, Sister...)"
                {...register('emergencyRelationship')}
              />
              <input className="input-field" placeholder="Contact mobile number" {...register('emergencyPhone')} />
              <input
                className="input-field"
                placeholder="Contact email (for SOS alerts)"
                {...register('emergencyEmail')}
              />
            </div>
          </div>

          <button type="submit" disabled={isSubmitting} className="btn-primary w-full py-3">
            {isSubmitting ? 'Creating Account & Sending OTP...' : 'Continue to Email OTP Verification'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-5 flex items-center justify-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <ShieldCheck className="h-4 w-4 text-emerald-500" />
          <span>Step 2 verifies your email with a 6-digit OTP</span>
        </div>

        <p className="mt-4 text-center text-sm text-slate-600 dark:text-slate-400">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-brand-500 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
