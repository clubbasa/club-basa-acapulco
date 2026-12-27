'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { LocateFixed, MessageCircle, UtensilsCrossed } from 'lucide-react';
import { AvisoNocturno } from '@/components/aviso-nocturno';
import { kmFromClub, priceLabel } from '@/lib/envios';
import { spotUrl, type Spot } from '@/components/shipping-options';
import { waLink } from '@/lib/club';

type Tipo = 'economico' | 'horarios';

/** Cotizador para mandar a prospectos: ubicación primero y dos opciones sin nombres de repartidores. */
export function Quote() {
  const [spot, setSpot] = useState<Spot | null>(null);
  const [tipo, setTipo] = useState<Tipo>('economico');
  const [status, setStatus] = useState('');
  useEffect(() => { sessionStorage.setItem('basa-cotizando', '1'); }, []);
  const km = spot ? kmFromClub(spot.lat, spot.lng) : null;
  const near = km !== null && priceLabel('club', km) !== 'Consultar';

  const options = [
    ...(near ? [{ id: 'economico' as const, name: 'Envío económico', hours: 'Lun, mié y vie: 8:00 a.m. a 6:00 p.m.\nMar, jue y sáb: 8:00 a.m. a 1:00 p.m.', note: 'Para zonas cercanas, según disponibilidad.', price: priceLabel('club', km) }] : []),
    { id: 'horarios' as const, name: near ? 'Envío con más horarios' : 'Envío a domicilio', hours: 'Hasta las 8:00 p.m., según disponibilidad.', note: 'Puede haber cargo extra de $20 si se entrega en la calle o si hay que esperar más de 10 minutos.', price: priceLabel('chihua', km) },
  ];
  const chosen = options.find((o) => o.id === tipo) ?? options[0];

  const locate = () => {
    if (!navigator.geolocation) return setStatus('Tu navegador no comparte ubicación. Mándanosla por WhatsApp.');
    setStatus('Buscando tu ubicación…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { setSpot({ lat: coords.latitude, lng: coords.longitude }); setStatus(''); },
      () => setStatus('No pudimos obtenerla. Mándanos tu ubicación por WhatsApp.'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const message = spot
    ? `Hola, quiero panquecitos con envío.\n${chosen.name}: ${chosen.price} (por confirmar)\nDistancia: ${km!.toFixed(1)} km\nMi ubicación: ${spotUrl(spot)}`
    : 'Hola, quiero cotizar un envío de panquecitos.';

  return (
    <main className="container max-w-xl py-8 sm:py-12">
      <p className="display text-xl font-semibold text-toast">Club BASA <span className="text-mintdark">Acapulco</span></p>
      <h1 className="display mt-4 text-4xl font-semibold sm:text-5xl">Cotiza tu envío</h1>
      <p className="mt-2 text-ink/70">Comparte tu ubicación y te decimos cuánto cuesta.</p>
      <div className="mt-4 empty:hidden"><AvisoNocturno /></div>
      <button type="button" onClick={locate} className={`btn mt-6 w-full ${spot ? 'btn-mint' : 'btn-toast'}`}><LocateFixed size={18} aria-hidden /> {spot ? 'Ubicación agregada' : 'Ver cuánto cuesta'}</button>
      <p role="status" className="mt-2 text-center text-sm text-ink/70">{status || (km !== null ? `Estás a ${km.toFixed(1)} km del club.` : '')}</p>
      {spot && (
        <fieldset className="mt-4 space-y-3">
          <legend className="sr-only">Tipo de envío</legend>
          {options.map((o) => (
            <label key={o.id} className="block cursor-pointer">
              <input type="radio" name="tipo" className="peer sr-only" checked={chosen.id === o.id} onChange={() => setTipo(o.id)} />
              <span className="block rounded-2xl border-2 border-toast/10 bg-white p-4 peer-checked:border-toast peer-checked:bg-oat/60 peer-focus-visible:ring-2 peer-focus-visible:ring-mint">
                <span className="flex items-baseline justify-between gap-3"><b className="text-lg">{o.name}</b><b className="shrink-0 text-lg text-toast">{o.price}</b></span>
                <span className="mt-1 block whitespace-pre-line text-sm text-ink/70">{o.hours}</span>
                <span className="block text-sm text-ink/60">{o.note}</span>
              </span>
            </label>
          ))}
          <p className="text-sm text-ink/70">Costo aproximado. Pide con 2 horas de anticipación; te confirmamos precio y hora por WhatsApp.</p>
        </fieldset>
      )}
      <a href={waLink(message)} data-cuenta="envio" target="_blank" rel="noopener noreferrer" className={`btn mt-6 w-full ${spot ? 'btn-toast' : 'btn-ghost'}`}><MessageCircle size={18} aria-hidden /> {spot ? 'Pedir por WhatsApp' : 'Mandarla por WhatsApp'}</a>
      <Link href="/menu" className="btn btn-ghost mt-3 w-full"><UtensilsCrossed size={18} aria-hidden /> Ver el menú</Link>
      <p className="mt-6 text-center text-xs text-ink/60"><Link href="/privacidad" className="underline">Aviso de privacidad</Link></p>
    </main>
  );
}
