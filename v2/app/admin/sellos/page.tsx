'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { MAX_AJUSTE, MAX_SIX_POR_REGISTRO, META_SELLOS } from '@/lib/sellos-config';
import { TarjetaSellos } from '@/components/tarjeta-sellos';
import { enlaceAviso } from '@/lib/aviso-sellos';
import { conSaldo, fechaMovimiento, textoAdmin, type Movimiento } from '@/lib/movimientos';

type Cliente = { id: string; name?: string; whatsapp?: string; email?: string };
type Pendiente = { tipo: 'ajuste'; cambio: number } | { tipo: 'correccion'; anula: Movimiento };
const MOTIVOS = ['Me equivoqué al marcar', 'Compra que no marqué', 'Pedido cancelado', 'Cortesía'];
const signo = (n: number) => (n > 0 ? `+${n}` : `${n}`);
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
  const [todos, setTodos] = useState(false);
  const [corrigiendo, setCorrigiendo] = useState(false);
  const [quitar, setQuitar] = useState(true);
  const [cuantos, setCuantos] = useState(1);
  const [motivo, setMotivo] = useState('');
  const [pendiente, setPendiente] = useState<Pendiente | null>(null);
  const [ultimo, setUltimo] = useState<string | null>(null);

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
    setSellos(null); setMovimientos([]); setTodos(false); setUltimo(null); cerrar();
    if (!cliente) return;
    const ref = doc(db, 'loyalty', cliente.id);
    const b = onSnapshot(query(collection(ref, 'movements'), orderBy('createdAt', 'desc'), limit(200)), (s) => setMovimientos(s.docs.map((d) => ({ ...(d.data() as Omit<Movimiento, 'id'>), id: d.id }))));
    const a = onSnapshot(doc(db, 'loyalty', cliente.id), (s) => setSellos(s.data()?.sellos ?? 0), () => setAviso({ ok: false, texto: 'No pudimos leer sus sellos.' }));
    return () => { a(); b(); };
  }, [cliente]);

  const q = limpio(busca.trim());
  const encontrados = q ? (clientes ?? []).filter((c) => limpio(`${c.name} ${c.whatsapp} ${c.email}`).includes(q)).slice(0, 8) : [];
  const unidades = (n: number, una: string, varias: string) => `${n} ${n === 1 ? una : varias}`;

  function cerrar() { setCorrigiendo(false); setPendiente(null); setMotivo(''); setCuantos(1); setQuitar(true); }

  async function registrar(tipo: 'compra' | 'canje' | 'correccion' | 'ajuste', { cambio, anula }: { cambio?: number; anula?: string } = {}) {
    if (!cliente || !auth.currentUser) return;
    if (tipo === 'canje' && !confirm(`¿Entregar un six gratis a ${cliente.name} con ${six} six pagado(s)?`)) return;
    const nota = tipo === 'ajuste' || tipo === 'correccion' ? motivo.trim() : '';
    const llave = `${cliente.id}:${tipo}:${anula ?? cambio ?? six}:${nota}`;
    const folio = folios.current.get(llave) ?? crypto.randomUUID();
    folios.current.set(llave, folio);
    setOcupado(true); setAviso(null); setUltimo(null);
    try {
      const res = await fetch('/api/admin/sellos', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${await auth.currentUser.getIdToken()}` }, body: JSON.stringify({ uid: cliente.id, tipo, six, folio, anula, cambio, nota }) });
      const data = await res.json();
      if (res.status < 500) folios.current.delete(llave);
      if (!res.ok) throw new Error(data.error);
      setAviso({ ok: true, texto: tipo === 'correccion' ? `Deshecho. ${cliente.name} queda en ${data.sellos} sellos.` : tipo === 'ajuste' ? `Cambio aplicado. ${cliente.name} queda en ${data.sellos} sellos.` : tipo === 'canje' ? `Canje registrado: entrega ${six} six pagado(s) y 1 six gratis.` : `Listo: ${unidades(six, 'sello', 'sellos')} para ${cliente.name}.` });
      // Deshacer a la mano lo que se acaba de aplicar (un «deshacer» no ofrece otro).
      if (tipo !== 'correccion') setUltimo(folio);
      setSix(1); cerrar();
    } catch (e) {
      setAviso({ ok: false, texto: e instanceof Error && e.message ? e.message : 'No se pudo guardar. Vuelve a tocar el botón.' });
    } finally {
      setOcupado(false);
    }
  }

  const historial = conSaldo(movimientos, sellos ?? 0);
  const puedeDeshacer = (m: Movimiento) => !m.corregido && !(m.tipo === 'correccion' && movimientos.find((o) => o.id === m.anula)?.tipo === 'correccion');
  const delta = pendiente ? (pendiente.tipo === 'ajuste' ? pendiente.cambio : -pendiente.anula.cambio) : 0;
  const nuevoAjuste = (sellos ?? 0) + (quitar ? -cuantos : cuantos);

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
      {aviso && (
        <div role="status" className={`flex items-center justify-between gap-3 rounded-2xl p-4 font-bold ${aviso.ok ? 'bg-[#E7F4EC]' : 'bg-oat'}`}>
          <span>{aviso.texto}</span>
          {ultimo && movimientos.some((m) => m.id === ultimo) && <button disabled={ocupado} onClick={() => { setMotivo(''); setCorrigiendo(false); setPendiente({ tipo: 'correccion', anula: movimientos.find((m) => m.id === ultimo)! }); }} className="btn btn-ghost btn-sm shrink-0">Deshacer</button>}
        </div>
      )}
      {aviso_wa && <a href={aviso_wa} target="_blank" rel="noopener noreferrer" className="btn btn-wa w-full">Avisar por WhatsApp</a>}
      {cliente && sellos !== null && !pendiente && !corrigiendo && (
        <button onClick={() => { setCorrigiendo(true); setAviso(null); }} className="btn btn-ghost w-full">Corregir sellos</button>
      )}
      {cliente && sellos !== null && corrigiendo && !pendiente && (
        <section className="panel space-y-4" aria-label="Corregir sellos">
          <h2 className="display text-lg font-bold">Corregir sellos</h2>
          <div className="grid grid-cols-2 gap-2">
            <button aria-pressed={quitar} onClick={() => setQuitar(true)} className={`btn ${quitar ? 'btn-toast' : 'btn-ghost'}`}>Quitar</button>
            <button aria-pressed={!quitar} onClick={() => setQuitar(false)} className={`btn ${quitar ? 'btn-ghost' : 'btn-toast'}`}>Agregar</button>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="font-bold">¿Cuántos sellos?</span>
            <span className="stepper">
              <button aria-label="Un sello menos" onClick={() => setCuantos(Math.max(1, cuantos - 1))}>−</button>
              <span aria-live="polite">{cuantos}</span>
              <button aria-label="Un sello más" onClick={() => setCuantos(Math.min(MAX_AJUSTE, cuantos + 1))}>+</button>
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {MOTIVOS.map((t) => <button key={t} aria-pressed={motivo === t} onClick={() => setMotivo(t)} className={`btn btn-sm ${motivo === t ? 'btn-toast' : 'btn-ghost'}`}>{t}</button>)}
          </div>
          <label className="field">Motivo
            <input value={motivo} maxLength={140} onChange={(e) => setMotivo(e.target.value)} placeholder="Elige uno o escríbelo" />
          </label>
          <p className="font-bold">{nuevoAjuste < 0 ? `Solo tiene ${sellos} sellos.` : `Quedará en ${nuevoAjuste} (hoy tiene ${sellos}).`}</p>
          <button disabled={nuevoAjuste < 0 || !motivo.trim()} onClick={() => setPendiente({ tipo: 'ajuste', cambio: quitar ? -cuantos : cuantos })} className="btn btn-toast w-full">Revisar cambio</button>
          <button onClick={cerrar} className="btn btn-ghost w-full">Cancelar</button>
        </section>
      )}
      {cliente && sellos !== null && pendiente && (
        <section ref={(n) => n?.scrollIntoView({ block: 'nearest' })} className="panel space-y-3 !border-2 !border-toast" aria-label="Confirmar cambio">
          <h2 className="display text-lg font-bold">{pendiente.tipo === 'ajuste' ? `¿${delta < 0 ? 'Quitar' : 'Agregar'} ${unidades(Math.abs(delta), 'sello', 'sellos')} a ${cliente.name}?` : `¿Deshacer «${textoAdmin(pendiente.anula)}» (${signo(pendiente.anula.cambio)}) de ${cliente.name}?`}</h2>
          <p>Pasa de <strong>{sellos}</strong> a <strong>{sellos + delta}</strong> sellos.</p>
          {pendiente.tipo === 'ajuste' && <p>Motivo: {motivo}</p>}
          <button disabled={ocupado} onClick={() => registrar(pendiente.tipo, pendiente.tipo === 'ajuste' ? { cambio: pendiente.cambio } : { anula: pendiente.anula.id })} className="btn btn-toast w-full">Sí, aplicar</button>
          <button disabled={ocupado} onClick={() => setPendiente(null)} className="btn btn-ghost w-full">No, regresar</button>
        </section>
      )}
      {cliente && historial.length > 0 && (
        <section className="panel space-y-1 text-[15px]" aria-label="Historial">
          <h2 className="display text-lg font-bold">Historial</h2>
          {(todos ? historial : historial.slice(0, 8)).map((m) => (
            <div key={m.id} className="border-t border-ink/10 py-3 first:border-0">
              <div className="flex justify-between gap-3">
                <strong className={m.corregido ? 'line-through opacity-60' : ''}>{textoAdmin(m)}</strong>
                <strong className="shrink-0">{signo(m.cambio)}</strong>
              </div>
              <div className="flex justify-between gap-3 text-sm text-ink/60">
                <span>{fechaMovimiento(m, true)}{m.corregido ? ' · deshecho' : ''}</span>
                <span className="shrink-0">quedó en {m.saldo}</span>
              </div>
              {m.nota && <p className="text-sm">Motivo: {m.nota}</p>}
              {puedeDeshacer(m) && <button disabled={ocupado} onClick={() => { setAviso(null); setMotivo(''); setCorrigiendo(false); setPendiente({ tipo: 'correccion', anula: m }); }} className="btn btn-ghost btn-sm mt-2">Deshacer</button>}
            </div>
          ))}
          {!todos && historial.length > 8 && <button onClick={() => setTodos(true)} className="btn btn-ghost btn-sm w-full">Ver todo ({historial.length})</button>}
        </section>
      )}
    </main>
  );
}
