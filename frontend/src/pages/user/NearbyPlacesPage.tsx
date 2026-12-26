import { useCallback, useEffect, useState } from 'react';
import {
  Hospital,
  MapPin,
  Navigation,
  Phone,
  ShieldCheck,
  AlertTriangle,
  Search,
  Radio,
  Square,
  Crosshair,
} from 'lucide-react';
import { api, getApiErrorMessage } from '../../services/api';
import { useGeolocation } from '../../hooks/useGeolocation';
import { InteractiveMap, MapMarker } from '../../components/map/InteractiveMap';
import {
  estimateEtaMinutes,
  formatDistanceWithMeters,
  reverseGeocode,
  searchAddress,
  type GeocodedPlace,
} from '../../utils/geocoding';
import type { SafePlace } from '../../types';

interface NearbyCommunityReport {
  id: string;
  title: string;
  category: string;
  severity: string;
  latitude: number;
  longitude: number;
  distanceKm: number;
}

export function NearbyPlacesPage() {
  const geo = useGeolocation();
  const [category, setCategory] = useState('all');
  const [radius, setRadius] = useState(3000);
  const [places, setPlaces] = useState<SafePlace[]>([]);
  const [reports, setReports] = useState<NearbyCommunityReport[]>([]);
  const [sourceNote, setSourceNote] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [addressLabel, setAddressLabel] = useState<string>('');
  const [addressQuery, setAddressQuery] = useState('');
  const [addressResults, setAddressResults] = useState<GeocodedPlace[]>([]);
  const [searchingAddress, setSearchingAddress] = useState(false);
  const [liveTravel, setLiveTravel] = useState(false);

  const fetchPlacesForCoords = useCallback(
    async (lat: number, lng: number, cat = category, rad = radius) => {
      setLoading(true);
      try {
        const [placesRes, label] = await Promise.all([
          api.get('/places/nearby', {
            params: {
              lat,
              lng,
              radius: rad,
              category: cat === 'all' ? undefined : cat,
            },
          }),
          reverseGeocode(lat, lng),
        ]);
        setPlaces(placesRes.data.places || []);
        setReports(placesRes.data.communityReports || []);
        setSourceNote(placesRes.data.sourceNote);
        if (label) setAddressLabel(label);
      } catch (err) {
        setSourceNote(getApiErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [category, radius]
  );

  // Auto-detect exact GPS on page open
  useEffect(() => {
    geo.requestCurrentLocation().then((c) => {
      if (c) {
        fetchPlacesForCoords(c.latitude, c.longitude);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Real-time travel watcher when enabled
  useEffect(() => {
    if (!liveTravel || !('geolocation' in navigator)) return;
    let lastFetchAt = 0;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        geo.setManualCoords(lat, lng);
        const now = Date.now();
        if (now - lastFetchAt > 15000) {
          lastFetchAt = now;
          fetchPlacesForCoords(lat, lng);
        }
      },
      () => setLiveTravel(false),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [liveTravel, geo, fetchPlacesForCoords]);

  const handleUseExactGps = async () => {
    const c = await geo.requestCurrentLocation();
    if (c) {
      await fetchPlacesForCoords(c.latitude, c.longitude);
    }
  };

  const handleAddressSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (addressQuery.trim().length < 3) return;
    setSearchingAddress(true);
    try {
      const results = await searchAddress(addressQuery);
      setAddressResults(results);
      if (results.length === 0) {
        setSourceNote('No matching address found. Try adding your city or area name.');
      }
    } finally {
      setSearchingAddress(false);
    }
  };

  const selectTravelAddress = async (place: GeocodedPlace) => {
    setLiveTravel(false);
    setAddressResults([]);
    setAddressQuery(place.displayName);
    setAddressLabel(place.displayName);
    geo.setManualCoords(place.latitude, place.longitude);
    await fetchPlacesForCoords(place.latitude, place.longitude);
  };

  const handleMapClick = async (lat: number, lng: number) => {
    setLiveTravel(false);
    geo.setManualCoords(lat, lng);
    await fetchPlacesForCoords(lat, lng);
  };

  const center: [number, number] = geo.coords
    ? [geo.coords.latitude, geo.coords.longitude]
    : [17.68883, 83.23686];

  const markers: MapMarker[] = [
    ...(geo.coords
      ? [
          {
            id: 'me',
            latitude: geo.coords.latitude,
            longitude: geo.coords.longitude,
            label: addressLabel ? `Selected Location: ${addressLabel}` : 'Selected Location',
            color: 'purple' as const,
          },
        ]
      : []),
    ...places.map((p) => ({
      id: p.id,
      latitude: p.latitude,
      longitude: p.longitude,
      label: `${p.name} (Verified Facility)`,
      description: `${p.category} • ${p.distanceKm} km away`,
      color: (p.category === 'police' ? 'blue' : p.category === 'hospital' ? 'green' : 'pink') as
        | 'blue'
        | 'green'
        | 'pink',
    })),
    ...reports.map((r) => ({
      id: r.id,
      latitude: r.latitude,
      longitude: r.longitude,
      label: `${r.title} (Community Report)`,
      description: `Severity: ${r.severity} • ${r.distanceKm} km`,
      color: 'amber' as const,
    })),
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">Nearby Safe Places</h1>
          <p className="text-sm text-slate-500">
            Detect exact GPS, search any travel address, or click the map to find hospitals, police stations &amp; pharmacies in real time.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            className="input-field w-auto"
            value={category}
            onChange={(e) => {
              const nextCat = e.target.value;
              setCategory(nextCat);
              if (geo.coords) fetchPlacesForCoords(geo.coords.latitude, geo.coords.longitude, nextCat, radius);
            }}
          >
            <option value="all">All Safe Places</option>
            <option value="police">Police Stations</option>
            <option value="hospital">Hospitals &amp; Clinics</option>
            <option value="pharmacy">Pharmacies</option>
          </select>
          <select
            className="input-field w-auto"
            value={radius}
            onChange={(e) => {
              const nextRad = Number(e.target.value);
              setRadius(nextRad);
              if (geo.coords) fetchPlacesForCoords(geo.coords.latitude, geo.coords.longitude, category, nextRad);
            }}
          >
            <option value={2000}>2 km</option>
            <option value={3000}>3 km</option>
            <option value={5000}>5 km</option>
            <option value={10000}>10 km</option>
          </select>
          <button onClick={handleUseExactGps} disabled={loading || geo.loading} className="btn-primary">
            <Crosshair className="h-4 w-4" />
            {geo.loading ? 'Detecting...' : 'Detect Exact GPS'}
          </button>
          <button
            onClick={() => setLiveTravel((v) => !v)}
            className={liveTravel ? 'btn-danger' : 'btn-secondary'}
          >
            {liveTravel ? <Square className="h-4 w-4" /> : <Radio className="h-4 w-4" />}
            {liveTravel ? 'Stop Live Travel' : 'Live Travel Mode'}
          </button>
        </div>
      </div>

      {/* Travel Address Search + Current Address Bar */}
      <div className="card-surface p-4 space-y-3">
        <form onSubmit={handleAddressSearch} className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              className="input-field pl-10"
              placeholder="Search any travel address, area, or landmark (e.g. MVP Colony Visakhapatnam)..."
              value={addressQuery}
              onChange={(e) => setAddressQuery(e.target.value)}
            />
          </div>
          <button type="submit" disabled={searchingAddress} className="btn-secondary">
            {searchingAddress ? 'Searching...' : 'Find Address'}
          </button>
        </form>

        {addressResults.length > 0 && (
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50 dark:divide-slate-800 dark:border-slate-700 dark:bg-slate-900">
            {addressResults.map((r, i) => (
              <button
                key={i}
                type="button"
                onClick={() => selectTravelAddress(r)}
                className="flex w-full items-center gap-2 px-3.5 py-2.5 text-left text-xs hover:bg-brand-50 dark:hover:bg-slate-800"
              >
                <MapPin className="h-3.5 w-3.5 shrink-0 text-brand-600" />
                <span>{r.displayName}</span>
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
          <span>
            <strong>Active Location:</strong>{' '}
            {addressLabel || (geo.coords ? `${geo.coords.latitude.toFixed(5)}, ${geo.coords.longitude.toFixed(5)}` : 'Waiting for GPS...')}
          </span>
          {geo.coords && (
            <span className="text-slate-500">
              {geo.coords.latitude.toFixed(5)}, {geo.coords.longitude.toFixed(5)}
              {geo.coords.accuracy ? ` (±${geo.coords.accuracy}m)` : ''} • Tip: Click anywhere on the map to pin an exact spot
            </span>
          )}
        </div>
      </div>

      {geo.error && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-medium text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          {geo.error}
        </div>
      )}

      {sourceNote && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          {sourceNote}
        </div>
      )}

      <div className="card-surface p-4">
        <InteractiveMap center={center} markers={markers} height="400px" onMapClick={handleMapClick} />
        <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
          <span>🟣 Selected / Live Location</span>
          <span>🔵 Police</span>
          <span>🟢 Hospital/Clinic</span>
          <span>🩷 Pharmacy</span>
          <span>🟠 Unverified Community Report</span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card-surface p-5">
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold">
            <ShieldCheck className="h-4 w-4 text-emerald-600" /> Public Facilities ({places.length})
          </h2>
          {places.length === 0 ? (
            <p className="text-sm text-slate-500">
              {loading ? 'Loading nearby facilities...' : 'Click "Detect Exact GPS", search an address, or click the map.'}
            </p>
          ) : (
            <div className="max-h-96 space-y-2.5 overflow-y-auto">
              {places.map((p) => (
                <div key={p.id} className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-700">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900 dark:text-white">{p.name}</p>
                      <p className="capitalize text-slate-500">
                        {p.category.replace('_', ' ')} •{' '}
                        <strong className="text-brand-700 dark:text-brand-300">
                          {formatDistanceWithMeters(p.distanceKm)}
                        </strong>{' '}
                        • ~{estimateEtaMinutes(p.distanceKm, 30)} min drive /{' '}
                        {estimateEtaMinutes(p.distanceKm, 5)} min walk
                      </p>
                      {p.address && <p className="mt-0.5 text-slate-400">{p.address}</p>}
                    </div>
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                      OSM Public
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-3">
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${p.latitude},${p.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-brand-600 hover:underline"
                    >
                      <Navigation className="h-3.5 w-3.5" /> Navigate
                    </a>
                    {p.phone && (
                      <a href={`tel:${p.phone}`} className="inline-flex items-center gap-1 font-semibold text-emerald-600 hover:underline">
                        <Phone className="h-3.5 w-3.5" /> {p.phone}
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card-surface p-5">
          <h2 className="mb-3 flex items-center gap-2 text-base font-bold">
            <AlertTriangle className="h-4 w-4 text-amber-600" /> Community Safety Reports ({reports.length})
          </h2>
          {reports.length === 0 ? (
            <p className="text-sm text-slate-500">No moderated community reports within this radius.</p>
          ) : (
            <div className="space-y-2.5">
              {reports.map((r) => (
                <div key={r.id} className="rounded-xl border border-amber-200 bg-amber-50/40 p-3 text-xs dark:border-amber-900 dark:bg-amber-950/20">
                  <div className="flex justify-between">
                    <p className="font-bold">{r.title}</p>
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                      Community Report
                    </span>
                  </div>
                  <p className="mt-0.5 capitalize text-slate-500">
                    {r.category.replace('_', ' ')} • {r.severity} severity • {r.distanceKm} km
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="card-surface flex flex-wrap items-center justify-between gap-3 p-4 text-xs">
        <span className="flex items-center gap-1.5 font-semibold">
          <Hospital className="h-4 w-4 text-brand-600" /> Quick External Search Fallback:
        </span>
        <div className="flex flex-wrap gap-3">
          <a href={`https://www.google.com/maps/search/police+station/@${center[0]},${center[1]},14z`} target="_blank" rel="noreferrer" className="font-semibold text-brand-600 hover:underline">
            Police Stations ↗
          </a>
          <a href={`https://www.google.com/maps/search/hospital/@${center[0]},${center[1]},14z`} target="_blank" rel="noreferrer" className="font-semibold text-brand-600 hover:underline">
            Hospitals ↗
          </a>
          <a href={`https://www.google.com/maps/search/pharmacy/@${center[0]},${center[1]},14z`} target="_blank" rel="noreferrer" className="font-semibold text-brand-600 hover:underline">
            Pharmacies ↗
          </a>
        </div>
      </div>
    </div>
  );
}
