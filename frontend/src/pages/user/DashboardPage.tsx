import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertOctagon,
  Battery,
  Bell,
  MapPin,
  Navigation,
  PhoneCall,
  Shield,
  Users,
  Wifi,
  WifiOff,
  CheckCheck,
  Hospital,
  Bot,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useOffline } from '../../context/OfflineContext';
import { useBattery } from '../../hooks/useBattery';
import { useGeolocation } from '../../hooks/useGeolocation';
import { StatusBadge } from '../../components/common/StatusBadge';
import { FakeCallModal } from '../../components/sos/FakeCallModal';
import type {
  AppNotification,
  EmergencyIncident,
  Journey,
  TrustedContact,
} from '../../types';

interface DashboardData {
  trustedContactsCount: number;
  trustedContacts: TrustedContact[];
  groupsCount: number;
  activeJourney: Journey | null;
  activeIncident: EmergencyIncident | null;
  recentIncidents: EmergencyIncident[];
  recentNotifications: AppNotification[];
  unreadNotifications: number;
}

export function DashboardPage() {
  const { user, refreshUser } = useAuth();
  const { t } = useLanguage();
  const { isOnline } = useOffline();
  const battery = useBattery();
  const geo = useGeolocation();
  const [data, setData] = useState<DashboardData | null>(null);
  const [fakeCallOpen, setFakeCallOpen] = useState(false);

  const loadDashboard = () => {
    api
      .get('/users/dashboard')
      .then((res) => setData(res.data.dashboard))
      .catch(() => {});
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  // Report low battery warning to backend when supported & online
  useEffect(() => {
    if (battery.supported && battery.level !== null && battery.charging !== null && isOnline) {
      api
        .post('/users/battery', {
          level: battery.level,
          charging: battery.charging,
          location: geo.coords
            ? { latitude: geo.coords.latitude, longitude: geo.coords.longitude }
            : undefined,
        })
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [battery.level, battery.charging, isOnline]);

  const markAllRead = async () => {
    await api.patch('/notifications/read-all');
    loadDashboard();
  };

  const toggleSharing = async () => {
    await api.patch('/locations/sharing', { enabled: !user?.locationSharingEnabled });
    await refreshUser();
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top Welcome Hero */}
      <div className="flex flex-col gap-5 rounded-3xl bg-gradient-to-r from-brand-700 via-brand-600 to-roseaccent-500 p-6 text-white shadow-lg sm:flex-row sm:items-center sm:justify-between lg:p-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-brand-100">
            SafeHer Command Center
          </p>
          <h1 className="mt-1 text-2xl font-extrabold sm:text-3xl">
            {t.common.welcome}, {user?.fullName?.split(' ')[0]}
          </h1>
          <p className="mt-1 text-sm text-brand-100">
            {user?.isVerified ? 'Email verified • ' : 'Email unverified • '}
            {user?.locationSharingEnabled ? t.status.sharingOn : t.status.sharingOff}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              onClick={toggleSharing}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-semibold backdrop-blur hover:bg-white/25"
            >
              <MapPin className="h-3.5 w-3.5" />
              {user?.locationSharingEnabled ? 'Stop Sharing Location' : 'Share Live Location'}
            </button>
            <button
              onClick={() => setFakeCallOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-semibold backdrop-blur hover:bg-white/25"
            >
              <PhoneCall className="h-3.5 w-3.5" />
              {t.dashboard.fakeCall}
            </button>
          </div>
        </div>

        <Link
          to="/sos"
          className="relative flex h-28 w-28 shrink-0 flex-col items-center justify-center self-start rounded-full bg-gradient-to-br from-sos-500 to-sos-700 text-white shadow-2xl ring-4 ring-white/30 transition hover:scale-105 sm:self-center"
        >
          <span className="absolute inset-0 animate-pulse-ring rounded-full bg-red-400/40" />
          <AlertOctagon className="relative h-7 w-7" />
          <span className="relative mt-0.5 text-lg font-black tracking-wider">SOS</span>
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card-surface p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">{t.dashboard.trustedContacts}</span>
            <Users className="h-4 w-4 text-brand-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold">{data?.trustedContactsCount ?? 0}</p>
          <Link to="/contacts" className="mt-2 inline-block text-xs font-semibold text-brand-600 hover:underline">
            Manage contacts →
          </Link>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">{t.dashboard.safetyGroups}</span>
            <Shield className="h-4 w-4 text-roseaccent-500" />
          </div>
          <p className="mt-2 text-2xl font-extrabold">{data?.groupsCount ?? 0}</p>
          <Link to="/groups" className="mt-2 inline-block text-xs font-semibold text-brand-600 hover:underline">
            Open safety groups →
          </Link>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">{t.dashboard.deviceStatus}</span>
            {isOnline ? <Wifi className="h-4 w-4 text-emerald-600" /> : <WifiOff className="h-4 w-4 text-amber-600" />}
          </div>
          <p className="mt-2 text-lg font-bold">{isOnline ? t.status.online : 'Offline'}</p>
          <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
            <Battery className="h-3.5 w-3.5" />
            {battery.supported && battery.level !== null
              ? `${battery.level}% ${battery.charging ? '(Charging)' : ''}`
              : 'Battery API unavailable'}
          </p>
        </div>

        <div className="card-surface p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Last Known GPS</span>
            <MapPin className="h-4 w-4 text-brand-600" />
          </div>
          <p className="mt-2 text-sm font-bold">
            {geo.coords || user?.lastKnownLocation
              ? `${(geo.coords || user!.lastKnownLocation!).latitude.toFixed(4)}, ${(
                  geo.coords || user!.lastKnownLocation!
                ).longitude.toFixed(4)}`
              : 'Not captured yet'}
          </p>
          <button
            onClick={geo.requestCurrentLocation}
            className="mt-2 text-xs font-semibold text-brand-600 hover:underline"
          >
            {geo.loading ? 'Locating...' : 'Refresh GPS →'}
          </button>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left 2 columns */}
        <div className="space-y-6 lg:col-span-2">
          {/* Quick Actions */}
          <div className="card-surface p-5">
            <h2 className="mb-4 text-base font-bold">{t.dashboard.quickActions}</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Link
                to="/journey"
                className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 p-4 text-center text-xs font-semibold transition hover:border-brand-400 hover:bg-brand-50 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                <Navigation className="h-5 w-5 text-brand-600" />
                {t.dashboard.startJourney}
              </Link>
              <Link
                to="/places"
                className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 p-4 text-center text-xs font-semibold transition hover:border-brand-400 hover:bg-brand-50 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                <Hospital className="h-5 w-5 text-emerald-600" />
                {t.nav.places}
              </Link>
              <Link
                to="/ai-assistant"
                className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 p-4 text-center text-xs font-semibold transition hover:border-brand-400 hover:bg-brand-50 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                <Bot className="h-5 w-5 text-roseaccent-500" />
                {t.nav.ai}
              </Link>
              <button
                onClick={() => setFakeCallOpen(true)}
                className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 p-4 text-center text-xs font-semibold transition hover:border-brand-400 hover:bg-brand-50 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                <PhoneCall className="h-5 w-5 text-amber-600" />
                {t.dashboard.fakeCall}
              </button>
            </div>
          </div>

          {/* Active Journey */}
          <div className="card-surface p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-bold">{t.dashboard.currentJourney}</h2>
              <Link to="/journey" className="text-xs font-semibold text-brand-600 hover:underline">
                Open Monitor
              </Link>
            </div>
            {data?.activeJourney ? (
              <div className="rounded-xl border border-brand-200 bg-brand-50/50 p-4 dark:border-brand-900 dark:bg-brand-950/30">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold">{data.activeJourney.title}</p>
                  <StatusBadge status={data.activeJourney.status} />
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  Destination: {data.activeJourney.destination.label}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  ETA: {new Date(data.activeJourney.expectedArrivalAt).toLocaleString()}
                </p>
              </div>
            ) : (
              <p className="text-sm text-slate-500">{t.dashboard.noActiveJourney}</p>
            )}
          </div>

          {/* Recent Emergency History */}
          <div className="card-surface p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-bold">{t.dashboard.emergencyHistory}</h2>
              <Link to="/history" className="text-xs font-semibold text-brand-600 hover:underline">
                View all
              </Link>
            </div>
            {data?.recentIncidents?.length ? (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.recentIncidents.map((inc) => (
                  <div key={inc._id} className="flex items-center justify-between py-3 text-sm">
                    <div>
                      <p className="font-semibold capitalize">{inc.triggerType.replace('-', ' ')} SOS</p>
                      <p className="text-xs text-slate-500">
                        {new Date(inc.triggeredAt).toLocaleString()}
                      </p>
                    </div>
                    <StatusBadge status={inc.status} />
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">No emergency incidents recorded.</p>
            )}
          </div>
        </div>

        {/* Notifications Column */}
        <div className="card-surface p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <Bell className="h-4 w-4 text-brand-600" />
              {t.dashboard.recentNotifications}
              {data?.unreadNotifications ? (
                <span className="rounded-full bg-sos-600 px-2 py-0.5 text-[10px] text-white">
                  {data.unreadNotifications}
                </span>
              ) : null}
            </h2>
            {data?.unreadNotifications ? (
              <button onClick={markAllRead} className="text-xs font-semibold text-brand-600 hover:underline">
                <CheckCheck className="inline h-3.5 w-3.5" /> Read all
              </button>
            ) : null}
          </div>
          {data?.recentNotifications?.length ? (
            <div className="space-y-3">
              {data.recentNotifications.map((n) => (
                <div
                  key={n._id}
                  className={`rounded-xl border p-3 text-xs ${
                    n.isRead
                      ? 'border-slate-100 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-800/30'
                      : 'border-brand-200 bg-brand-50/60 dark:border-brand-800 dark:bg-brand-950/30'
                  }`}
                >
                  <p className="font-bold">{n.title}</p>
                  <p className="mt-0.5 text-slate-600 dark:text-slate-300">{n.body}</p>
                  <p className="mt-1 text-[10px] text-slate-400">
                    {new Date(n.createdAt).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">No notifications yet.</p>
          )}
        </div>
      </div>

      <FakeCallModal open={fakeCallOpen} onClose={() => setFakeCallOpen(false)} />
    </div>
  );
}
