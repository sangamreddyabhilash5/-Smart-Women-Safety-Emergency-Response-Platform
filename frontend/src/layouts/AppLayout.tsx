import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  AlertOctagon,
  MapPin,
  Users,
  Shield,
  Navigation,
  Bot,
  Hospital,
  MessageSquareWarning,
  QrCode,
  FolderLock,
  History,
  User,
  Settings,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
  Wifi,
  WifiOff,
  Globe,
  ShieldAlert,
  FileCheck2,
  UserCog,
  PhoneCall,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { useOffline } from '../context/OfflineContext';
import { OfflineBanner } from '../components/common/OfflineBanner';
import { FakeCallModal } from '../components/sos/FakeCallModal';
import type { Language } from '../types';

export function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { language, setLanguage, t } = useLanguage();
  const { isOnline, pendingEvents } = useOffline();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [fakeCallOpen, setFakeCallOpen] = useState(false);

  const userNav = [
    { to: '/dashboard', label: t.nav.dashboard, icon: LayoutDashboard },
    { to: '/sos', label: t.nav.sos, icon: AlertOctagon, danger: true },
    { to: '/location', label: t.nav.location, icon: MapPin },
    { to: '/journey', label: t.nav.journey, icon: Navigation },
    { to: '/contacts', label: t.nav.contacts, icon: Users },
    { to: '/groups', label: t.nav.groups, icon: Shield },
    { to: '/places', label: t.nav.places, icon: Hospital },
    { to: '/ai-assistant', label: t.nav.ai, icon: Bot },
    { to: '/reports', label: t.nav.reports, icon: MessageSquareWarning },
    { to: '/qr-card', label: t.nav.qr, icon: QrCode },
    { to: '/evidence', label: t.nav.evidence, icon: FolderLock },
    { to: '/history', label: t.nav.history, icon: History },
    { to: '/profile', label: t.nav.profile, icon: User },
    { to: '/settings', label: t.nav.settings, icon: Settings },
  ];

  const adminNav: Array<{
    to: string;
    label: string;
    icon: typeof LayoutDashboard;
    danger?: boolean;
  }> = [
    { to: '/admin', label: t.nav.adminDashboard, icon: ShieldAlert },
    { to: '/admin/users', label: t.nav.adminUsers, icon: UserCog },
    { to: '/admin/incidents', label: t.nav.adminIncidents, icon: AlertOctagon },
    { to: '/admin/reports', label: t.nav.adminReports, icon: FileCheck2 },
  ];

  const navItems = user?.role === 'admin' ? [...adminNav, ...userNav] : userNav;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform dark:border-slate-800 dark:bg-slate-900 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-slate-800">
          <Link to="/dashboard" className="flex items-center gap-2.5">
            <img src="/icons/safeher-icon.svg" alt="SafeHer" className="h-9 w-9 rounded-xl shadow-sm" />
            <div>
              <span className="block text-lg font-extrabold tracking-tight text-brand-700 dark:text-brand-300">
                {t.brand}
              </span>
              <span className="block text-[10px] font-medium uppercase tracking-wider text-slate-400">
                Safety Platform
              </span>
            </div>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-slate-500 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'bg-gradient-to-r from-brand-600 to-roseaccent-500 text-white shadow-sm'
                    : item.danger
                    ? 'text-sos-600 hover:bg-sos-50 dark:text-red-400 dark:hover:bg-red-950/40'
                    : 'text-slate-600 hover:bg-brand-50 hover:text-brand-700 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-100 p-3 dark:border-slate-800">
          <div className="mb-2 flex items-center gap-2.5 rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">
              {user?.fullName?.charAt(0).toUpperCase() || 'U'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold">{user?.fullName}</p>
              <p className="truncate text-[11px] capitalize text-slate-500">{user?.role}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 hover:bg-red-50 hover:text-red-600 dark:text-slate-300 dark:hover:bg-red-950/40"
          >
            <LogOut className="h-4 w-4" />
            {t.nav.logout}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                isOnline
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
              }`}
            >
              {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              <span>{isOnline ? t.status.online : t.status.offline}</span>
              {pendingEvents.length > 0 && (
                <span className="ml-1 rounded-full bg-brand-600 px-1.5 text-[10px] text-white">
                  {pendingEvents.length}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 rounded-xl border border-slate-200 px-2 py-1 dark:border-slate-700">
              <Globe className="h-3.5 w-3.5 text-slate-400" />
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as Language)}
                className="bg-transparent text-xs font-semibold focus:outline-none"
                aria-label="Language"
              >
                <option value="en">EN</option>
                <option value="te">తెలుగు</option>
                <option value="hi">हिंदी</option>
              </select>
            </div>

            <button
              onClick={toggleTheme}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <button
              onClick={() => setFakeCallOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-brand-200 bg-brand-50 px-3 py-2 text-xs font-semibold text-brand-700 hover:bg-brand-100 dark:border-brand-800 dark:bg-brand-950/60 dark:text-brand-300"
              title="Launch simulated incoming call"
            >
              <PhoneCall className="h-4 w-4" />
              <span className="hidden sm:inline">{t.dashboard.fakeCall}</span>
            </button>

            <Link
              to="/sos"
              className="inline-flex items-center gap-1.5 rounded-xl bg-sos-600 px-3 py-2 text-xs font-bold text-white shadow-sm hover:bg-sos-700"
            >
              <AlertOctagon className="h-4 w-4" />
              <span className="hidden sm:inline">SOS</span>
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 pb-20 lg:p-6 lg:pb-8">
          <OfflineBanner />
          {children}
        </main>
      </div>
      <FakeCallModal open={fakeCallOpen} onClose={() => setFakeCallOpen(false)} />
    </div>
  );
}
