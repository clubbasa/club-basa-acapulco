'use client';
import Link from 'next/link';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { Map as MapIcon, Navigation } from 'lucide-react';
import { useEffect, useState } from 'react';
import { LinkSpot } from '@/components/link-spot';
import { MapaPin } from '@/components/mapa-pin';
import { spotUrl, type Spot } from '@/components/shipping-options';
import { kmFromClub, shippingPrice } from '@/lib/envios';
import { auth, db } from '@/lib/firebase';

/**
 * Cotizador de Luigi para quien pide por WhatsApp o por fuera: sin horario límite
 * ni anticipación, y con el precio editable. No guarda nada.
 */
export default function Cotizar() {
  const [acceso, setAcceso] = useState<'revisando' | 'no' | 'si'>('revisando');
  const [spot, setSpot] = useState<Spot | null>(null);
  const [original, setOriginal] = useState<Spot | null>(null);
  const [verMapa, setVerMapa] = useState(false);
  // Tarifa elegida: si se mueve el pin, el precio se recalcula; si lo escribes tú, se respeta.
  const [tarifa, setTarifa] = useState<'club' | 'chihua' | null>(null);
  const [precio, setPrecio] = useState('');
  const [cuando, setCuando] = useState('');
  const [copiado, setCopiado] = useState(false);

  useEffect(() => onAuthStateChanged(auth, async (u) => {
    if (!u) return setAcceso('no');
    try {
      const d = (await getDoc(doc(db, 'users', u.uid))).data();
      if (d?.role === 'admin' && d?.status === 'active') return setAcceso('si');
    } catch {}
    try {
      const res = await fetch('/api/admin/yo', { headers: { Authorization: 'Bearer ' + (await u.getIdToken()) } });
      setAcceso(res.ok ? 'si' : 'no');
    } catch {
      setAcceso('no');
    }
  }), []);

  if (acceso !== 'si') {
    return (
      <main className="container max-w-xl py-16">
        <h1 className="display text-3xl font-bold">{acceso === 'revisando' ? 'Verificando acceso…' : 'Entra con tu cuenta de administrador'}</h1>
        {acceso === 'no' && <Link href="/login?next=/admin/cotizar" className="btn btn-toast mt-6">Iniciar sesión</Link>}
      </main>
    );
  }

  const mover = (s: Spot) => {
    setSpot(s);
    setCopiado(false);
    if (tarifa) {
      const nuevo = shippingPrice(tarifa, kmFromClub(s.lat, s.lng));
      setPrecio(nuevo === null ? '' : String(nuevo));
    }
  };
  const movido = !!spot && !!original && (spot.lat !== original.lat || spot.lng !== original.lng);

  const km = spot ? kmFromClub(spot.lat, spot.lng) : null;
  const tarifas = [
    { id: 'club' as const, nombre: 'Económico', costo: shippingPrice('club', km) },
    { id: 'chihua' as const, nombre: 'Más horarios', costo: shippingPrice('chihua', km) },
  ];
  const mensaje = [
    'Hola, tu envío de Club BASA:',
    precio && 'Costo: $' + precio,
    cuando.trim() && 'Entrega: ' + cuando.trim(),
    spot && 'Ubicación: ' + spotUrl(spot),
  ].filter(Boolean).join('\n');

  return (
    <main className="container max-w-xl py-8">
      <h1 className="display text-4xl font-semibold">Cotizar envío</h1>
      <p className="mt-2 text-ink/70">Solo para ti: sin horario límite ni anticipación.</p>
      <LinkSpot pegar onSpot={(s) => { setSpot(s); setOriginal(s); setPrecio(''); setTarifa(null); setCopiado(false); }} />

      {km !== null && (
        <div className="panel mt-4 space-y-2">
          <p className="font-bold">A {km.toFixed(1)} km del club, en línea recta.</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {tarifas.map(({ id, nombre, costo }) => (
              <button key={nombre} type="button" disabled={costo === null} onClick={() => { setTarifa(id); setPrecio(String(costo)); setCopiado(false); }} aria-pressed={tarifa === id} className={'btn ' + (tarifa === id ? 'btn-toast' : 'btn-ghost')}>
                {nombre}: {costo === null ? 'tú decides' : '$' + costo}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <a className="btn btn-mint" href={'https://www.google.com/maps/dir/?api=1&destination=' + spot!.lat + ',' + spot!.lng} target="_blank" rel="noopener noreferrer"><Navigation size={18} aria-hidden /> Ir</a>
            <button type="button" onClick={() => setVerMapa(!verMapa)} aria-expanded={verMapa} className="btn btn-ghost"><MapIcon size={18} aria-hidden /> {verMapa ? 'Ocultar mapa' : 'Ver mapa'}</button>
          </div>
          {verMapa && (
            <>
              <p className="text-sm text-ink/70">Arrastra el pin o toca donde sí se entrega.</p>
              <MapaPin spot={spot!} onMove={mover} />
            </>
          )}
          {movido && (
            <div role="status" className="space-y-2 rounded-2xl bg-oat p-3 text-sm">
              <p className="font-bold">Se actualizó a la nueva ubicación. La distancia y el mensaje ya la usan.</p>
              <button type="button" className="underline" onClick={() => mover(original!)}>Volver al pin que me mandaron</button>
            </div>
          )}
        </div>
      )}

      <div className="panel mt-4 space-y-4">
        <label className="field">Costo a cobrar ($)
          <input value={precio} onChange={(e) => { setPrecio(e.target.value.replace(/\D/g, '')); setTarifa(null); setCopiado(false); }} inputMode="numeric" placeholder="Escribe el que quieras" />
        </label>
        <label className="field">Día y hora (libre, opcional)
          <input value={cuando} onChange={(e) => { setCuando(e.target.value); setCopiado(false); }} placeholder="Hoy 9:30 p.m." />
        </label>
        <p className="whitespace-pre-line break-words rounded-2xl bg-oat p-3 text-sm">{mensaje}</p>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn btn-ghost" onClick={() => navigator.clipboard.writeText(mensaje).then(() => setCopiado(true)).catch(() => {})}>{copiado ? 'Copiado' : 'Copiar'}</button>
          <a className="btn btn-toast" href={'https://api.whatsapp.com/send?text=' + encodeURIComponent(mensaje)} target="_blank" rel="noopener noreferrer">WhatsApp</a>
        </div>
      </div>
    </main>
  );
}
