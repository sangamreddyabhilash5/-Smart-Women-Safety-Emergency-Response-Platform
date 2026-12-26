import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  AlertOctagon,
  WifiOff,
  MapPin,
  Navigation,
  Bot,
  QrCode,
  FolderLock,
  PhoneCall,
  Users,
  Sun,
  Moon,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';

const FEATURES = [
  {
    icon: AlertOctagon,
    title: 'Instant Emergency SOS',
    desc: 'One-tap incident logging with GPS coordinates, trusted contact alerts, cancellation safety, and transparent delivery tracking.',
    color: 'from-red-500 to-rose-600',
  },
  {
    icon: WifiOff,
    title: 'Offline Emergency Mode & PWA',
    desc: 'IndexedDB-backed offline SOS queue, native SMS composer handoff, installable PWA, and automatic duplicate-safe reconnection sync.',
    color: 'from-amber-500 to-orange-600',
  },
  {
    icon: MapPin,
    title: 'Live Location & Safety Groups',
    desc: 'Permission-based GPS tracking via Socket.IO strictly scoped to private invite-code groups you authorize.',
    color: 'from-brand-600 to-indigo-600',
  },
  {
    icon: Navigation,
    title: 'Smart Journey Monitoring',
    desc: 'Set destinations, expected arrival times, periodic check-ins, and automated overdue alerts for trusted contacts.',
    color: 'from-fuchsia-600 to-roseaccent-500',
  },
  {
    icon: Bot,
    title: 'Multilingual AI Safety Guide',
    desc: 'Safety guidance in English, Telugu, and Hindi with optional Gemini/OpenAI integration and built-in offline safety playbook.',
    color: 'from-violet-600 to-brand-700',
  },
  {
    icon: QrCode,
    title: 'Revocable Emergency QR Card',
    desc: 'Printable personal card exposing only the emergency contacts and notes you explicitly approve—revocable with one click.',
    color: 'from-emerald-500 to-teal-600',
  },
  {
    icon: FolderLock,
    title: 'Secure Evidence Locker',
    desc: 'Authenticated uploads with SHA-256 integrity hashing linked to emergency incidents with strict owner-only access.',
    color: 'from-slate-600 to-slate-800',
  },
  {
    icon: PhoneCall,
    title: 'Fake Call & Voice SOS',
    desc: 'Local simulated incoming call screen and optional browser speech-phrase activation where supported.',
    color: 'from-pink-500 to-rose-600',
  },
  {
    icon: Users,
    title: 'Verified Community Reports',
    desc: 'Anonymous safety reporting moderated by administrators, clearly distinguishing verified public places from community reports.',
    color: 'from-purple-600 to-brand-800',
  },
];

export function LandingPage() {
  const { theme, toggleTheme } = useTheme();
  const { t } = useLanguage();

  return (
    <div className="min-h-screen bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/85 backdrop-blur dark:border-slate-800 dark:bg-slate-950/85">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <img src="/icons/safeher-icon.svg" alt="SafeHer" className="h-9 w-9 rounded-xl shadow" />
            <span className="text-xl font-extrabold tracking-tight text-brand-700 dark:text-brand-300">
              {t.brand}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={toggleTheme}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-900"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link to="/login" className="btn-secondary hidden sm:inline-flex">
              {t.nav.login}
            </Link>
            <Link to="/register" className="btn-primary">
              {t.nav.register}
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-50 via-white to-roseaccent-50 dark:from-slate-950 dark:via-brand-950/30 dark:to-slate-950">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:items-center lg:px-8 lg:py-28">
          <div>
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-brand-200 bg-brand-100/70 px-3.5 py-1.5 text-xs font-semibold text-brand-800 dark:border-brand-800 dark:bg-brand-950 dark:text-brand-200">
              <ShieldCheck className="h-4 w-4" />
              Offline-First PWA • Real-Time Safety • Multilingual
            </div>
            <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
              Personal safety built for{' '}
              <span className="bg-gradient-to-r from-brand-600 to-roseaccent-500 bg-clip-text text-transparent">
                real-world emergencies
              </span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-slate-600 dark:text-slate-300">
              SafeHer brings instant SOS logging, private live location sharing, smart journey monitoring, offline SMS fallback, AI guidance in English/Telugu/Hindi, and secure evidence storage into one privacy-first platform.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/register" className="btn-primary px-6 py-3 text-base">
                Create Free Safety Account
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/login" className="btn-secondary px-6 py-3 text-base">
                Open Dashboard
              </Link>
            </div>
            <div className="mt-8 grid grid-cols-3 gap-4 border-t border-slate-200/70 pt-6 dark:border-slate-800">
              <div>
                <p className="text-2xl font-extrabold text-brand-700 dark:text-brand-300">112</p>
                <p className="text-xs text-slate-500">National Emergency</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-roseaccent-600 dark:text-roseaccent-400">181</p>
                <p className="text-xs text-slate-500">Women Helpline</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-sos-600 dark:text-red-400">3 Langs</p>
                <p className="text-xs text-slate-500">EN • తెలుగు • हिंदी</p>
              </div>
            </div>
          </div>

          <div className="relative">
            <div className="card-surface p-6 sm:p-8 shadow-xl border-brand-100 dark:border-brand-900/50">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Emergency Control Preview
                  </p>
                  <p className="mt-0.5 text-lg font-bold">Ready for Offline & Online</p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                  ● PWA Protected
                </span>
              </div>

              <div className="my-8 flex flex-col items-center">
                <div className="relative flex h-36 w-36 items-center justify-center">
                  <span className="absolute inset-0 animate-pulse-ring rounded-full bg-red-500/30" />
                  <div className="relative flex h-28 w-28 flex-col items-center justify-center rounded-full bg-gradient-to-br from-sos-500 to-sos-700 text-white shadow-xl">
                    <span className="text-2xl font-black tracking-wider">SOS</span>
                    <span className="text-[10px] font-semibold uppercase opacity-90">Protected</span>
                  </div>
                </div>
                <p className="mt-4 text-center text-xs text-slate-500 dark:text-slate-400">
                  Explicit user confirmation • Honest delivery status • Offline IndexedDB queue
                </p>
              </div>

              <div className="space-y-2.5 text-sm">
                {[
                  'No plaintext passwords — bcrypt + JWT + Zod validation',
                  'Privacy-first location sharing (never public by default)',
                  'Transparent platform disclosures for browser SMS/GPS limits',
                ].map((line) => (
                  <div key={line} className="flex items-start gap-2 rounded-xl bg-slate-50 p-2.5 dark:bg-slate-800/60">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-200">{line}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            Complete Women Safety Ecosystem
          </h2>
          <p className="mt-3 text-slate-600 dark:text-slate-400">
            Engineered as a real full-stack application with MongoDB persistence, Socket.IO real-time updates, role-based administration, and resilient offline support.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="card-surface p-6 transition hover:-translate-y-0.5 hover:shadow-md">
                <div className={`mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${f.color} text-white shadow-sm`}>
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-bold">{f.title}</h3>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Transparency Banner */}
      <section className="border-t border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/50">
        <div className="mx-auto max-w-5xl px-4 py-12 text-center sm:px-6 lg:px-8">
          <h3 className="text-lg font-bold">Important Safety & Platform Transparency</h3>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            SafeHer is a web-based emergency assistance platform. A browser cannot guarantee silent SMS sending, background GPS when closed, or automatic emergency dispatch without network connectivity and verified agency integrations. Always call official emergency services directly (e.g., <strong>112</strong>, <strong>181</strong>, <strong>100</strong>, <strong>108</strong>) when in immediate danger.
          </p>
        </div>
      </section>

      <footer className="border-t border-slate-200 py-8 text-center text-xs text-slate-500 dark:border-slate-800">
        © {new Date().getFullYear()} SafeHer – Smart Women Safety & Emergency Response Platform
      </footer>
    </div>
  );
}
