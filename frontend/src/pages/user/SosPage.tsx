import { useEffect, useState } from 'react';
import {
  AlertOctagon,
  MessageSquare,
  MessageCircle,
  Phone,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  MapPin,
  PhoneCall,
} from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useOffline } from '../../context/OfflineContext';
import { useGeolocation } from '../../hooks/useGeolocation';
import { useBattery } from '../../hooks/useBattery';
import { getOfflineTrustedContacts } from '../../utils/offlineDb';
import {
  buildEmergencySmsBody,
  buildSmsUri,
  buildWhatsAppAppUri,
  buildWhatsAppUri,
  buildWhatsAppWebUri,
  normalizeDialPhone,
} from '../../utils/sms';
import { StatusBadge } from '../../components/common/StatusBadge';
import { VoiceSosPanel } from '../../components/sos/VoiceSosPanel';
import { FakeCallModal } from '../../components/sos/FakeCallModal';
import type { EmergencyIncident, TrustedContact } from '../../types';

export function SosPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { isOnline, enqueueSOS, pendingEvents } = useOffline();
  const geo = useGeolocation();
  const battery = useBattery();

  const [contacts, setContacts] = useState<TrustedContact[]>([]);
  const [message, setMessage] = useState('Emergency! I need help immediately. Please contact me.');
  const [activeIncident, setActiveIncident] = useState<EmergencyIncident | null>(null);
  const [offlineConfirmedId, setOfflineConfirmedId] = useState<string | null>(null);
  const [smsHandedOff, setSmsHandedOff] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [confirmVoice, setConfirmVoice] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [fakeCallOpen, setFakeCallOpen] = useState(false);
  const [autoOpenWhatsApp, setAutoOpenWhatsApp] = useState(true);

  useEffect(() => {
    // Load contacts online, fallback to IndexedDB cache when offline
    if (isOnline) {
      api
        .get('/contacts')
        .then((res) => setContacts(res.data.contacts || []))
        .catch(async () => setContacts(await getOfflineTrustedContacts()));
      api
        .get('/sos')
        .then((res) => {
          const list = (res.data.incidents || []) as EmergencyIncident[];
          const active = list.find((i) => i.status === 'active');
          if (active) setActiveIncident(active);
        })
        .catch(() => {});
    } else {
      getOfflineTrustedContacts().then(setContacts);
    }
  }, [isOnline]);

  const handleTriggerSOS = async (triggerType: 'manual' | 'voice' = 'manual') => {
    setBusy(true);
    setFeedback(null);
    setConfirmVoice(false);

    // Open WhatsApp synchronously during the user click so browser pop-up blockers do not block it
    const primaryContact = contacts.find((c) => c.isPrimary) || contacts[0];
    if (autoOpenWhatsApp && primaryContact) {
      const quickBody = buildEmergencySmsBody({
        userName: user?.fullName || 'SafeHer User',
        message,
        location: geo.coords,
      });
      const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
      const targetUrl = isMobile
        ? buildWhatsAppUri(primaryContact.phone, quickBody)
        : buildWhatsAppWebUri(primaryContact.phone, quickBody);
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
    }

    const latestCoords = (await geo.requestCurrentLocation()) || geo.coords;
    const clientEventId = `sos-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    if (!isOnline) {
      await enqueueSOS({
        clientEventId,
        triggerType: 'offline-sync',
        message,
        location: latestCoords
          ? {
              latitude: latestCoords.latitude,
              longitude: latestCoords.longitude,
              accuracy: latestCoords.accuracy,
            }
          : undefined,
        batteryLevel: battery.level ?? undefined,
        triggeredAt: new Date().toISOString(),
        smsHandedOff: false,
      });
      setOfflineConfirmedId(clientEventId);
      setFeedback(
        'Offline SOS saved locally in IndexedDB. It will sync automatically once internet reconnects. Use the SMS Composer below to alert contacts via cellular network.'
      );
      setBusy(false);
      return;
    }

    try {
      const res = await api.post('/sos', {
        clientEventId,
        triggerType,
        message,
        location: latestCoords
          ? {
              latitude: latestCoords.latitude,
              longitude: latestCoords.longitude,
              accuracy: latestCoords.accuracy,
            }
          : undefined,
        batteryLevel: battery.level ?? undefined,
      });
      setActiveIncident(res.data.incident);
      setFeedback(res.data.message);
    } catch (err) {
      // Fallback: queue offline if request fails due to dropped network
      await enqueueSOS({
        clientEventId,
        triggerType: 'offline-sync',
        message,
        location: latestCoords
          ? {
              latitude: latestCoords.latitude,
              longitude: latestCoords.longitude,
              accuracy: latestCoords.accuracy,
            }
          : undefined,
        batteryLevel: battery.level ?? undefined,
        triggeredAt: new Date().toISOString(),
        smsHandedOff: false,
      });
      setOfflineConfirmedId(clientEventId);
      setFeedback(`${getApiErrorMessage(err)} Event queued locally in IndexedDB for automatic retry.`);
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateStatus = async (status: 'resolved' | 'cancelled') => {
    if (!activeIncident) return;
    setBusy(true);
    try {
      const res = await api.patch(`/sos/${activeIncident._id}/status`, { status });
      setActiveIncident(status === 'resolved' || status === 'cancelled' ? null : res.data.incident);
      setConfirmCancel(false);
      setFeedback(`Incident marked as ${status}.`);
    } catch (err) {
      setFeedback(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const smsBody = buildEmergencySmsBody({
    userName: user?.fullName || 'SafeHer User',
    message,
    location: geo.coords,
  });
  const smsUri = buildSmsUri(contacts, smsBody);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Honest Emergency Services Notice */}
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900 dark:border-red-900/70 dark:bg-red-950/40 dark:text-red-200">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-sos-600" />
          <p>{t.sos.policeDisclaimer}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href="tel:112" className="btn-danger px-3 py-1.5 text-xs">
            <Phone className="h-3.5 w-3.5" /> Call 112
          </a>
          <a href="tel:181" className="btn-secondary px-3 py-1.5 text-xs">
            <Phone className="h-3.5 w-3.5" /> Helpline 181
          </a>
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-brand-200 bg-brand-50 p-3.5 text-sm font-medium text-brand-900 dark:border-brand-800 dark:bg-brand-950/50 dark:text-brand-200">
          {feedback}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Main SOS Trigger */}
        <div className="card-surface flex flex-col items-center p-8 text-center">
          <h1 className="text-2xl font-extrabold">{t.nav.sos}</h1>
          <p className="mt-1 text-xs text-slate-500">
            {isOnline ? 'Online Mode • MongoDB + Notification Dispatch' : 'Offline Mode • Local IndexedDB + SMS Handoff'}
          </p>

          <button
            onClick={() => handleTriggerSOS('manual')}
            disabled={busy}
            className="relative my-8 flex h-44 w-44 flex-col items-center justify-center rounded-full bg-gradient-to-br from-sos-500 to-sos-700 text-white shadow-2xl transition hover:scale-105 focus:outline-none focus:ring-8 focus:ring-red-400/40 disabled:opacity-60"
            aria-label={t.sos.activate}
          >
            <span className="absolute inset-0 animate-pulse-ring rounded-full bg-red-500/35" />
            <AlertOctagon className="relative h-12 w-12" />
            <span className="relative mt-1 text-3xl font-black tracking-widest">
              {busy ? '...' : t.sos.button}
            </span>
          </button>

          <div className="w-full space-y-3 text-left">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Emergency Message
            </label>
            <textarea
              rows={2}
              className="input-field"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={autoOpenWhatsApp}
                onChange={(e) => setAutoOpenWhatsApp(e.target.checked)}
              />
              Auto-open WhatsApp with emergency message &amp; live GPS on SOS click
            </label>
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {geo.coords
                  ? `${geo.coords.latitude.toFixed(5)}, ${geo.coords.longitude.toFixed(5)}`
                  : 'GPS not captured yet'}
              </span>
              <button
                onClick={geo.requestCurrentLocation}
                className="font-semibold text-brand-600 hover:underline"
              >
                {geo.loading ? 'Locating...' : 'Update GPS'}
              </button>
            </div>
          </div>

          <button onClick={() => setFakeCallOpen(true)} className="btn-secondary mt-5 w-full">
            <PhoneCall className="h-4 w-4" /> Launch Fake Incoming Call
          </button>
        </div>

        {/* Status & Offline SMS Fallback */}
        <div className="space-y-6">
          {activeIncident && (
            <div className="card-surface border-red-200 p-5 dark:border-red-900">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-sos-600">Active Emergency Incident</h2>
                <StatusBadge status={activeIncident.status} />
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Triggered: {new Date(activeIncident.triggeredAt).toLocaleString()} • Police contacted:{' '}
                <strong>No (manual call required)</strong>
              </p>

              <div className="mt-4 space-y-2">
                <p className="text-xs font-bold uppercase text-slate-500">Notification Attempt Status</p>
                {activeIncident.notificationAttempts.map((a, idx) => (
                  <div
                    key={`${a.contactName}-${idx}`}
                    className="flex items-center justify-between rounded-lg bg-slate-50 p-2.5 text-xs dark:bg-slate-800/60"
                  >
                    <div>
                      <p className="font-semibold">
                        {a.contactName} ({a.channel})
                      </p>
                      {a.detail && <p className="text-[11px] text-slate-500">{a.detail}</p>}
                    </div>
                    <StatusBadge status={a.status} />
                  </div>
                ))}
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  onClick={() => handleUpdateStatus('resolved')}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-4 w-4" /> {t.sos.resolve}
                </button>
                {!confirmCancel ? (
                  <button onClick={() => setConfirmCancel(true)} className="btn-secondary text-xs">
                    <XCircle className="h-4 w-4" /> {t.sos.cancel}
                  </button>
                ) : (
                  <button
                    onClick={() => handleUpdateStatus('cancelled')}
                    disabled={busy}
                    className="btn-danger text-xs"
                  >
                    Confirm Accidental Alert Cancel
                  </button>
                )}
              </div>
            </div>
          )}

          {offlineConfirmedId && (
            <div className="card-surface border-amber-300 bg-amber-50/50 p-5 dark:border-amber-800 dark:bg-amber-950/30">
              <h3 className="text-sm font-bold text-amber-900 dark:text-amber-200">
                Offline SOS Queued Locally
              </h3>
              <p className="mt-1 text-xs text-amber-800 dark:text-amber-300">
                Reference ID: <code className="font-mono">{offlineConfirmedId}</code>. Pending events: {pendingEvents.length}. It will synchronize automatically when internet returns.
              </p>
            </div>
          )}

          {/* Direct One-Tap WhatsApp & Phone Call to Saved Contacts */}
          <div className="card-surface p-5">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <Phone className="h-4 w-4 text-emerald-600" />
              WhatsApp &amp; Direct Call Saved Contacts
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Send your emergency problem + live GPS link via <strong>WhatsApp</strong> or dial your contact directly. (For silent background calls/SMS without tapping Send, add <code className="font-mono">TWILIO_*</code> keys in <code className="font-mono">backend/.env</code>.)
            </p>
            {contacts.length === 0 ? (
              <p className="mt-3 text-xs text-amber-700 dark:text-amber-300">
                No trusted contacts saved yet. Add your number in <strong>Trusted Contacts</strong> first.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {contacts.map((c) => (
                  <div
                    key={c._id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs dark:border-emerald-900 dark:bg-emerald-950/40"
                  >
                    <div>
                      <p className="font-bold text-emerald-950 dark:text-emerald-100">
                        {c.name} {c.isPrimary ? '★' : ''}
                      </p>
                      <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80">{c.phone}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={buildWhatsAppAppUri(c.phone, smsBody)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#25D366] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:opacity-90"
                      >
                        <MessageCircle className="h-3.5 w-3.5" /> WhatsApp App
                      </a>
                      <a
                        href={buildWhatsAppWebUri(c.phone, smsBody)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-teal-700"
                        title="Open in regular Chrome/Edge (not IDE preview browser)"
                      >
                        <MessageCircle className="h-3.5 w-3.5" /> WA Web
                      </a>
                      <a
                        href={`tel:${normalizeDialPhone(c.phone)}`}
                        onClick={() =>
                          setFeedback(
                            `Opening device dialer for ${c.name} (${c.phone}). Note: On a Windows laptop without Phone Link/calling app, open http://10.120.30.201:5173/sos on your mobile phone or configure TWILIO_* for automatic server calls.`
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                      >
                        <Phone className="h-3.5 w-3.5" /> Call
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(c.phone);
                          setFeedback(`Copied ${c.name}'s number (${c.phone}).`);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        Copy
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* SMS Emergency Fallback */}
          <div className="card-surface p-5">
            <h2 className="flex items-center gap-2 text-base font-bold">
              <MessageSquare className="h-4 w-4 text-brand-600" />
              SMS Emergency Fallback (Offline / Cellular)
            </h2>
            <p className="mt-1 text-xs text-slate-500">{t.sos.smsDisclaimer}</p>
            <pre className="mt-3 whitespace-pre-wrap rounded-xl bg-slate-100 p-3 font-sans text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-200">
              {smsBody}
            </pre>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <a
                href={smsUri}
                onClick={() => setSmsHandedOff(true)}
                className="btn-primary text-xs"
              >
                <MessageSquare className="h-4 w-4" /> {t.sos.smsComposer}
              </a>
              <span className="text-xs text-slate-500">
                {contacts.length} cached contact(s) included
              </span>
            </div>
            {smsHandedOff && (
              <p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                Status: <strong>Handed off to device SMS composer</strong> — delivery is NOT confirmed by the browser. Please tap Send in your SMS app.
              </p>
            )}
          </div>

          <VoiceSosPanel
            phrase={user?.emergencyPhrase || 'help me now'}
            onPhraseDetected={() => setConfirmVoice(true)}
          />
        </div>
      </div>

      {/* Voice Trigger Confirmation Modal */}
      {confirmVoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="card-surface w-full max-w-sm p-6 text-center">
            <AlertOctagon className="mx-auto h-12 w-12 text-sos-600" />
            <h3 className="mt-3 text-lg font-extrabold">Voice Phrase Detected!</h3>
            <p className="mt-1 text-sm text-slate-500">
              Trigger Emergency SOS now, or cancel if this was accidental.
            </p>
            <div className="mt-5 flex gap-3">
              <button onClick={() => setConfirmVoice(false)} className="btn-secondary flex-1">
                Cancel
              </button>
              <button onClick={() => handleTriggerSOS('voice')} className="btn-danger flex-1">
                Send SOS
              </button>
            </div>
          </div>
        </div>
      )}

      <FakeCallModal open={fakeCallOpen} onClose={() => setFakeCallOpen(false)} />
    </div>
  );
}
