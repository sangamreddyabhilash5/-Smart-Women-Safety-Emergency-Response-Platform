import { useEffect, useState } from 'react';
import { MapPin, Radio, Square, Trash2, Shield } from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api';
import { getSocket } from '../../services/socket';
import { useAuth } from '../../context/AuthContext';
import { useGeolocation } from '../../hooks/useGeolocation';
import { InteractiveMap, MapMarker } from '../../components/map/InteractiveMap';
import { estimateEtaMinutes, formatDistanceWithMeters, haversineKm } from '../../utils/geocoding';
import type { Coordinates } from '../../types';

interface SharedPeer {
  userId: string;
  fullName: string;
  groupId: string;
  groupName?: string;
  location: Coordinates;
  battery?: { level: number } | null;
}

interface HistoryPoint {
  _id: string;
  latitude: number;
  longitude: number;
  accuracy?: number;
  recordedAt: string;
  source: string;
}

export function LiveLocationPage() {
  const { user, refreshUser } = useAuth();
  const geo = useGeolocation();
  const [sharedPeers, setSharedPeers] = useState<SharedPeer[]>([]);
  const [history, setHistory] = useState<HistoryPoint[]>([]);
  const [tracking, setTracking] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadShared = () => {
    api
      .get('/locations/shared')
      .then((res) => setSharedPeers(res.data.sharedMembers || []))
      .catch(() => {});
  };

  const loadHistory = () => {
    api
      .get('/locations/history')
      .then((res) => setHistory(res.data.history || []))
      .catch(() => {});
  };

  useEffect(() => {
    loadShared();
    loadHistory();
  }, []);

  // Listen to real-time authorized group member coordinates via Socket.IO
  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const onMemberLocation = (payload: {
      userId: string;
      userName: string;
      groupId: string;
      latitude: number;
      longitude: number;
      accuracy?: number;
      batteryLevel?: number;
      updatedAt: string;
    }) => {
      if (payload.userId === user?._id) return;
      setSharedPeers((prev) => {
        const rest = prev.filter((p) => p.userId !== payload.userId);
        return [
          ...rest,
          {
            userId: payload.userId,
            fullName: payload.userName,
            groupId: payload.groupId,
            location: {
              latitude: payload.latitude,
              longitude: payload.longitude,
              accuracy: payload.accuracy,
              updatedAt: payload.updatedAt,
            },
            battery: payload.batteryLevel !== undefined ? { level: payload.batteryLevel } : null,
          },
        ];
      });
    };

    const onStopped = (payload: { userId: string }) => {
      setSharedPeers((prev) => prev.filter((p) => p.userId !== payload.userId));
    };

    socket.on('location:member', onMemberLocation);
    socket.on('location:stopped', onStopped);
    return () => {
      socket.off('location:member', onMemberLocation);
      socket.off('location:stopped', onStopped);
    };
  }, [user?._id]);

  // Continuous watcher only when user explicitly clicks Start Tracking (throttled to every 8s)
  useEffect(() => {
    if (!tracking || !('geolocation' in navigator)) return;
    let lastSentAt = 0;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const now = Date.now();
        if (now - lastSentAt < 8000) return;
        lastSentAt = now;
        const next = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
          updatedAt: new Date(pos.timestamp).toISOString(),
        };
        geo.setCoords(next);
        api
          .post('/locations/update', {
            latitude: next.latitude,
            longitude: next.longitude,
            accuracy: next.accuracy,
            source: 'gps',
          })
          .catch(() => {});
        getSocket()?.emit('location:update', {
          latitude: next.latitude,
          longitude: next.longitude,
          accuracy: next.accuracy,
        });
      },
      (err) => {
        setStatusMsg(`GPS error: ${err.message}`);
        setTracking(false);
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tracking]);

  const handleToggleSharing = async () => {
    const next = !user?.locationSharingEnabled;
    try {
      const res = await api.patch('/locations/sharing', { enabled: next });
      await refreshUser();
      setStatusMsg(res.data.message);
      if (!next) setTracking(false);
    } catch (err) {
      setStatusMsg(getApiErrorMessage(err));
    }
  };

  const handleClearHistory = async () => {
    if (!window.confirm('Clear all saved location history from SafeHer?')) return;
    await api.delete('/locations/history');
    setHistory([]);
    setStatusMsg('Location history cleared.');
  };

  const activeCoords = geo.coords || user?.lastKnownLocation;
  const center: [number, number] = activeCoords
    ? [activeCoords.latitude, activeCoords.longitude]
    : [17.385, 78.4867]; // Default view: Hyderabad (user can update with explicit GPS)

  const markers: MapMarker[] = [];
  if (activeCoords) {
    markers.push({
      id: 'me',
      latitude: activeCoords.latitude,
      longitude: activeCoords.longitude,
      label: 'You (Current/Last GPS)',
      description: activeCoords.updatedAt
        ? `Updated: ${new Date(activeCoords.updatedAt).toLocaleString()}`
        : undefined,
      color: 'purple',
    });
  }
  for (const peer of sharedPeers) {
    markers.push({
      id: peer.userId,
      latitude: peer.location.latitude,
      longitude: peer.location.longitude,
      label: peer.fullName,
      description: `${peer.groupName ? `Group: ${peer.groupName} • ` : ''}Updated: ${
        peer.location.updatedAt ? new Date(peer.location.updatedAt).toLocaleTimeString() : 'recently'
      }`,
      color: 'pink',
    });
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">Live Location Tracking</h1>
          <p className="text-sm text-slate-500">
            Explicit permission required. Only authorized safety group members can view shared coordinates.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={geo.requestCurrentLocation} className="btn-secondary">
            <MapPin className="h-4 w-4" />
            {geo.loading ? 'Locating...' : 'Get My GPS'}
          </button>
          <button
            onClick={() => setTracking((t) => !t)}
            className={tracking ? 'btn-danger' : 'btn-primary'}
          >
            {tracking ? <Square className="h-4 w-4" /> : <Radio className="h-4 w-4" />}
            {tracking ? 'Stop Live Watch' : 'Start Live Watch'}
          </button>
          <button onClick={handleToggleSharing} className="btn-secondary">
            <Shield className="h-4 w-4" />
            {user?.locationSharingEnabled ? 'Stop Sharing' : 'Allow Group Sharing'}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-brand-200 bg-brand-50 p-3 text-xs font-medium text-brand-900 dark:border-brand-800 dark:bg-brand-950/40 dark:text-brand-200">
          {statusMsg}
        </div>
      )}
      {geo.error && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          {geo.error}
        </div>
      )}

      <div className="card-surface p-4">
        <InteractiveMap center={center} markers={markers} height="430px" />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            Your status:{' '}
            <strong>{user?.locationSharingEnabled ? 'Sharing Enabled' : 'Private (Not Sharing)'}</strong>
          </span>
          <span>Authorized group peers visible: {sharedPeers.length}</span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card-surface p-5">
          <h2 className="mb-3 text-base font-bold">Authorized Group Members Sharing</h2>
          {sharedPeers.length ? (
            <div className="space-y-2.5">
              {sharedPeers.map((p) => {
                const distKm = activeCoords
                  ? haversineKm(
                      activeCoords.latitude,
                      activeCoords.longitude,
                      p.location.latitude,
                      p.location.longitude
                    )
                  : null;
                return (
                  <div key={p.userId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-700">
                    <div>
                      <p className="font-bold">{p.fullName}</p>
                      <p className="text-slate-500">
                        {p.location.latitude.toFixed(5)}, {p.location.longitude.toFixed(5)}
                      </p>
                      {distKm !== null && (
                        <p className="mt-1 font-semibold text-brand-600 dark:text-brand-300">
                          {formatDistanceWithMeters(distKm)} • ~{estimateEtaMinutes(distKm, 30)} min drive /{' '}
                          {estimateEtaMinutes(distKm, 5)} min walk
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {p.battery && (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 font-semibold dark:bg-slate-800">
                          {p.battery.level}%
                        </span>
                      )}
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${p.location.latitude},${p.location.longitude}`}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg bg-brand-600 px-2.5 py-1 font-semibold text-white hover:bg-brand-700"
                      >
                        Navigate ↗
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-slate-500">
              No group members are currently sharing live location with you.
            </p>
          )}
        </div>

        <div className="card-surface p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-base font-bold">Saved Location History</h2>
            {history.length > 0 && (
              <button onClick={handleClearHistory} className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline">
                <Trash2 className="h-3.5 w-3.5" /> Clear History
              </button>
            )}
          </div>
          {history.length ? (
            <div className="max-h-60 space-y-2 overflow-y-auto text-xs">
              {history.map((h) => (
                <div key={h._id} className="flex justify-between rounded-lg bg-slate-50 p-2.5 dark:bg-slate-800/50">
                  <span className="font-mono">
                    {h.latitude.toFixed(5)}, {h.longitude.toFixed(5)}
                  </span>
                  <span className="text-slate-500">{new Date(h.recordedAt).toLocaleString()}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">
              No location history stored (enable "Save location history" in Settings to record history).
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
