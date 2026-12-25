'use client';
import { useState } from 'react';
import { LocateFixed } from 'lucide-react';
import { CARRIERS, kmFromClub, priceLabel, type CarrierId } from '@/lib/envios';

import type { Spot } from '@/lib/spot';

export type { Spot };

export const spotUrl = (s: Spot) => `https://maps.google.com/?q=${s.lat.toFixed(6)},${s.lng.toFixed(6)}`;

/** Calculadora: ubicación del cliente, distancia al club y opciones de reparto con su horario y costo. */
export function ShippingOptions({ spot, onSpot, value, onChange, fromLink = false, economico = true }: { spot: Spot | null; onSpot: (s: Spot) => void; value: CarrierId; onChange: (id: CarrierId) => void; fromLink?: boolean; economico?: boolean }) {
  const [status, setStatus] = useState('');
  const km = spot ? kmFromClub(spot.lat, spot.lng) : null;

  const far = km !== null && priceLabel('club', km) === 'Consultar';
  const options = CARRIERS.filter((c) => c.id !== 'club' || (economico && !far));
  const chosen = options.some((c) => c.id === value) ? value : options[0].id;

  const locate = () => {
    if (!navigator.geolocation) return setStatus('Tu navegador no comparte ubicación. Te cotizamos por WhatsApp.');
    setStatus('Buscando tu ubicación…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { onSpot({ lat: coords.latitude, lng: coords.longitude }); setStatus(''); },
      () => setStatus('No pudimos obtenerla. Escribe tu dirección o compártela en el chat de WhatsApp.'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  return (
    <div className="space-y-3">
      <button type="button" onClick={locate} className={`btn w-full ${spot && !fromLink ? 'btn-mint' : 'btn-ghost'}`}><LocateFixed size={18} aria-hidden /> {spot && !fromLink ? 'Ubicación agregada' : 'Calcular con mi ubicación'}</button>
      <p role="status" className="text-sm text-ink/70">{status || (km !== null ? `${fromLink ? 'El punto del link está' : 'Estás'} a ${km.toFixed(1)} km del club, en línea recta.` : 'Comparte tu ubicación para ver el costo.')}</p>
      <fieldset className="space-y-2">
        <legend className="sr-only">Tipo de envío</legend>
        {options.map((c) => (
          <label key={c.id} className="block cursor-pointer">
            <input type="radio" name="repartidor" className="peer sr-only" checked={chosen === c.id} onChange={() => onChange(c.id)} />
            <span className="block rounded-2xl border-2 border-toast/10 p-4 peer-checked:border-toast peer-checked:bg-oat/60 peer-focus-visible:ring-2 peer-focus-visible:ring-mint">
              <span className="flex items-baseline justify-between gap-3"><b>{options.length === 1 ? 'Envío a domicilio' : c.name}</b>{km !== null && <b className="shrink-0 text-toast">{priceLabel(c.id, km)}</b>}</span>
              <span className="mt-1 block whitespace-pre-line text-sm text-ink/70">{c.hours}</span>
              <span className="block text-sm text-ink/60">{c.note}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <p className="text-sm text-ink/70">Costo aproximado. Pide con 2 horas de anticipación; te confirmamos precio y hora por WhatsApp.</p>
    </div>
  );
}
