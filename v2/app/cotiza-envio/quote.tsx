'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { LocateFixed, MessageCircle, UtensilsCrossed } from 'lucide-react';
import { AvisoNocturno } from '@/components/aviso-nocturno';
import { CARRIERS, kmFromClub, priceLabel, shippingPrice, TARIFAS, type CarrierId } from '@/lib/envios';
import { spotUrl, type Spot } from '@/components/shipping-options';
import { METHODS, PICKUP_NOTICE_MIN, ROUTE_FEE, ROUTE_STOPS, waLink } from '@/lib/club';
import { useProducts } from '@/lib/use-products';

const QUOTE_STORAGE_KEY = 'basa-cotiza-envio';

const stopText = (id: string) => {
  const stop = ROUTE_STOPS.find((s) => s.id === id)!;
  return `${stop.name.split(' (')[0]} ${stop.time.split(' a ')[0]}`;
};

const routeWeekdays = ['diana', 'plaza', 'anclas'].map(stopText).join(', ');
const routeSaturday = ['lay', 'cima'].map(stopText).join(', ');
const clubTariffs = TARIFAS.club;
const extendedTariffs = TARIFAS.chihua;

/** Cotizador para mandar a prospectos: ubicación primero y dos opciones sin nombres de repartidores. */
export function Quote() {
  const catalogo = useProducts();
  const [spot, setSpot] = useState<Spot | null>(null);
  const [carrierId, setCarrierId] = useState<CarrierId>('club');
  const [status, setStatus] = useState('');
  useEffect(() => { sessionStorage.setItem('basa-cotizando', '1'); }, []);
  const km = spot ? kmFromClub(spot.lat, spot.lng) : null;
  const near = km !== null && priceLabel('club', km) !== 'Consultar';
  const six = catalogo?.find((p) => p.id === 'six')?.price || 150;

  const options = CARRIERS
    .filter((carrier) => carrier.id !== 'club' || near)
    .map((carrier) => ({
      ...carrier,
      name: !near && carrier.id === 'chihua' ? 'Envío a domicilio' : carrier.name,
      price: priceLabel(carrier.id, km),
    }));
  const chosen = options.find((o) => o.id === carrierId) ?? options[0];
  const shipping = chosen ? shippingPrice(chosen.id, km) : null;
  const comparison = [
    { name: METHODS.find((m) => m.id === 'recoger')!.title, price: METHODS.find((m) => m.id === 'recoger')!.price, note: `Pide ${PICKUP_NOTICE_MIN / 60} hora antes.` },
    { name: `En un ${METHODS.find((m) => m.id === 'ruta')!.title.toLowerCase()}`, price: `$${ROUTE_FEE}`, note: `Lun a vie: ${routeWeekdays}. Lun a sáb: ${routeSaturday}. Pide un día antes o mínimo 2 horas antes.` },
    { name: METHODS.find((m) => m.id === 'domicilio')!.title, price: `desde $${clubTariffs[0].precio}`, note: `Según la distancia: envío económico aprox. $${clubTariffs[0].precio} (hasta ${clubTariffs[0].hastaKm} km) o $${clubTariffs[1].precio} (hasta ${clubTariffs[1].hastaKm} km), según día y hora. Con más horarios, desde $${extendedTariffs[0].precio}. Pide 2 horas antes.` },
  ];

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

  const saveQuote = () => {
    if (!spot || !chosen) return;
    sessionStorage.setItem(QUOTE_STORAGE_KEY, JSON.stringify({ spot, carrier: chosen.id, saved: Date.now() }));
  };

  return (
    <main className="container max-w-xl py-8 sm:py-12">
      <p className="display text-xl font-semibold text-toast">Club BASA <span className="text-mintdark">Acapulco</span></p>
      <h1 className="display mt-4 text-4xl font-semibold sm:text-5xl">Cotiza tu envío</h1>
      <p className="mt-2 text-ink/70">Mira los precios primero. Tu ubicación solo sirve para calcular el envío.</p>
      <div className="mt-4 empty:hidden"><AvisoNocturno /></div>
      <section className="mt-6 rounded-2xl border border-toast/10 bg-white p-4">
        <h2 className="font-semibold">¿Cómo lo quieres recibir?</h2>
        <div className="mt-3 divide-y divide-toast/10">
          {comparison.map((row) => (
            <div key={row.name} className="grid gap-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[1fr_auto] sm:gap-x-4">
              <b>{row.name}</b><b className="text-toast sm:text-right">{row.price}</b>
              <p className="text-sm text-ink/70 sm:col-span-2">{row.note}</p>
            </div>
          ))}
        </div>
      </section>
      <button type="button" onClick={locate} className={`btn mt-6 w-full ${spot ? 'btn-mint' : 'btn-toast'}`}><LocateFixed size={18} aria-hidden /> {spot ? 'Ubicación agregada' : 'Ver cuánto cuesta'}</button>
      <p className="mt-2 text-center text-sm text-ink/70">Tu ubicación se calcula en tu teléfono. Solo la recibimos si tú la envías por WhatsApp. <Link href="/privacidad" className="underline">Aviso de privacidad</Link></p>
      <p role="status" className="mt-2 text-center text-sm text-ink/70">{status || (km !== null ? `Estás a ${km.toFixed(1)} km del club.` : '')}</p>
      {spot && (
        <fieldset className="mt-4 space-y-3">
          <legend className="sr-only">Tipo de envío</legend>
          {options.map((o) => (
            <label key={o.id} className="block cursor-pointer">
              <input type="radio" name="tipo" className="peer sr-only" checked={chosen.id === o.id} onChange={() => setCarrierId(o.id)} />
              <span className="block rounded-2xl border-2 border-toast/10 bg-white p-4 peer-checked:border-toast peer-checked:bg-oat/60 peer-focus-visible:ring-2 peer-focus-visible:ring-mint">
                <span className="flex items-baseline justify-between gap-3"><b className="text-lg">{o.name}</b><b className="shrink-0 text-lg text-toast">{o.price}</b></span>
                <span className="mt-1 block whitespace-pre-line text-sm text-ink/70">{o.hours}</span>
                <span className="block text-sm text-ink/60">{o.note}</span>
              </span>
            </label>
          ))}
          <p className="text-sm text-ink/70">Costo aproximado. Pide con 2 horas de anticipación; te confirmamos precio y hora por WhatsApp.</p>
          <p className="font-semibold text-ink">{shipping === null ? `Six de panquecitos $${six} + envío por cotizar` : `Six de panquecitos $${six} + envío aprox. $${shipping} = aprox. $${six + shipping}`}</p>
        </fieldset>
      )}
      <a href={waLink(message)} data-cuenta="envio" target="_blank" rel="noopener noreferrer" className="btn btn-ghost mt-6 w-full"><MessageCircle size={18} aria-hidden /> {spot ? 'Solo preguntar por WhatsApp' : 'Mandar mi ubicación por WhatsApp'}</a>
      {spot ? <Link href="/menu" onClick={saveQuote} className="btn btn-toast mt-3 w-full"><UtensilsCrossed size={18} aria-hidden /> Elegir sabores y pedir</Link> : <Link href="/menu" className="btn btn-ghost mt-3 w-full"><UtensilsCrossed size={18} aria-hidden /> Ver el menú</Link>}
    </main>
  );
}
