'use client';
import Link from 'next/link';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { LinkSpot } from '@/components/link-spot';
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

  const km = spot ? kmFromClub(spot.lat, spot.lng) : null;
  const tarifas = [
    { nombre: 'Económico', costo: shippingPrice('club', km) },
    { nombre: 'Más horarios', costo: shippingPrice('chihua', km) },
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
      <LinkSpot onSpot={(s) => { setSpot(s); setPrecio(''); setCopiado(false); }} />

      {km !== null && (
        <div className="panel mt-4 space-y-2">
          <p className="font-bold">A {km.toFixed(1)} km del club, en línea recta.</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {tarifas.map(({ nombre, costo }) => (
              <button key={nombre} type="button" disabled={costo === null} onClick={() => { setPrecio(String(costo)); setCopiado(false); }} className="btn btn-ghost">
                {nombre}: {costo === null ? 'tú decides' : '$' + costo}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="panel mt-4 space-y-4">
        <label className="field">Costo a cobrar ($)
          <input value={precio} onChange={(e) => { setPrecio(e.target.value.replace(/\D/g, '')); setCopiado(false); }} inputMode="numeric" placeholder="Escribe el que quieras" />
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
