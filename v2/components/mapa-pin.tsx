'use client';
import 'leaflet/dist/leaflet.css';
import type { Map, Marker } from 'leaflet';
import { useEffect, useRef } from 'react';
import type { Spot } from '@/lib/spot';

const PIN = '<svg width="36" height="46" viewBox="0 0 36 46"><path d="M18 1C8.6 1 1 8.4 1 17.6 1 30 18 45 18 45s17-15 17-27.4C35 8.4 27.4 1 18 1z" fill="#9B2C1D" stroke="#fff" stroke-width="2"/><circle cx="18" cy="17" r="6" fill="#fff"/></svg>';

/** Mapa con un pin que se arrastra (o se pone tocando) para corregir el punto de entrega. */
export function MapaPin({ spot, onMove }: { spot: Spot; onMove: (s: Spot) => void }) {
  const caja = useRef<HTMLDivElement>(null);
  const mapa = useRef<{ map: Map; pin: Marker } | null>(null);
  const actual = useRef(spot);
  const avisar = useRef(onMove);
  actual.current = spot;
  avisar.current = onMove;

  useEffect(() => {
    let cerrado = false;
    import('leaflet').then(({ default: L }) => {
      if (cerrado || !caja.current) return;
      const { lat, lng } = actual.current;
      const map = L.map(caja.current).setView([lat, lng], 18);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
      const icon = L.divIcon({ html: PIN, className: '', iconSize: [36, 46], iconAnchor: [18, 45] });
      const pin = L.marker([lat, lng], { draggable: true, autoPan: true, icon }).addTo(map);
      pin.on('dragend', () => { const p = pin.getLatLng(); avisar.current({ lat: p.lat, lng: p.lng }); });
      map.on('click', (e) => avisar.current({ lat: e.latlng.lat, lng: e.latlng.lng }));
      mapa.current = { map, pin };
    });
    return () => { cerrado = true; mapa.current?.map.remove(); mapa.current = null; };
  }, []);

  useEffect(() => {
    if (!mapa.current) return;
    mapa.current.pin.setLatLng([spot.lat, spot.lng]);
    mapa.current.map.panTo([spot.lat, spot.lng]);
  }, [spot.lat, spot.lng]);

  return <div ref={caja} className="relative z-0 h-80 w-full overflow-hidden rounded-2xl border border-toast/20" />;
}
