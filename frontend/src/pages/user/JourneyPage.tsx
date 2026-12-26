import { useEffect, useState } from 'react';
import {
  Navigation,
  CheckCircle2,
  XCircle,
  Clock,
  ShieldCheck,
  Search,
  MapPin,
  Crosshair,
  Route,
  ExternalLink,
} from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api';
import { useGeolocation } from '../../hooks/useGeolocation';
import { InteractiveMap, MapMarker } from '../../components/map/InteractiveMap';
import { StatusBadge } from '../../components/common/StatusBadge';
import {
  fetchRoadRoute,
  formatDistanceWithMeters,
  reverseGeocode,
  searchAddress,
  type GeocodedPlace,
  type RoadRoute,
  type TravelProfile,
} from '../../utils/geocoding';
import type { Journey, SafetyGroup } from '../../types';

export function JourneyPage() {
  const geo = useGeolocation();
  const [journeys, setJourneys] = useState<Journey[]>([]);
  const [groups, setGroups] = useState<SafetyGroup[]>([]);
  const [title, setTitle] = useState('');

  // Start & Destination state
  const [startLabel, setStartLabel] = useState('Current GPS Location');
  const [startCoords, setStartCoords] = useState<[number, number]>([17.68883, 83.23686]);
  const [startSuggestions, setStartSuggestions] = useState<GeocodedPlace[]>([]);

  const [destLabel, setDestLabel] = useState('');
  const [destCoords, setDestCoords] = useState<[number, number]>([17.7231, 83.3012]);
  const [destSuggestions, setDestSuggestions] = useState<GeocodedPlace[]>([]);
  const [destTyped, setDestTyped] = useState(false);

  const [travelProfile, setTravelProfile] = useState<TravelProfile>('driving');
  const [routeInfo, setRouteInfo] = useState<RoadRoute | null>(null);

  const [etaMinutes, setEtaMinutes] = useState(25);
  const [checkInMinutes, setCheckInMinutes] = useState(15);
  const [shareContacts, setShareContacts] = useState(true);
  const [selectedGroups, setSelectedGroups] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [confirmPromptDismissed, setConfirmPromptDismissed] = useState(false);
  const [overdueTriggeredForId, setOverdueTriggeredForId] = useState<string | null>(null);

  const loadData = async () => {
    const [jRes, gRes] = await Promise.all([api.get('/journeys'), api.get('/groups')]);
    setJourneys(jRes.data.journeys || []);
    setGroups(gRes.data.groups || []);
  };

  useEffect(() => {
    loadData().catch(() => {});
    geo.requestCurrentLocation().then(async (c) => {
      if (c) {
        setStartCoords([c.latitude, c.longitude]);
        const addr = await reverseGeocode(c.latitude, c.longitude);
        if (addr) setStartLabel(addr);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeJourney = journeys.find((j) => j.status === 'active' || j.status === 'overdue');

  // Live ticking Journey Safety Timer + automatic overdue alert check on expiry
  useEffect(() => {
    if (!activeJourney) {
      setSecondsLeft(null);
      return;
    }

    const updateTick = () => {
      const diffSec = Math.floor(
        (new Date(activeJourney.expectedArrivalAt).getTime() - Date.now()) / 1000
      );
      setSecondsLeft(diffSec);

      if (
        diffSec <= 0 &&
        activeJourney.status === 'active' &&
        overdueTriggeredForId !== activeJourney._id
      ) {
        setOverdueTriggeredForId(activeJourney._id);
        setConfirmPromptDismissed(false);
        api
          .post(`/journeys/${activeJourney._id}/check-timer`)
          .then(() => loadData())
          .catch(() => {});
      }
    };

    updateTick();
    const timer = setInterval(updateTick, 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeJourney?._id, activeJourney?.expectedArrivalAt, activeJourney?.status, overdueTriggeredForId]);

  // Calculate live road route (km + mins + polyline) whenever Start, Destination, or Travel Mode changes
  useEffect(() => {
    const sLat = activeJourney?.currentLocation?.latitude ?? activeJourney?.origin?.latitude ?? startCoords[0];
    const sLng = activeJourney?.currentLocation?.longitude ?? activeJourney?.origin?.longitude ?? startCoords[1];
    const dLat = activeJourney?.destination.latitude ?? destCoords[0];
    const dLng = activeJourney?.destination.longitude ?? destCoords[1];

    fetchRoadRoute(sLat, sLng, dLat, dLng, travelProfile).then((r) => {
      setRouteInfo(r);
      if (!activeJourney) {
        setEtaMinutes(r.durationMinutes);
      }
    });
  }, [
    startCoords,
    destCoords,
    travelProfile,
    activeJourney?.currentLocation?.latitude,
    activeJourney?.currentLocation?.longitude,
    activeJourney?.destination.latitude,
    activeJourney?.destination.longitude,
  ]);

  // Stream real-time GPS updates while a journey is active (throttled to every 10s)
  useEffect(() => {
    if (!activeJourney || !('geolocation' in navigator)) return;
    let lastSentAt = 0;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const now = Date.now();
        if (now - lastSentAt < 10000) return;
        lastSentAt = now;
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        geo.setManualCoords(lat, lng);
        api
          .patch(`/journeys/${activeJourney._id}/location`, { latitude: lat, longitude: lng })
          .catch(() => {});
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeJourney?._id]);

  // Automatically geocode typed destination after 700ms so distance & ETA update automatically
  useEffect(() => {
    if (!destTyped || activeJourney) return;
    const q = destLabel.trim();
    if (q.length < 4) return;
    const timer = setTimeout(async () => {
      const results = await searchAddress(q);
      if (results.length > 0) {
        setDestSuggestions(results);
        setDestCoords([results[0].latitude, results[0].longitude]);
      }
    }, 700);
    return () => clearTimeout(timer);
  }, [destLabel, destTyped, activeJourney]);

  const handleSearchStart = async () => {
    if (startLabel.trim().length < 3) return;
    const results = await searchAddress(startLabel);
    setStartSuggestions(results);
  };

  const handleSearchDest = async () => {
    if (destLabel.trim().length < 3) return;
    const results = await searchAddress(destLabel);
    setDestSuggestions(results);
  };

  const handleUseMyGpsAsStart = async () => {
    const c = await geo.requestCurrentLocation();
    if (c) {
      setStartCoords([c.latitude, c.longitude]);
      const addr = await reverseGeocode(c.latitude, c.longitude);
      setStartLabel(addr || `${c.latitude.toFixed(5)}, ${c.longitude.toFixed(5)}`);
    }
  };

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    let finalDestCoords = destCoords;
    let finalDestLabel = destLabel;
    let finalEta = etaMinutes;

    // Ensure typed destination is geocoded before starting if user didn't pick from dropdown
    if (destTyped && destLabel.trim().length >= 3) {
      const matches = await searchAddress(destLabel.trim());
      if (matches.length > 0) {
        finalDestCoords = [matches[0].latitude, matches[0].longitude];
        finalDestLabel = matches[0].displayName;
        setDestCoords(finalDestCoords);
        setDestLabel(finalDestLabel);
        const route = await fetchRoadRoute(
          startCoords[0],
          startCoords[1],
          finalDestCoords[0],
          finalDestCoords[1],
          travelProfile
        );
        finalEta = route.durationMinutes;
        setEtaMinutes(finalEta);
      }
    }

    const expectedArrivalAt = new Date(Date.now() + finalEta * 60 * 1000).toISOString();

    try {
      await api.post('/journeys', {
        title: title.trim() || `Trip to ${finalDestLabel}`,
        origin: { label: startLabel, latitude: startCoords[0], longitude: startCoords[1] },
        destination: { label: finalDestLabel, latitude: finalDestCoords[0], longitude: finalDestCoords[1] },
        expectedArrivalAt,
        checkInIntervalMinutes: checkInMinutes,
        shareWithTrustedContacts: shareContacts,
        sharedGroupIds: selectedGroups,
      });
      setTitle('');
      setDestTyped(false);
      setDestSuggestions([]);
      setStartSuggestions([]);
      setFeedback('Real-time journey monitoring started! If you do not arrive on time, your favorite contacts will be alerted.');
      await loadData();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleAction = async (id: string, action: 'checkin' | 'complete' | 'cancel') => {
    try {
      const res = await api.post(`/journeys/${id}/${action}`);
      setFeedback(res.data.message);
      setConfirmPromptDismissed(true);
      await loadData();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const handleExtendTimer = async (id: string, minutes = 15) => {
    try {
      const res = await api.post(`/journeys/${id}/extend`, { minutes });
      setFeedback(res.data.message);
      setConfirmPromptDismissed(true);
      setOverdueTriggeredForId(null);
      await loadData();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  };

  const formatCountdown = (sec: number) => {
    const abs = Math.abs(sec);
    const hrs = Math.floor(abs / 3600);
    const mins = Math.floor((abs % 3600) / 60);
    const secs = abs % 60;
    const base = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    const formatted = hrs > 0 ? `${hrs}:${base}` : base;
    return sec < 0 ? `Overdue +${formatted}` : formatted;
  };

  const activeStartLat =
    activeJourney?.currentLocation?.latitude ?? activeJourney?.origin?.latitude ?? startCoords[0];
  const activeStartLng =
    activeJourney?.currentLocation?.longitude ?? activeJourney?.origin?.longitude ?? startCoords[1];
  const activeDestLat = activeJourney?.destination.latitude ?? destCoords[0];
  const activeDestLng = activeJourney?.destination.longitude ?? destCoords[1];

  const markers: MapMarker[] = [
    {
      id: 'start',
      latitude: activeStartLat,
      longitude: activeStartLng,
      label: activeJourney ? 'Current / Start Position' : `Start: ${startLabel}`,
      color: 'green',
    },
    {
      id: 'dest',
      latitude: activeDestLat,
      longitude: activeDestLng,
      label: `Destination: ${activeJourney?.destination.label || destLabel || 'Pin on map'}`,
      color: 'purple',
    },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">Smart Journey &amp; Real-Time Route Map</h1>
          <p className="text-sm text-slate-500">
            Set Start &amp; Destination to see real road distance (km), arrival time (mins), live GPS progress, and overdue safety alerts.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
          {(['driving', 'walking', 'cycling'] as TravelProfile[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setTravelProfile(mode)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${
                travelProfile === mode
                  ? 'bg-brand-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* Real-Time Distance & ETA Banner */}
      {routeInfo && (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="card-surface flex items-center gap-3 p-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-100 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
              <Route className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500">
                {activeJourney ? 'Remaining Distance' : 'Total Route Distance'}
              </p>
              <p className="text-xl font-extrabold">{formatDistanceWithMeters(routeInfo.distanceKm)}</p>
            </div>
          </div>

          <div className="card-surface flex items-center gap-3 p-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-roseaccent-100 text-roseaccent-700 dark:bg-roseaccent-950/50 dark:text-roseaccent-300">
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500">Estimated Time to Reach</p>
              <p className="text-2xl font-extrabold">{routeInfo.durationMinutes} mins</p>
            </div>
          </div>

          <div className="card-surface flex items-center justify-between gap-3 p-4">
            <div>
              <p className="text-xs font-semibold text-slate-500">Turn-by-Turn Navigation</p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {routeInfo.isRoadRoute ? 'Live OSRM road route' : 'Direct distance estimate'}
              </p>
            </div>
            <a
              href={`https://www.google.com/maps/dir/?api=1&origin=${activeStartLat},${activeStartLng}&destination=${activeDestLat},${activeDestLng}&travelmode=${travelProfile}`}
              target="_blank"
              rel="noreferrer"
              className="btn-secondary px-3 py-2 text-xs"
            >
              Maps <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      )}

      {geo.error && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-medium text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          {geo.error}
        </div>
      )}
      {feedback && <div className="rounded-xl bg-emerald-50 p-3 text-xs font-medium text-emerald-700">{feedback}</div>}
      {error && <div className="rounded-xl bg-red-50 p-3 text-xs font-medium text-red-700">{error}</div>}

      {activeJourney && (
        <div className={`card-surface border-2 p-5 ${activeJourney.status === 'overdue' || (secondsLeft !== null && secondsLeft <= 0) ? 'border-red-500 bg-red-50/30 dark:bg-red-950/20' : 'border-brand-500'}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold">{activeJourney.title}</h2>
              <p className="text-xs text-slate-500">
                From: {activeJourney.origin?.label || 'Start'} → To: {activeJourney.destination.label}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {secondsLeft !== null && (
                <span
                  className={`rounded-full px-3 py-1 font-mono text-xs font-extrabold ${
                    secondsLeft <= 0
                      ? 'bg-red-600 text-white animate-pulse'
                      : 'bg-brand-100 text-brand-800 dark:bg-brand-950 dark:text-brand-200'
                  }`}
                >
                  Timer: {formatCountdown(secondsLeft)}
                </span>
              )}
              <StatusBadge status={activeJourney.status} />
            </div>
          </div>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
            <Clock className="h-3.5 w-3.5 text-brand-600" />
            Expected Arrival: {new Date(activeJourney.expectedArrivalAt).toLocaleTimeString()} • Next check-in due:{' '}
            {new Date(activeJourney.nextCheckInDueAt).toLocaleTimeString()}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button onClick={() => handleAction(activeJourney._id, 'checkin')} className="btn-primary text-xs">
              <ShieldCheck className="h-4 w-4" /> I'm Safe (Check In)
            </button>
            <button
              onClick={() => handleAction(activeJourney._id, 'complete')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-4 w-4" /> Arrived Safely
            </button>
            <button
              onClick={() => handleExtendTimer(activeJourney._id, 15)}
              className="btn-secondary text-xs"
            >
              +15 min
            </button>
            <button onClick={() => handleAction(activeJourney._id, 'cancel')} className="btn-secondary text-xs">
              <XCircle className="h-4 w-4" /> Cancel
            </button>
          </div>
        </div>
      )}

      {/* Journey Safety Timer Confirmation Request Modal */}
      {activeJourney &&
        !confirmPromptDismissed &&
        (activeJourney.status === 'overdue' || (secondsLeft !== null && secondsLeft <= 0)) && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
            <div className="card-surface w-full max-w-md border-2 border-red-500 p-6 text-center shadow-2xl">
              <Clock className="mx-auto h-12 w-12 text-red-600 animate-pulse" />
              <h3 className="mt-3 text-xl font-extrabold text-red-600">Journey Safety Timer Expired!</h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                Your expected arrival time for <strong>{activeJourney.title}</strong> has passed. Please confirm you are safe—your configured overdue alert has been triggered for trusted contacts.
              </p>
              <div className="mt-5 flex flex-col gap-2.5">
                <button
                  onClick={() => handleAction(activeJourney._id, 'complete')}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-700"
                >
                  <CheckCircle2 className="h-4 w-4" /> Yes, I Arrived Safely
                </button>
                <button
                  onClick={() => handleExtendTimer(activeJourney._id, 15)}
                  className="btn-secondary w-full py-2.5 text-sm"
                >
                  Running Late — Extend +15 Minutes
                </button>
                <button
                  onClick={() => setConfirmPromptDismissed(true)}
                  className="text-xs font-semibold text-slate-500 hover:underline"
                >
                  Dismiss prompt
                </button>
              </div>
            </div>
          </div>
        )}

      <div className="grid gap-6 lg:grid-cols-5">
        <form onSubmit={handleStart} className="card-surface space-y-3 p-5 lg:col-span-2">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <Navigation className="h-4 w-4 text-brand-600" /> Plan &amp; Start Journey
          </h2>
          <input
            className="input-field"
            placeholder="Trip title (optional, e.g. College to Home)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />

          {/* Start Address */}
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-xs font-semibold">Start Location</label>
              <button
                type="button"
                onClick={handleUseMyGpsAsStart}
                disabled={geo.loading}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-600 hover:underline disabled:opacity-60"
              >
                <Crosshair className="h-3 w-3" /> {geo.loading ? 'Detecting GPS...' : 'Use My GPS'}
              </button>
            </div>
            <div className="flex gap-2">
              <input
                className="input-field"
                placeholder="Search start address..."
                value={startLabel}
                onChange={(e) => setStartLabel(e.target.value)}
              />
              <button type="button" onClick={handleSearchStart} className="btn-secondary px-3" title="Search start">
                <Search className="h-4 w-4" />
              </button>
            </div>
            {startSuggestions.length > 0 && (
              <div className="mt-1 max-h-32 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 text-xs dark:border-slate-700 dark:bg-slate-900">
                {startSuggestions.map((s, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setStartLabel(s.displayName);
                      setStartCoords([s.latitude, s.longitude]);
                      setStartSuggestions([]);
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-brand-50 dark:hover:bg-slate-800"
                  >
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span className="truncate">{s.displayName}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Destination Address */}
          <div>
            <label className="mb-1 block text-xs font-semibold">Destination *</label>
            <div className="flex gap-2">
              <input
                required
                className="input-field"
                placeholder="Type destination address (auto-calculates km & mins)..."
                value={destLabel}
                onChange={(e) => {
                  setDestLabel(e.target.value);
                  setDestTyped(true);
                }}
              />
              <button type="button" onClick={handleSearchDest} className="btn-secondary px-3" title="Search destination">
                <Search className="h-4 w-4" />
              </button>
            </div>
            {destSuggestions.length > 0 && (
              <div className="mt-1 max-h-32 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 text-xs dark:border-slate-700 dark:bg-slate-900">
                {destSuggestions.map((s, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setDestTyped(false);
                      setDestLabel(s.displayName);
                      setDestCoords([s.latitude, s.longitude]);
                      setDestSuggestions([]);
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-brand-50 dark:hover:bg-slate-800"
                  >
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-brand-600" />
                    <span className="truncate">{s.displayName}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">ETA (minutes)</label>
              <input
                type="number"
                min={1}
                max={720}
                className="input-field"
                value={etaMinutes}
                onChange={(e) => setEtaMinutes(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Check-in every (min)</label>
              <input
                type="number"
                min={5}
                max={120}
                className="input-field"
                value={checkInMinutes}
                onChange={(e) => setCheckInMinutes(Number(e.target.value))}
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={shareContacts}
              onChange={(e) => setShareContacts(e.target.checked)}
            />
            Notify trusted contacts if check-in or ETA is overdue
          </label>

          {groups.length > 0 && (
            <div className="rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-800/50">
              <p className="mb-1.5 font-semibold">Share with Safety Groups:</p>
              {groups.map((g) => (
                <label key={g.id} className="flex items-center gap-2 py-0.5">
                  <input
                    type="checkbox"
                    checked={selectedGroups.includes(g.id)}
                    onChange={(e) =>
                      setSelectedGroups((prev) =>
                        e.target.checked ? [...prev, g.id] : prev.filter((id) => id !== g.id)
                      )
                    }
                  />
                  {g.name}
                </label>
              ))}
            </div>
          )}

          <button type="submit" className="btn-primary w-full">
            Start Journey Monitoring
          </button>
        </form>

        <div className="card-surface p-4 lg:col-span-3">
          <p className="mb-2 text-xs text-slate-500">
            🟢 Start • 🟣 Destination (click anywhere on map to move destination pin)
          </p>
          <InteractiveMap
            center={[activeStartLat, activeStartLng]}
            markers={markers}
            polyline={routeInfo?.coordinates}
            height="430px"
            onMapClick={async (lat, lng) => {
              if (activeJourney) return;
              setDestCoords([lat, lng]);
              const addr = await reverseGeocode(lat, lng);
              if (addr) setDestLabel(addr);
            }}
          />
        </div>
      </div>

      <div className="card-surface p-5">
        <h2 className="mb-3 text-base font-bold">Journey History</h2>
        {journeys.length ? (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {journeys.map((j) => (
              <div key={j._id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <p className="font-semibold">{j.title}</p>
                  <p className="text-xs text-slate-500">
                    {j.destination.label} • Started {new Date(j.startedAt).toLocaleString()}
                  </p>
                </div>
                <StatusBadge status={j.status} />
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500">No journeys logged yet.</p>
        )}
      </div>
    </div>
  );
}
