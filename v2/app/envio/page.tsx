'use client';
import Link from 'next/link';
import { useState } from 'react';
import { AvisoNocturno } from '@/components/aviso-nocturno';
import { ShippingOptions, type Spot } from '@/components/shipping-options';
import { LinkSpot } from '@/components/link-spot';
import { InstallButtons } from '@/components/install-buttons';
import type { CarrierId } from '@/lib/envios';

export default function Envio() {
  const [spot, setSpot] = useState<Spot | null>(null);
  const [fromLink, setFromLink] = useState(false);
  const [carrier, setCarrier] = useState<CarrierId>('club');
  return (
    <main className="container max-w-xl py-8 sm:py-12">
      <h1 className="display text-4xl font-semibold sm:text-5xl">Calcula tu envío</h1>
      <p className="mt-2 text-ink/70">Comparte tu ubicación y mira quién te lo puede llevar.</p>
      <div className="mt-4 empty:hidden"><AvisoNocturno /></div>
      <div className="panel mt-6"><ShippingOptions spot={spot} onSpot={(s) => { setSpot(s); setFromLink(false); }} fromLink={fromLink} value={carrier} onChange={setCarrier} /></div>
      <LinkSpot onSpot={(s) => { setSpot(s); setFromLink(true); }} />
      <Link href="/carrito?envio=domicilio" className="btn btn-toast mt-6 w-full">Hacer mi pedido</Link>
      <div className="mt-6"><InstallButtons current="envio" /></div>
    </main>
  );
}
