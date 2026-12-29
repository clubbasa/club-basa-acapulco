'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Crown } from 'lucide-react';
import { auth } from '@/lib/firebase';
import { AvisoPrueba } from '@/components/aviso-prueba';
import { fechaTexto, MAX_SIX_PROMOCION } from '@/lib/cupones-config';
import { META_SELLOS } from '@/lib/sellos-config';
import { CuponCondiciones } from '@/components/cupon-condiciones';

type Datos = { codigo: string; prueba: boolean; invitados: { nombre: string; estado: 'pendiente' | 'pagado' | 'cancelado' | 'vencido'; vence?: string; sixPagados?: number }[] };
const ESTADOS = { pendiente: 'Falta su compra', cancelado: 'Cancelado', vencido: 'Venció' };

export default function Invitar() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [datos, setDatos] = useState<Datos | null>(null);
  const [error, setError] = useState('');
  const [copiado, setCopiado] = useState(false);

  useEffect(() => onAuthStateChanged(auth, setUser), []);
  useEffect(() => {
    setDatos(null); setError('');
    if (!user) return;
    user.getIdToken()
      .then((t) => fetch('/api/cupones/mio', { headers: { authorization: `Bearer ${t}` } }))
      .then(async (r) => { const d = await r.json(); if (!r.ok) throw new Error(d.error); setDatos(d); })
      .catch((e) => setError(e.message || 'No pudimos cargar tu código.'));
  }, [user]);

  const link = datos ? `${location.origin}/cupon?c=${datos.codigo}` : '';
  const mensaje = `Te regalo hasta ${MAX_SIX_PROMOCION} panquecitos de Club BASA: 1 por cada six en tu primera compra. Registra mi cupón aquí y pide tu primer six: ${link}`;

  return (
    <main className="container max-w-md space-y-4 py-8">
      <section className="rounded-3xl border-4 border-gold bg-ink p-6 text-white">
        <p className="flex items-center gap-2 font-bold"><Crown className="text-gold" aria-hidden /> Recompensas <span className="text-gold">Club VIP</span></p>
        <h1 className="display mt-2 text-3xl font-bold">Invita y gana</h1>
        <p className="mt-2">Tu amigo recibe en su primera compra 1 panquecito extra por cada six, máximo {MAX_SIX_PROMOCION}. Tú ganas 1 sello por cada six que compre, máximo {MAX_SIX_PROMOCION}; con {META_SELLOS} sellos tienes un six gratis al comprar otro six.</p>
      </section>
      {user === null && <><p>Entra o crea tu cuenta para tener tu código.</p><Link href="/cuenta" className="btn btn-toast w-full">Entrar o registrarme</Link></>}
      {error && <p role="alert" className="panel">{error} <Link href="/cuenta" className="underline">Ir a Mi cuenta</Link></p>}
      {(user === undefined || (user && !datos && !error)) && <p>Cargando…</p>}
      {datos && (
        <>
          {datos.prueba && <AvisoPrueba />}
          <section className="panel space-y-3 text-center">
            <p className="font-bold">Tu código</p>
            <p className="display text-4xl font-bold tracking-wider text-toast">{datos.codigo}</p>
            <a className="btn btn-wa w-full" target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${encodeURIComponent(mensaje)}`}>Compartir por WhatsApp</a>
            <button className="btn btn-ghost w-full" onClick={() => navigator.clipboard.writeText(link).then(() => setCopiado(true))}>{copiado ? 'Link copiado' : 'Copiar mi link'}</button>
          </section>
          <section className="panel space-y-2">
            <h2 className="display text-lg font-bold">Tus invitados</h2>
            {!datos.invitados.length && <p>Todavía nadie usa tu código.</p>}
            {datos.invitados.map((i, n) => <div key={n} className="flex justify-between gap-3"><span>{i.nombre}{i.estado === 'pendiente' && i.vence ? <small className="block text-ink/60">Usar hasta el {fechaTexto(i.vence)}</small> : null}</span><strong>{i.estado === 'pagado' ? `Ganaste ${i.sixPagados ?? MAX_SIX_PROMOCION} ${i.sixPagados === 1 ? 'sello' : 'sellos'}` : ESTADOS[i.estado]}</strong></div>)}
          </section>
          <Link href="/cuenta/sellos" className="btn btn-toast w-full">Ver mis sellos</Link>
          <CuponCondiciones />
        </>
      )}
    </main>
  );
}
