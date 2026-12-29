'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { AvisoPrueba } from '@/components/aviso-prueba';
import { fechaTexto, MAX_SIX_PROMOCION } from '@/lib/cupones-config';

type Cupon = { id: string; nombre: string; whatsapp: string; codigo: string; invita: string; estado: 'pendiente' | 'pagado' | 'cancelado' | 'vencido'; vence?: string; faltanSellos: boolean; sixPagados?: number; entregadoAt?: string };

export default function Cupones() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [datos, setDatos] = useState<{ cupones: Cupon[]; prueba: boolean } | null>(null);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [busca, setBusca] = useState('');
  const [cantidades, setCantidades] = useState<Record<string, number>>({});

  const llamar = useCallback(async (u: User, cuerpo?: object) => {
    const res = await fetch('/api/admin/cupones', { method: cuerpo ? 'POST' : 'GET', headers: { authorization: `Bearer ${await u.getIdToken()}`, ...(cuerpo ? { 'content-type': 'application/json' } : {}) }, body: cuerpo && JSON.stringify(cuerpo) });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(d.error || 'No se pudo conectar. Intenta de nuevo.');
    return d;
  }, []);

  useEffect(() => onAuthStateChanged(auth, setUser), []);
  useEffect(() => {
    if (user) llamar(user).then(setDatos).catch((e) => setError(e.message));
  }, [user, llamar]);

  async function resolver(c: Cupon, accion: 'pagado' | 'cancelado' | 'entregado') {
    const cantidad = c.sixPagados ?? (c.faltanSellos ? MAX_SIX_PROMOCION : cantidades[c.id] ?? 1);
    if (accion === 'entregado') {
      if (!user || !confirm(`¿Confirmar que entregaste el panquecito extra de ${c.nombre}?`)) return;
      setOcupado(true); setError('');
      try { await llamar(user, { id: c.id, accion }); } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo guardar.'); }
      await llamar(user).then(setDatos).catch((e) => setError(e.message)); setOcupado(false); return;
    }
    const pregunta = c.faltanSellos ? `¿Poner a ${c.invita} los ${cantidad} ${cantidad === 1 ? 'sello' : 'sellos'} que faltaron?`
      : c.estado === 'vencido' && accion === 'pagado' ? `¿${c.nombre} pagó ${cantidad === 1 ? '1 six' : '2 o más six'} antes de vencer? Entrégale ${cantidad} ${cantidad === 1 ? 'panquecito' : 'panquecitos'} extra si faltan. ${c.invita} gana ${cantidad} ${cantidad === 1 ? 'sello' : 'sellos'}.`
      : accion === 'pagado' ? `¿${c.nombre} ya pagó ${cantidad === 1 ? '1 six' : '2 o más six'}? Entrégale ${cantidad} ${cantidad === 1 ? 'panquecito' : 'panquecitos'} extra. ${c.invita} gana ${cantidad} ${cantidad === 1 ? 'sello' : 'sellos'}.` : `¿Cancelar el cupón de ${c.nombre}?`;
    if (!user || !confirm(pregunta)) return;
    setOcupado(true); setError('');
    try {
      await llamar(user, { id: c.id, accion, ...(accion === 'pagado' && !c.faltanSellos ? { sixPagados: cantidad } : {}), ...(c.estado === 'vencido' && accion === 'pagado' ? { pagoAntesDeVencer: true } : {}) });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar.');
    }
    await llamar(user).then(setDatos).catch((e) => setError(e.message));
    setOcupado(false);
  }

  const q = busca.trim().toLowerCase();
  const visibles = datos?.cupones.filter((c) => `${c.nombre} ${c.codigo} ${c.whatsapp} ${c.invita}`.toLowerCase().includes(q)) ?? [];

  if (user === null) return <main className="container max-w-md space-y-4 py-8"><h1 className="display text-3xl font-bold">Cupones</h1><p>Entra con tu cuenta de administrador.</p><Link href="/login?next=/admin/cupones" className="btn btn-toast w-full">Entrar</Link></main>;

  return (
    <main className="container max-w-md space-y-4 py-8">
      <h1 className="display text-3xl font-bold">Cupones</h1>
      {datos?.prueba && <AvisoPrueba />}
      {error && <p role="alert" className="rounded-2xl bg-oat p-4 font-bold">{error}</p>}
      {!datos && !error && <p>Cargando…</p>}
      {datos && !datos.cupones.length && <p>Todavía no hay cupones registrados.</p>}
      {!!datos?.cupones.length && (
        <label className="field">Buscar por código, nombre o WhatsApp
          <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </label>
      )}
      {!!datos?.cupones.length && !visibles.length && <p>Ningún cupón con ese dato.</p>}
      {visibles.map((c) => (
        <section key={c.id} className="panel space-y-2 !p-4">
          <div className="flex justify-between gap-3"><strong className="text-lg">{c.nombre}</strong><span className="font-bold text-toast">{c.estado}</span></div>
          <p className="text-sm">Invitó: <strong>{c.invita}</strong> · {c.codigo}</p>
          <p className="text-sm"><a className="underline" target="_blank" rel="noopener noreferrer" href={`https://wa.me/52${c.whatsapp}`}>WhatsApp {c.whatsapp}</a></p>
          {c.vence && c.estado !== 'pagado' && c.estado !== 'cancelado' && <p className="text-sm">Usar hasta: <strong>{fechaTexto(c.vence)}</strong></p>}
          {(c.estado === 'pendiente' || c.estado === 'vencido') && (
            <label className="field text-sm">¿Cuántos six pagó?
              <select value={cantidades[c.id] ?? 1} onChange={(e) => setCantidades((prev) => ({ ...prev, [c.id]: Number(e.target.value) }))}>
                <option value={1}>1 six</option>
                <option value={MAX_SIX_PROMOCION}>2 o más six</option>
              </select>
            </label>
          )}
          {c.faltanSellos && (
            <>
              <p role="alert" className="text-sm font-bold">No se pusieron los sellos de {c.invita}.</p>
              <button disabled={ocupado} onClick={() => resolver(c, 'pagado')} className="btn btn-toast w-full">Reintentar sellos</button>
            </>
          )}
          {c.estado === 'pagado' && !c.entregadoAt && (
            <>
              <p role="alert" className="rounded-xl bg-oat p-3 text-sm font-bold">Entregar panquecito extra solo si sigue pendiente.</p>
              <button disabled={ocupado} onClick={() => resolver(c, 'entregado')} className="btn btn-ghost w-full">Marcar panquecito entregado</button>
            </>
          )}
          {c.estado === 'pagado' && c.entregadoAt && <p className="text-sm font-bold">Panquecito extra marcado como entregado.</p>}
          {(c.estado === 'pendiente' || c.estado === 'vencido') && (
            <div className="flex gap-2">
              <button disabled={ocupado} onClick={() => resolver(c, 'pagado')} className="btn btn-toast flex-1">{c.estado === 'vencido' ? 'Pagó antes de vencer' : 'Ya pagó'}</button>
              <button disabled={ocupado} onClick={() => resolver(c, 'cancelado')} className="btn btn-ghost">Cancelar</button>
            </div>
          )}
        </section>
      ))}
    </main>
  );
}
