import { useEffect, useRef, useState } from 'react';
import { Phone, PhoneOff, Volume2, VolumeX, X } from 'lucide-react';

interface FakeCallModalProps {
  open: boolean;
  onClose: () => void;
}

const CALLER_PRESETS = [
  { name: 'Mom', label: 'Mom (Mobile)' },
  { name: 'Dad', label: 'Dad (Mobile)' },
  { name: 'Sister', label: 'Sister (Mobile)' },
  { name: 'Office Manager', label: 'Work' },
];

export function FakeCallModal({ open, onClose }: FakeCallModalProps) {
  const [callerName, setCallerName] = useState('Mom');
  const [callerNumber, setCallerNumber] = useState('Mobile');
  const [delaySeconds, setDelaySeconds] = useState(5);
  const [ringtoneEnabled, setRingtoneEnabled] = useState(true);
  const [phase, setPhase] = useState<'setup' | 'countdown' | 'ringing' | 'active'>('setup');
  const [countdown, setCountdown] = useState(0);
  const [callSeconds, setCallSeconds] = useState(0);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const stopRingtone = () => {
    navigator.vibrate?.(0);
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  };

  useEffect(() => {
    if (!open) {
      stopRingtone();
      setPhase('setup');
      setCountdown(0);
      setCallSeconds(0);
    }
  }, [open]);

  // Countdown timer before simulated ring
  useEffect(() => {
    if (phase !== 'countdown') return;
    if (countdown <= 0) {
      setPhase('ringing');
      return;
    }
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, countdown]);

  // Play gentle Web Audio API ringtone + vibration while ringing
  useEffect(() => {
    if (phase !== 'ringing') {
      stopRingtone();
      return;
    }

    if (navigator.vibrate) {
      navigator.vibrate([500, 300, 500, 300, 500]);
    }

    if (!ringtoneEnabled) return;

    const AudioCtx =
      window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    audioCtxRef.current = ctx;

    const playRingBurst = () => {
      if (ctx.state === 'closed') return;
      const now = ctx.currentTime;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      osc1.type = 'sine';
      osc2.type = 'sine';
      osc1.frequency.setValueAtTime(440, now);
      osc2.frequency.setValueAtTime(480, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.15, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);
      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 1.15);
      osc2.stop(now + 1.15);
    };

    playRingBurst();
    const interval = setInterval(playRingBurst, 2200);
    return () => {
      clearInterval(interval);
      stopRingtone();
    };
  }, [phase, ringtoneEnabled]);

  useEffect(() => {
    if (phase !== 'active') return;
    const interval = setInterval(() => setCallSeconds((s) => s + 1), 1000);
    return () => clearInterval(interval);
  }, [phase]);

  if (!open) return null;

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  if (phase === 'ringing' || phase === 'active') {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-gradient-to-b from-slate-900 via-brand-950 to-slate-950 px-6 py-14 text-white">
        <div className="text-center">
          <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-roseaccent-300">
            Simulated Call (Local SafeHer Feature)
          </p>
          <h2 className="text-3xl font-bold">{callerName}</h2>
          <p className="mt-1 text-slate-300">{callerNumber}</p>
          <p className="mt-4 text-sm text-brand-200">
            {phase === 'ringing' ? 'Incoming call...' : `Connected • ${formatTimer(callSeconds)}`}
          </p>
        </div>

        <div className="relative flex h-28 w-28 items-center justify-center rounded-full bg-brand-600/30 text-4xl font-bold ring-4 ring-brand-400/40">
          {phase === 'ringing' && (
            <span className="absolute inset-0 animate-pulse-ring rounded-full bg-brand-400/30" />
          )}
          {callerName.charAt(0).toUpperCase()}
        </div>

        <div className="flex items-center gap-12">
          {phase === 'ringing' ? (
            <>
              <button
                onClick={() => {
                  stopRingtone();
                  setPhase('setup');
                  onClose();
                }}
                className="flex h-16 w-16 items-center justify-center rounded-full bg-red-600 shadow-lg hover:bg-red-700"
                aria-label="Reject simulated call"
              >
                <PhoneOff className="h-7 w-7" />
              </button>
              <button
                onClick={() => {
                  stopRingtone();
                  setPhase('active');
                }}
                className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500 shadow-lg hover:bg-emerald-600"
                aria-label="Accept simulated call"
              >
                <Phone className="h-7 w-7" />
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => setRingtoneEnabled((r) => !r)}
                className="flex h-14 w-14 items-center justify-center rounded-full bg-white/15"
                aria-label="Toggle audio"
              >
                {ringtoneEnabled ? <Volume2 className="h-6 w-6" /> : <VolumeX className="h-6 w-6" />}
              </button>
              <button
                onClick={() => {
                  setPhase('setup');
                  onClose();
                }}
                className="flex h-16 w-16 items-center justify-center rounded-full bg-red-600 shadow-lg hover:bg-red-700"
                aria-label="End simulated call"
              >
                <PhoneOff className="h-7 w-7" />
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <div className="card-surface w-full max-w-md p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold">Fake Incoming Call</h3>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mb-4 rounded-xl bg-brand-50 p-3 text-xs text-brand-800 dark:bg-brand-950/50 dark:text-brand-200">
          Triggers a realistic simulated incoming call screen with ringtone &amp; vibration to help you exit uncomfortable situations discreetly.
        </p>

        {phase === 'countdown' ? (
          <div className="py-8 text-center">
            <p className="text-sm text-slate-500">Incoming simulated call in</p>
            <p className="mt-2 text-5xl font-extrabold text-brand-600">{countdown}s</p>
            <button onClick={() => setPhase('setup')} className="btn-secondary mt-6">
              Cancel Timer
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {CALLER_PRESETS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => {
                    setCallerName(p.name);
                    setCallerNumber(p.label);
                  }}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                    callerName === p.name
                      ? 'border-brand-600 bg-brand-600 text-white'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Caller Name
              </label>
              <input
                className="input-field"
                value={callerName}
                onChange={(e) => setCallerName(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Caller Label / Number (Display Only)
              </label>
              <input
                className="input-field"
                value={callerNumber}
                onChange={(e) => setCallerNumber(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Delay Before Ringing
              </label>
              <select
                className="input-field"
                value={delaySeconds}
                onChange={(e) => setDelaySeconds(Number(e.target.value))}
              >
                <option value={0}>Ring Immediately</option>
                <option value={5}>5 seconds</option>
                <option value={15}>15 seconds</option>
                <option value={30}>30 seconds</option>
                <option value={60}>1 minute</option>
              </select>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={ringtoneEnabled}
                onChange={(e) => setRingtoneEnabled(e.target.checked)}
              />
              Play ringtone sound while ringing
            </label>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPhase('ringing')}
                className="btn-secondary flex-1"
              >
                Ring Now
              </button>
              <button
                type="button"
                onClick={() => {
                  setCountdown(delaySeconds);
                  setPhase(delaySeconds === 0 ? 'ringing' : 'countdown');
                }}
                className="btn-primary flex-1"
              >
                <Phone className="h-4 w-4" />
                {delaySeconds === 0 ? 'Start Call' : `Start (${delaySeconds}s)`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
