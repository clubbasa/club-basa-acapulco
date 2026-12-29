'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { META_SELLOS } from '@/lib/sellos-config';
import { TarjetaSellos } from '@/components/tarjeta-sellos';
import { fechaMovimiento, textoMovimiento, type Movimiento } from '@/lib/movimientos';

export default function MisSellos() {
  const router = useRouter();
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [sellos, setSellos] = useState<number | null>(null);
  const [movimientos, setMovimientos] = useState<Movimiento[]>([]);
  const [error, setError] = useState(false);

  useEffect(() => onAuthStateChanged(auth, setUser), []);
  useEffect(() => {
    setSellos(null); setMovimientos([]); setError(false);
    if (!user) return;
    const fallo = () => setError(true);
    const saldo = doc(db, 'loyalty', user.uid);
    const a = onSnapshot(saldo, (s) => setSellos(s.data()?.sellos ?? 0), fallo);
    const b = onSnapshot(query(collection(saldo, 'movements'), orderBy('createdAt', 'desc'), limit(20)), (s) => setMovimientos(s.docs.map((d) => ({ ...(d.data() as Omit<Movimiento, 'id'>), id: d.id }))), fallo);
    return () => { a(); b(); };
  }, [user]);

  const faltan = META_SELLOS - (sellos ?? 0);
  return (
    <main className="container max-w-md space-y-4 py-8">
      <h1 className="display text-3xl font-bold">{user?.displayName ? `Hola, ${user.displayName.split(' ')[0]}` : 'Mis sellos'}</h1>
      {user === null && <><p>Entra a tu cuenta para ver tus sellos.</p><Link href="/cuenta" className="btn btn-toast w-full">Entrar a mi cuenta</Link></>}
      {error && <p role="alert" className="panel">No pudimos cargar tus sellos. Revisa tu conexión y vuelve a abrir la página.</p>}
      {(user === undefined || (user && sellos === null && !error)) && <p>Cargando…</p>}
      {user && sellos !== null && !error && (
        <>
          <TarjetaSellos sellos={sellos} portada titulo={<h2 className="display text-[21px] font-bold">Mis sellos</h2>}>
            <p className="text-[17px] font-bold">{faltan <= 0 ? '¡Tarjeta completa! Pide un six y te entregamos tu six gratis.' : faltan === 1 ? 'Te falta 1 sello para tu six gratis.' : `Te faltan ${faltan} sellos para tu six gratis.`}</p>
          </TarjetaSellos>
          <p className="text-[15px] leading-relaxed text-ink/70">Un sello por cada six que compres. Con {META_SELLOS} sellos ganas un six gratis, que se entrega junto con la compra de otro six.</p>
          <Link href="/cuenta/invitar" className="btn btn-toast w-full">Invitar a un amigo</Link>
          {movimientos.length > 0 && (
            <section className="panel space-y-2 text-[15px]">
              <h2 className="display text-lg font-bold">Movimientos</h2>
              {movimientos.map((m) => (
                <div key={m.id} className="flex justify-between gap-3">
                  <span>{fechaMovimiento(m)} · {textoMovimiento(m)}</span>
                  <strong>{m.cambio > 0 ? `+${m.cambio}` : m.cambio}</strong>
                </div>
              ))}
            </section>
          )}
        </>
      )}
      {user && <button onClick={async () => { await signOut(auth); router.replace('/cuenta'); }} className="btn btn-ghost w-full">Cerrar sesión</button>}
    </main>
  );
}
