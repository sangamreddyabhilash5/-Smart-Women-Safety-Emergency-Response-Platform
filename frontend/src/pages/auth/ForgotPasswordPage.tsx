import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, getApiErrorMessage } from '../../services/api';

export function ForgotPasswordPage() {
  const [step, setStep] = useState<'request' | 'reset' | 'done'>('request');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [devOtp, setDevOtp] = useState<string | undefined>();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const requestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api.post('/auth/forgot-password', { email });
      if (res.data.emailDeliveryStatus === 'failed') {
        setError(
          res.data.emailDeliveryDetail ||
            'Could not send OTP email. Check SMTP_USER / SMTP_PASS (Gmail App Password) on the backend server.'
        );
        setMessage(null);
      } else {
        setMessage(res.data.message);
      }
      setDevOtp(res.data.devOtpPreview);
      setStep('reset');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const submitReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await api.post('/auth/reset-password', { email, otp, newPassword });
      setMessage(res.data.message);
      setStep('done');
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-50 via-white to-roseaccent-50 p-4 dark:from-slate-950 dark:to-brand-950/30">
      <div className="card-surface w-full max-w-md p-8 shadow-xl">
        <h1 className="text-2xl font-extrabold">Reset Password</h1>
        <p className="mt-1 text-sm text-slate-500">Recover your SafeHer account with an email OTP</p>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
            {error}
          </div>
        )}
        {message && (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
            {message}
          </div>
        )}
        {devOtp && (
          <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            Dev Mode OTP Preview: <strong className="font-mono">{devOtp}</strong>
          </div>
        )}

        {step === 'request' && (
          <form onSubmit={requestOtp} className="mt-5 space-y-4">
            <input
              type="email"
              required
              className="input-field"
              placeholder="Your registered email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <button disabled={busy} className="btn-primary w-full">
              {busy ? 'Sending...' : 'Send Reset OTP'}
            </button>
          </form>
        )}

        {step === 'reset' && (
          <form onSubmit={submitReset} className="mt-5 space-y-4">
            <input
              className="input-field font-mono tracking-widest"
              placeholder="6-digit OTP"
              maxLength={6}
              required
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
            />
            <input
              type="password"
              className="input-field"
              placeholder="New password (8+ chars, A-Z, a-z, 0-9)"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <button disabled={busy} className="btn-primary w-full">
              {busy ? 'Updating...' : 'Reset Password'}
            </button>
          </form>
        )}

        {step === 'done' && (
          <Link to="/login" className="btn-primary mt-5 w-full">
            Return to Sign In
          </Link>
        )}

        <p className="mt-5 text-center text-xs text-slate-500">
          <Link to="/login" className="font-semibold text-brand-600 hover:underline">
            Back to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
