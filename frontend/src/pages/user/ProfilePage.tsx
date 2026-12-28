import { useState } from 'react';
import { User as UserIcon, CheckCircle2, Mail } from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';

export function ProfilePage() {
  const { user, setUser, refreshUser } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [otp, setOtp] = useState('');
  const [devOtp, setDevOtp] = useState<string | undefined>();
  const [showOtpBox, setShowOtpBox] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      const res = await api.patch('/users/profile', { fullName, phone });
      setUser(res.data.user);
      setMessage('Profile updated successfully.');
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const requestVerification = async () => {
    setError(null);
    setMessage(null);
    try {
      const res = await api.post('/auth/send-verification-otp');
      setShowOtpBox(true);
      setDevOtp(res.data.devOtpPreview);
      if (res.data.emailDeliveryStatus === 'failed') {
        setError(
          `Failed to send OTP email: ${res.data.emailDeliveryDetail || 'Check SMTP_USER / SMTP_PASS on the backend server.'}`
        );
      } else {
        setMessage(res.data.message);
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to send verification OTP.'));
    }
  };

  const confirmVerification = async () => {
    try {
      await api.post('/auth/verify-email', { email: user?.email, otp });
      await refreshUser();
      setShowOtpBox(false);
      setMessage('Email verified!');
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 animate-fade-in">
      <div className="card-surface p-6">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-600 to-roseaccent-500 text-2xl font-extrabold text-white">
            {user?.fullName?.charAt(0).toUpperCase() || <UserIcon />}
          </div>
          <div>
            <h1 className="text-xl font-extrabold">{user?.fullName}</h1>
            <p className="text-sm text-slate-500">{user?.email}</p>
            <div className="mt-1 flex items-center gap-2 text-xs">
              <span className="rounded-full bg-brand-100 px-2 py-0.5 font-semibold capitalize text-brand-700">
                {user?.role}
              </span>
              {user?.isVerified ? (
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-600">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Verified
                </span>
              ) : (
                <button onClick={requestVerification} className="inline-flex items-center gap-1 font-semibold text-amber-600 hover:underline">
                  <Mail className="h-3.5 w-3.5" /> Verify Email
                </button>
              )}
            </div>
          </div>
        </div>

        {showOtpBox && (
          <div className="mt-4 space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs dark:border-amber-800 dark:bg-amber-950/40">
            {devOtp && <p>Dev Mode OTP: <strong className="font-mono">{devOtp}</strong></p>}
            <div className="flex gap-2">
              <input className="input-field font-mono" maxLength={6} placeholder="Enter 6-digit OTP" value={otp} onChange={(e) => setOtp(e.target.value)} />
              <button onClick={confirmVerification} className="btn-primary whitespace-nowrap">
                Verify
              </button>
            </div>
          </div>
        )}
      </div>

      {message && <div className="rounded-xl bg-emerald-50 p-3 text-xs font-medium text-emerald-700">{message}</div>}
      {error && <div className="rounded-xl bg-red-50 p-3 text-xs font-medium text-red-700">{error}</div>}

      <form onSubmit={handleSave} className="card-surface space-y-4 p-6">
        <h2 className="text-base font-bold">Edit Profile Information</h2>
        <div>
          <label className="mb-1 block text-xs font-semibold">Full Name</label>
          <input className="input-field" value={fullName} onChange={(e) => setFullName(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold">Phone Number</label>
          <input className="input-field" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold">Email Address (read-only)</label>
          <input className="input-field opacity-70" disabled value={user?.email || ''} />
        </div>
        <button type="submit" className="btn-primary">
          Save Profile
        </button>
      </form>
    </div>
  );
}
