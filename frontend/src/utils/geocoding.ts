export interface GeocodedPlace {
  displayName: string;
  latitude: number;
  longitude: number;
}

export type TravelProfile = 'driving' | 'walking' | 'cycling';

export interface RoadRoute {
  distanceKm: number;
  durationMinutes: number;
  coordinates: Array<[number, number]>;
  isRoadRoute: boolean;
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function formatDistanceWithMeters(km: number): string {
  const meters = Math.round(km * 1000);
  if (meters < 1000) return `${meters} m`;
  return `${km.toFixed(2)} km (${meters.toLocaleString()} m)`;
}

export function estimateEtaMinutes(km: number, speedKmh = 30): number {
  return Math.max(1, Math.round((km / speedKmh) * 60));
}

export async function searchAddress(query: string): Promise<GeocodedPlace[]> {
  const q = query.trim();
  if (q.length < 3) return [];

  const res = await fetch(
    `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(q)}`,
    { headers: { Accept: 'application/json' } }
  );
  if (!res.ok) return [];

  const data = (await res.json()) as Array<{
    display_name: string;
    lat: string;
    lon: string;
  }>;

  return data.map((item) => ({
    displayName: item.display_name,
    latitude: parseFloat(item.lat),
    longitude: parseFloat(item.lon),
  }));
}

export async function reverseGeocode(lat: number, lng: number): Promise<string | null> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`,
      { headers: { Accept: 'application/json' } }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { display_name?: string };
    return data.display_name || null;
  } catch {
    return null;
  }
}

export async function fetchRoadRoute(
  startLat: number,
  startLng: number,
  endLat: number,
  endLng: number,
  profile: TravelProfile = 'driving'
): Promise<RoadRoute> {
  const osrmProfile = profile === 'walking' ? 'foot' : profile === 'cycling' ? 'bike' : 'driving';
  try {
    const url = `https://router.project-osrm.org/route/v1/${osrmProfile}/${startLng},${startLat};${endLng},${endLat}?overview=full&geometries=geojson`;
    const res = await fetch(url);
    if (res.ok) {
      const data = (await res.json()) as {
        routes?: Array<{
          distance: number;
          duration: number;
          geometry?: { coordinates: Array<[number, number]> };
        }>;
      };
      const route = data.routes?.[0];
      if (route) {
        const coords: Array<[number, number]> = (route.geometry?.coordinates || []).map(
          ([lng, lat]) => [lat, lng]
        );
        const speedFallbackKmh = profile === 'walking' ? 5 : profile === 'cycling' ? 15 : 32;
        const distanceKm = Number((route.distance / 1000).toFixed(2));
        // OSRM foot/bike sometimes uses driving speeds on public server; ensure realistic walking/cycling ETA
        const rawMins = Math.round(route.duration / 60);
        const durationMinutes =
          profile === 'driving'
            ? Math.max(1, rawMins)
            : Math.max(1, Math.round((distanceKm / speedFallbackKmh) * 60));

        return {
          distanceKm,
          durationMinutes,
          coordinates: coords.length >= 2 ? coords : [[startLat, startLng], [endLat, endLng]],
          isRoadRoute: true,
        };
      }
    }
  } catch {
    // Fallback below
  }

  const straightKm = Number(haversineKm(startLat, startLng, endLat, endLng).toFixed(2));
  const speedKmh = profile === 'walking' ? 5 : profile === 'cycling' ? 15 : 30;
  return {
    distanceKm: straightKm,
    durationMinutes: Math.max(1, Math.round((straightKm / speedKmh) * 60)),
    coordinates: [
      [startLat, startLng],
      [endLat, endLng],
    ],
    isRoadRoute: false,
  };
}
