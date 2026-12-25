'use client';
import { useState } from 'react';
import { LocateFixed } from 'lucide-react';
import { CARRIERS, kmFromClub, shippingCeiling, shippingPrice, type CarrierId } from '@/lib/envios';

import type { Spot } from '@/lib/spot';

export type { Spot };

export const spotUrl = (s: Spot) => `https://maps.google.com/?q=${s.lat.toFixed(6)},${s.lng.toFixed(6)}`;

/** Calculadora: ubicación del cliente, distancia al club y opciones de reparto con su horario y costo. */
export function ShippingOptions({ spot, onSpot, value, onChange, fromLink = false }: { spot: Spot | null; onSpot: (s: Spot) => void; value: CarrierId; onChange: (id: CarrierId) => void; fromLink?: boolean }) {
  const [status, setStatus] = useState('');
  const km = spot ? kmFromClub(spot.lat, spot.lng) : null;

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
      <p role="status" className="text-sm text-ink/70">{status || (km !== null ? `${fromLink ? 'El punto del link está' : 'Estás'} a ${km.toFixed(1)} km del club, en línea recta.` : 'Elige quién te lo lleva.')}</p>
      <fieldset className="space-y-2">
        <legend className="sr-only">Repartidor</legend>
        {CARRIERS.map((c) => {
          const price = shippingPrice(c.id, km);
          const ceiling = shippingCeiling(c.id, km);
          const far = c.id === 'club' && km !== null && price === null;
          return (
            <label key={c.id} className="block cursor-pointer">
              <input type="radio" name="repartidor" className="peer sr-only" checked={value === c.id} onChange={() => onChange(c.id)} />
              <span className="flex items-start justify-between gap-3 rounded-2xl border-2 border-toast/10 p-4 peer-checked:border-toast peer-checked:bg-oat/60 peer-focus-visible:ring-2 peer-focus-visible:ring-mint">
                <span><b className="block">{c.name}</b><span className="block text-sm text-ink/70">{c.hours}</span><span className="block text-sm text-ink/60">{far ? 'A más de 4.7 km, solo si la ruta es directa: pregunta por WhatsApp. Te conviene Chihua o Ideo Mercado.' : ceiling ? `Según tráfico y acceso. ${c.note}` : c.note}</span></span>
                <b className="shrink-0 text-toast">{far ? 'Consultar' : price === null ? 'Por cotizar' : c.id === 'ideo' ? `Hasta aprox. $${price}` : ceiling ? `$${price} a $${ceiling}` : `Aprox. $${price}`}</b>
              </span>
            </label>
          );
        })}
      </fieldset>
      <p className="text-sm text-ink/70">Pide tu envío con al menos 2 horas de anticipación. Los repartidores son independientes: todo envío está sujeto a disponibilidad. Repartidor, hora y costo se confirman por WhatsApp antes de quedar en firme. El costo puede subir si el acceso es difícil o la ruta da muchas vueltas.</p>
    </div>
  );
}
