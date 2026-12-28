'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { MAX_SIX_POR_REGISTRO, META_SELLOS } from '@/lib/sellos-config';
import { TarjetaSellos } from '@/components/tarjeta-sellos';
import { enlaceAviso } from '@/lib/aviso-sellos';
import { fechaMovimiento, textoMovimiento, type Movimiento } from '@/lib/movimientos';

type Cliente = { id: string; name?: string; whatsapp?: string; email?: string };
const limpio = (t = '') => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export default function PonerSellos() {
  const [clientes, setClientes] = useState<Cliente[] | null>(null);
  const [busca, setBusca] = useState('');
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [sellos, setSellos] = useState<number | null>(null);
  const [six, setSix] = useState(1);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  // Si falla la red, reintentar manda el mismo folio y no se cuenta dos veces.
  const folios = useRef(new Map<string, string>());
  const [acceso, setAcceso] = useState<boolean | null>(null);
  const [movimientos, setMovimientos] = useState<Movimiento[]>([]);

  // Mismo criterio que las reglas y el servidor: admins/{uid} con enabled.
  useEffect(() => onAuthStateChanged(auth, async (u) => {
    const d = u ? await getDoc(doc(db, 'admins', u.uid)).catch(() => null) : null;
    setAcceso(d?.data()?.enabled === true);
  }), []);

  useEffect(() => {
    if (!acceso) return;
    getDocs(collection(db, 'users'))
      .then((s) => setClientes(s.docs.map((d) => ({ ...(d.data() as Omit<Cliente, 'id'>), id: d.id }))))
      .catch(() => setAviso({ ok: false, texto: 'No pudimos cargar los clientes. Revisa que tu cuenta sea de administrador.' }));
  }, [acceso]);
  useEffect(() => {
    setSellos(null); setMovimientos([]);
    if (!cliente) return;
    const ref = doc(db, 'loyalty', cliente.id);
    const b = onSnapshot(query(collection(ref, 'movements'), orderBy('createdAt', 'desc'), limit(5)), (s) => setMovimientos(s.docs.map((d) => ({ ...(d.data() as Omit<Movimiento, 'id'>), id: d.id }))));
    const a = onSnapshot(doc(db, 'loyalty', cliente.id), (s) => setSellos(s.data()?.sellos ?? 0), () => setAviso({ ok: false, texto: 'No pudimos leer sus sellos.' }));
    return () => { a(); b(); };
  }, [cliente]);

  const q = limpio(busca.trim());
  const encontrados = q ? (clientes ?? []).filter((c) => limpio(`${c.name} ${c.whatsapp} ${c.email}`).includes(q)).slice(0, 8) : [];
  const unidades = (n: number, una: string, varias: string) => `${n} ${n === 1 ? una : varias}`;

  async function registrar(tipo: 'compra' | 'canje' | 'correccion', anula?: Movimiento) {
    if (!cliente || !auth.currentUser) return;
    if (tipo === 'canje' && !confirm(`¿Entregar un six gratis a ${cliente.name} con ${six} six pagado(s)?`)) return;
    if (anula && !confirm(`¿Corregir «${textoMovimiento(anula)}» de ${cliente.name}?`)) return;
    const llave = `${cliente.id}:${tipo}:${anula?.id ?? six}`;
    const folio = folios.current.get(llave) ?? crypto.randomUUID();
    folios.current.set(llave, folio);
    setOcupado(true); setAviso(null);
    try {
      const res = await fetch('/api/admin/sellos', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${await auth.currentUser.getIdToken()}` }, body: JSON.stringify({ uid: cliente.id, tipo, six, folio, anula: anula?.id }) });
      const data = await res.json();
      if (res.status < 500) folios.current.delete(llave);
      if (!res.ok) throw new Error(data.error);
      setAviso({ ok: true, texto: tipo === 'correccion' ? 'Corregido.' : tipo === 'canje' ? `Canje registrado: entrega ${six} six pagado(s) y 1 six gratis.` : `Listo: ${unidades(six, 'sello', 'sellos')} para ${cliente.name}.` });
      setSix(1);
    } catch (e) {
      setAviso({ ok: false, texto: e instanceof Error && e.message ? e.message : 'No se pudo guardar. Vuelve a tocar el botón.' });
    } finally {
      setOcupado(false);
    }
  }

  if (acceso === null) return <main className="container py-8">Verificando acceso…</main>;
  if (!acceso) return <main className="container max-w-md space-y-4 py-8"><h1 className="display text-3xl font-bold">Acceso restringido</h1><p>Entra con tu cuenta de administrador.</p><Link href="/login?next=/admin/sellos" className="btn btn-toast w-full">Entrar</Link></main>;
  const aviso_wa = cliente && sellos !== null ? enlaceAviso(cliente, sellos) : null;

  return (
    <main className="container max-w-md space-y-4 py-8">
      <h1 className="display text-3xl font-bold">Poner sellos</h1>
      <label className="field">Buscar cliente por nombre, WhatsApp o correo
        <input type="search" value={busca} onChange={(e) => { setBusca(e.target.value); setCliente(null); setAviso(null); }} placeholder={clientes ? 'Escribe para buscar' : 'Cargando clientes…'} />
      </label>
      {!cliente && encontrados.map((c) => (
        <button key={c.id} onClick={() => { setCliente(c); setSix(1); }} className="panel block w-full !p-4 text-left"><strong>{c.name || 'Sin nombre'}</strong><span className="block text-sm text-ink/60">{c.whatsapp || c.email}</span></button>
      ))}
      {!cliente && q && clientes && !encontrados.length && <p>No hay clientes con ese dato. El cliente primero crea su cuenta.</p>}
      {cliente && sellos !== null && (
        <>
          <TarjetaSellos sellos={sellos} titulo={<div><div className="text-[19px] font-bold">{cliente.name || 'Sin nombre'}</div><div className="text-sm text-oat/70">{cliente.whatsapp || cliente.email}</div></div>} />
          <section className="panel space-y-4">
            <div className="flex items-center justify-between gap-3">
              <span className="font-bold">¿Cuántos six compró?</span>
              <span className="stepper">
                <button aria-label="Quitar un six" onClick={() => setSix(Math.max(1, six - 1))}>−</button>
                <span aria-live="polite">{six}</span>
                <button aria-label="Agregar un six" onClick={() => setSix(Math.min(MAX_SIX_POR_REGISTRO, six + 1))}>+</button>
              </span>
            </div>
            <button disabled={ocupado} onClick={() => registrar('compra')} className="btn btn-toast w-full">Poner {unidades(six, 'sello', 'sellos')}</button>
            {sellos >= META_SELLOS && <button disabled={ocupado} onClick={() => registrar('canje')} className="btn btn-mint w-full">Entregar six gratis con {six} six</button>}
          </section>
        </>
      )}
      {aviso && <p role="status" className={`rounded-2xl p-4 font-bold ${aviso.ok ? 'bg-[#E7F4EC]' : 'bg-oat'}`}>{aviso.texto}</p>}
      {aviso_wa && <a href={aviso_wa} target="_blank" rel="noopener noreferrer" className="btn btn-wa w-full">Avisar por WhatsApp</a>}
      {cliente && movimientos.length > 0 && (
        <section className="panel space-y-3 text-[15px]">
          <h2 className="display text-lg font-bold">Últimos movimientos</h2>
          {movimientos.map((m) => (
            <div key={m.id} className="flex items-center justify-between gap-3">
              <span>{fechaMovimiento(m)} · {textoMovimiento(m)}{m.corregido ? ' (corregido)' : ''}</span>
              {m.tipo !== 'correccion' && !m.corregido && <button disabled={ocupado} onClick={() => registrar('correccion', m)} className="btn btn-ghost btn-sm shrink-0">Corregir</button>}
            </div>
          ))}
        </section>
      )}
    </main>
  );
}
