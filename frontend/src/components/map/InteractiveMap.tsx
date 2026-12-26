import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export interface MapMarker {
  id: string;
  latitude: number;
  longitude: number;
  label: string;
  description?: string;
  color?: 'purple' | 'red' | 'blue' | 'green' | 'amber' | 'pink';
}

interface InteractiveMapProps {
  center: [number, number];
  zoom?: number;
  markers?: MapMarker[];
  polyline?: Array<[number, number]>;
  height?: string;
  onMapClick?: (lat: number, lng: number) => void;
}

const COLOR_HEX: Record<string, string> = {
  purple: '#7e22ce',
  red: '#dc2626',
  blue: '#2563eb',
  green: '#059669',
  amber: '#d97706',
  pink: '#db2777',
};

function createCircleIcon(color: string) {
  const hex = COLOR_HEX[color] || COLOR_HEX.purple;
  return L.divIcon({
    className: 'safeher-marker',
    html: `<div style="width:18px;height:18px;border-radius:9999px;background:${hex};border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.35);"></div>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
    popupAnchor: [0, -10],
  });
}

export function InteractiveMap({
  center,
  zoom = 14,
  markers = [],
  polyline,
  height = '380px',
  onMapClick,
}: InteractiveMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    if (onMapClick) {
      map.on('click', (e: L.LeafletMouseEvent) => {
        onMapClick(e.latlng.lat, e.latlng.lng);
      });
    }

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (mapRef.current) {
      mapRef.current.setView(center, mapRef.current.getZoom(), { animate: true });
    }
  }, [center]);

  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    for (const m of markers) {
      const marker = L.marker([m.latitude, m.longitude], {
        icon: createCircleIcon(m.color || 'purple'),
      }).addTo(group);

      const safeTitle = m.label.replace(/</g, '&lt;').replace(/>/g, '&gt;');
      const safeDesc = (m.description || '').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      marker.bindPopup(`<strong>${safeTitle}</strong>${safeDesc ? `<br/><span>${safeDesc}</span>` : ''}`);
    }

    if (polyline && polyline.length >= 2) {
      L.polyline(polyline, {
        color: '#9333ea',
        weight: 4,
        opacity: 0.85,
        dashArray: '8 6',
      }).addTo(group);
    }
  }, [markers, polyline]);

  return (
    <div
      ref={containerRef}
      style={{ height, width: '100%' }}
      className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700"
    />
  );
}
