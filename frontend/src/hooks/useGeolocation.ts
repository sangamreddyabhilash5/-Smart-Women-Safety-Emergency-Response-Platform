import { useCallback, useEffect, useState } from 'react';
import type { Coordinates } from '../types';
import { getOfflineLocation, saveOfflineLocation } from '../utils/offlineDb';

function getBrowserPosition(options: PositionOptions): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, options);
  });
}

export function useGeolocation() {
  const [coords, setCoords] = useState<Coordinates | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [permission, setPermission] = useState<PermissionState | 'unsupported'>('prompt');

  useEffect(() => {
    getOfflineLocation().then((cached) => {
      if (cached) setCoords((prev) => prev || cached);
    });

    if (!('geolocation' in navigator)) {
      setPermission('unsupported');
      return;
    }

    navigator.permissions
      ?.query({ name: 'geolocation' as PermissionName })
      .then((status) => {
        setPermission(status.state);
        status.onchange = () => setPermission(status.state);
      })
      .catch(() => {});
  }, []);

  const requestCurrentLocation = useCallback(async (): Promise<Coordinates | null> => {
    if (!('geolocation' in navigator)) {
      setError('Geolocation is not supported by this browser. Search your address or click the map.');
      return null;
    }

    setLoading(true);
    setError(null);

    try {
      // 1. Try high-accuracy GPS/Wi-Fi fix first
      const pos = await getBrowserPosition({
        enableHighAccuracy: true,
        timeout: 8000,
        maximumAge: 0,
      });
      const next: Coordinates = {
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
        accuracy: Math.round(pos.coords.accuracy),
        updatedAt: new Date(pos.timestamp).toISOString(),
      };
      setCoords(next);
      saveOfflineLocation(next);
      setPermission('granted');
      setLoading(false);
      return next;
    } catch (err) {
      const geoErr = err as GeolocationPositionError;

      // 2. If not explicitly denied, retry with standard accuracy (helps on Windows laptops)
      if (geoErr?.code !== 1) {
        try {
          const fallbackPos = await getBrowserPosition({
            enableHighAccuracy: false,
            timeout: 8000,
            maximumAge: 60000,
          });
          const next: Coordinates = {
            latitude: fallbackPos.coords.latitude,
            longitude: fallbackPos.coords.longitude,
            accuracy: Math.round(fallbackPos.coords.accuracy),
            updatedAt: new Date(fallbackPos.timestamp).toISOString(),
          };
          setCoords(next);
          saveOfflineLocation(next);
          setPermission('granted');
          setLoading(false);
          return next;
        } catch {
          // Continue to IP fallback
        }
      } else {
        setPermission('denied');
      }

      // 3. Approximate IP-based fallback so map is never stuck on an unrelated city
      try {
        const ipRes = await fetch('https://ipwho.is/');
        if (ipRes.ok) {
          const ipData = (await ipRes.json()) as {
            success?: boolean;
            latitude?: number;
            longitude?: number;
            city?: string;
          };
          if (ipData.success && typeof ipData.latitude === 'number' && typeof ipData.longitude === 'number') {
            const approx: Coordinates = {
              latitude: ipData.latitude,
              longitude: ipData.longitude,
              accuracy: 5000,
              updatedAt: new Date().toISOString(),
            };
            setCoords(approx);
            saveOfflineLocation(approx);
            setError(
              `Browser GPS unavailable (${
                geoErr?.code === 1
                  ? 'permission denied'
                  : 'turn ON Windows Settings → Privacy & security → Location'
              }). Using approximate ${ipData.city || 'IP'} location — click the map or search your exact address.`
            );
            setLoading(false);
            return approx;
          }
        }
      } catch {
        // Ignore IP lookup failure
      }

      setError(
        geoErr?.code === 1
          ? 'Location permission denied. Click the site icon in your browser address bar → Location → Allow, or search your address below.'
          : 'Could not detect device GPS. Turn ON Windows Location Services or search your address / click the map.'
      );
      setLoading(false);
      return null;
    }
  }, []);

  const setManualCoords = useCallback((latitude: number, longitude: number) => {
    const next: Coordinates = {
      latitude,
      longitude,
      accuracy: 10,
      updatedAt: new Date().toISOString(),
    };
    setCoords(next);
    saveOfflineLocation(next);
    setError(null);
  }, []);

  return { coords, error, loading, permission, requestCurrentLocation, setCoords, setManualCoords };
}
