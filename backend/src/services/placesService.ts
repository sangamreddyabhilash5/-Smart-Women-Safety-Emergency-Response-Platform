import { haversineDistanceKm } from '../utils/geo';

export interface SafePlace {
  id: string;
  name: string;
  category: 'hospital' | 'police' | 'pharmacy' | 'emergency_center';
  latitude: number;
  longitude: number;
  distanceKm: number;
  address?: string;
  phone?: string;
  openingHours?: string;
  source: 'openstreetmap' | 'community-report';
  verified: boolean;
}

/**
 * Fetches real nearby facilities from OpenStreetMap Overpass API.
 * Falls back gracefully with empty list + source message if Overpass is unreachable.
 */
export async function fetchNearbySafePlaces(params: {
  latitude: number;
  longitude: number;
  radiusMeters?: number;
  category?: string;
}): Promise<{ places: SafePlace[]; sourceNote: string; liveFetchSucceeded: boolean }> {
  const radius = Math.min(Math.max(params.radiusMeters || 3000, 500), 10000);
  const { latitude, longitude, category } = params;

  const amenityFilter =
    category === 'police'
      ? '["amenity"="police"]'
      : category === 'hospital'
      ? '["amenity"~"hospital|clinic"]'
      : category === 'pharmacy'
      ? '["amenity"="pharmacy"]'
      : '["amenity"~"police|hospital|clinic|pharmacy|fire_station"]';

  const query = `[out:json][timeout:10];(node${amenityFilter}(around:${radius},${latitude},${longitude});way${amenityFilter}(around:${radius},${latitude},${longitude}););out center 40;`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(query)}`,
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      throw new Error(`Overpass API returned HTTP ${res.status}`);
    }

    const data = (await res.json()) as {
      elements?: Array<{
        id: number;
        lat?: number;
        lon?: number;
        center?: { lat: number; lon: number };
        tags?: Record<string, string>;
      }>;
    };

    const places: SafePlace[] = (data.elements || [])
      .map((el) => {
        const lat = el.lat ?? el.center?.lat;
        const lng = el.lon ?? el.center?.lon;
        if (typeof lat !== 'number' || typeof lng !== 'number') return null;

        const amenity = el.tags?.amenity || '';
        const mappedCat: SafePlace['category'] =
          amenity === 'police'
            ? 'police'
            : amenity === 'pharmacy'
            ? 'pharmacy'
            : amenity === 'fire_station'
            ? 'emergency_center'
            : 'hospital';

        const addressParts = [
          el.tags?.['addr:street'],
          el.tags?.['addr:suburb'],
          el.tags?.['addr:city'],
        ].filter(Boolean);

        return {
          id: `osm-${el.id}`,
          name: el.tags?.name || `${mappedCat.replace('_', ' ')} facility`,
          category: mappedCat,
          latitude: lat,
          longitude: lng,
          distanceKm: haversineDistanceKm(latitude, longitude, lat, lng),
          address: addressParts.join(', ') || undefined,
          phone: el.tags?.phone || el.tags?.['contact:phone'] || undefined,
          openingHours: el.tags?.opening_hours || undefined,
          source: 'openstreetmap' as const,
          verified: true,
        };
      })
      .filter(Boolean) as SafePlace[];

    places.sort((a, b) => a.distanceKm - b.distanceKm);

    return {
      places,
      liveFetchSucceeded: true,
      sourceNote:
        'Facility records loaded live from OpenStreetMap (community-maintained public map data). Verify hours/phone before travelling.',
    };
  } catch (err) {
    return {
      places: [],
      liveFetchSucceeded: false,
      sourceNote: `Live OpenStreetMap Overpass lookup unavailable (${
        err instanceof Error ? err.message : 'network error'
      }). Use the navigation search links or call 112/108/100 directly.`,
    };
  }
}
