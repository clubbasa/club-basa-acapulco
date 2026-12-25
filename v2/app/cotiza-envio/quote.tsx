'use client';
import Link from 'next/link';
import { useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { ShippingOptions, spotUrl, type Spot } from '@/components/shipping-options';
import { CARRIERS, kmFromClub, priceLabel, type CarrierId } from '@/lib/envios';
import { waLink } from '@/lib/club';

/** Cotizador para mandar a prospectos: sin menú del sitio, solo cotizar y escribir por WhatsApp. */
export function Quote() {
  const [spot, setSpot] = useState<Spot | null>(null);
  const [carrier, setCarrier] = useState<CarrierId>('club');
  const message = spot
    ? `Hola, quiero panquecitos con envío.\nRepartidor: ${CARRIERS.find((c) => c.id === carrier)?.name}\nDistancia: ${kmFromClub(spot.lat, spot.lng).toFixed(1)} km\nCosto de envío que vi: ${priceLabel(carrier, kmFromClub(spot.lat, spot.lng))} (por confirmar)\nMi ubicación: ${spotUrl(spot)}`
    : 'Hola, quiero cotizar un envío de panquecitos.';
  return (
    <main className="container max-w-xl py-8 sm:py-12">
      <p className="display text-xl font-semibold text-toast">Club BASA <span className="text-mintdark">Acapulco</span></p>
      <h1 className="display mt-4 text-4xl font-semibold sm:text-5xl">Cotiza tu envío</h1>
      <p className="mt-2 text-ink/70">Comparte tu ubicación y mira cuánto cuesta llevarte tus panquecitos.</p>
      <div className="panel mt-6"><ShippingOptions spot={spot} onSpot={setSpot} value={carrier} onChange={setCarrier} /></div>
      <a href={waLink(message)} target="_blank" rel="noopener noreferrer" className="btn btn-toast mt-6 w-full"><MessageCircle size={18} aria-hidden /> Escribir por WhatsApp</a>
      <p className="mt-6 text-center text-xs text-ink/60"><Link href="/privacidad" className="underline">Aviso de privacidad</Link></p>
    </main>
  );
}
