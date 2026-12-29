'use client';
import { fechaTexto } from '@/lib/cupones-config';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { collection, doc, limit, onSnapshot, orderBy, query } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { MAX_AJUSTE, MAX_SIX_POR_REGISTRO, META_SELLOS } from '@/lib/sellos-config';
import { TarjetaSellos } from '@/components/tarjeta-sellos';
import { enlaceAviso } from '@/lib/aviso-sellos';
import { conSaldo, fechaMovimiento, textoAdmin, type Movimiento } from '@/lib/movimientos';

export type Cliente = { id: string; name?: string; whatsapp?: string; email?: string; role?: string };
export type Invitado = { id: string; nombre: string; estado: string; vence?: string; invitaId: string };
type Pendiente = { tipo: 'ajuste'; cambio: number } | { tipo: 'correccion'; anula: Movimiento };
const MOTIVOS = ['Me equivoqué al marcar', 'Compra que no marqué', 'Pedido cancelado', 'Cortesía'];
const signo = (n: number) => (n > 0 ? `+${n}` : `${n}`);

/** Todo lo de un cliente: tarjeta, poner, premio, corregir, invitados e historial. */
export function FichaCliente({ cliente, invitados, prueba }: { cliente: Cliente; invitados: Invitado[]; prueba: boolean }) {
  const [sellos, setSellos] = useState<number | null>(null);
  const [six, setSix] = useState(1);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);
  // Si falla la red, reintentar manda el mismo folio y no se cuenta dos veces.
  const folios = useRef(new Map<string, string>());
  const [movimientos, setMovimientos] = useState<Movimiento[]>([]);
  const [todos, setTodos] = useState(false);
  const [corrigiendo, setCorrigiendo] = useState(false);
  const [quitar, setQuitar] = useState(true);
  const [cuantos, setCuantos] = useState(1);
  const [motivo, setMotivo] = useState('');
  const [pendiente, setPendiente] = useState<Pendiente | null>(null);
  const [ultimo, setUltimo] = useState<string | null>(null);

  useEffect(() => {
    const ref = doc(db, 'loyalty', cliente.id);
    const b = onSnapshot(query(collection(ref, 'movements'), orderBy('createdAt', 'desc'), limit(200)), (s) => setMovimientos(s.docs.map((d) => ({ ...(d.data() as Omit<Movimiento, 'id'>), id: d.id }))));
    const a = onSnapshot(doc(db, 'loyalty', cliente.id), (s) => setSellos(s.data()?.sellos ?? 0), () => setAviso({ ok: false, texto: 'No pudimos leer sus sellos.' }));
    return () => { a(); b(); };
  }, [cliente.id]);

  const unidades = (n: number, una: string, varias: string) => `${n} ${n === 1 ? una : varias}`;

  function cerrar() { setCorrigiendo(false); setPendiente(null); setMotivo(''); setCuantos(1); setQuitar(true); }

  async function registrar(tipo: 'compra' | 'canje' | 'correccion' | 'ajuste', { cambio, anula }: { cambio?: number; anula?: string } = {}) {
    if (!auth.currentUser) return;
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

  const aviso_wa = sellos !== null ? enlaceAviso(cliente, sellos) : null;

  return (
    <div className="space-y-4">
      {sellos === null && <p>Cargando su tarjeta…</p>}
      {sellos !== null && (
        <>
          <TarjetaSellos sellos={sellos} titulo={<div><div className="text-[19px] font-bold">{cliente.name || 'Sin nombre'}</div><div className="text-sm text-oat/70">{cliente.whatsapp || cliente.email}</div></div>} />
          <section className="panel space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="display text-lg font-bold">Poner sellos</h2>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="font-bold">¿Cuántos six compró?</span>
              <span className="stepper">
                <button aria-label="Quitar un six" onClick={() => setSix(Math.max(1, six - 1))}>−</button>
                <span aria-live="polite">{six}</span>
                <button aria-label="Agregar un six" onClick={() => setSix(Math.min(MAX_SIX_POR_REGISTRO, six + 1))}>+</button>
              </span>
            </div>
            <button disabled={ocupado} onClick={() => registrar('compra')} className="btn btn-toast w-full">Poner {unidades(six, 'sello', 'sellos')}</button>
          </section>
          <section className="panel space-y-3">
            <h2 className="display text-lg font-bold">Six gratis</h2>
            {sellos >= META_SELLOS
              ? <><p>Ya lo tiene. Se entrega junto con la compra de {unidades(six, 'six', 'six')} (la cantidad de arriba).</p><button disabled={ocupado} onClick={() => registrar('canje')} className="btn btn-mint w-full">Entregar six gratis con {six} six</button></>
              : <p>Le {META_SELLOS - sellos === 1 ? 'falta 1 sello' : `faltan ${META_SELLOS - sellos} sellos`} para ganarlo.</p>}
          </section>
        </>
      )}
      {aviso && (
        <div role="status" className={`flex items-center justify-between gap-3 rounded-2xl p-4 font-bold ${aviso.ok ? 'bg-[#E7F4EC]' : 'bg-oat'}`}>
          <span>{aviso.texto}</span>
          {ultimo && movimientos.some((m) => m.id === ultimo) && <button disabled={ocupado} onClick={() => { setMotivo(''); setCorrigiendo(false); setPendiente({ tipo: 'correccion', anula: movimientos.find((m) => m.id === ultimo)! }); }} className="btn btn-ghost btn-sm shrink-0">Deshacer</button>}
        </div>
      )}
      {aviso_wa && (
        <div className="grid grid-cols-2 gap-2">
          <a href={aviso_wa} target="_blank" rel="noopener noreferrer" className="btn btn-wa">Avisar por WhatsApp</a>
          <a href={aviso_wa.split('?')[0]} target="_blank" rel="noopener noreferrer" className="btn btn-ghost">Abrir chat</a>
        </div>
      )}
      {sellos !== null && !pendiente && !corrigiendo && (
        <button onClick={() => { setCorrigiendo(true); setAviso(null); }} className="btn btn-ghost w-full">Corregir sellos</button>
      )}
      {sellos !== null && corrigiendo && !pendiente && (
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
      {sellos !== null && pendiente && (
        <section ref={(n) => n?.scrollIntoView({ block: 'nearest' })} className="panel space-y-3 !border-2 !border-toast" aria-label="Confirmar cambio">
          <h2 className="display text-lg font-bold">{pendiente.tipo === 'ajuste' ? `¿${delta < 0 ? 'Quitar' : 'Agregar'} ${unidades(Math.abs(delta), 'sello', 'sellos')} a ${cliente.name}?` : `¿Deshacer «${textoAdmin(pendiente.anula)}» (${signo(pendiente.anula.cambio)}) de ${cliente.name}?`}</h2>
          <p>Pasa de <strong>{sellos}</strong> a <strong>{sellos + delta}</strong> sellos.</p>
          {pendiente.tipo === 'ajuste' && <p>Motivo: {motivo}</p>}
          <button disabled={ocupado} onClick={() => registrar(pendiente.tipo, pendiente.tipo === 'ajuste' ? { cambio: pendiente.cambio } : { anula: pendiente.anula.id })} className="btn btn-toast w-full">Sí, aplicar</button>
          <button disabled={ocupado} onClick={() => setPendiente(null)} className="btn btn-ghost w-full">No, regresar</button>
        </section>
      )}
      <section className="panel space-y-2 text-[15px]" aria-label="Invitados">
        <h2 className="display text-lg font-bold">Invitados</h2>
        {prueba && <p className="text-sm font-bold text-mintdark">Vista de prueba: aquí solo salen cupones de prueba.</p>}
        {!invitados.length && <p className="text-ink/60">Todavía no ha invitado a nadie.</p>}
        {invitados.map((i) => (
          <div key={i.id} className="flex justify-between gap-3"><span>{i.nombre}{i.estado === 'pendiente' && i.vence ? <small className="block text-ink/60">Usar hasta el {fechaTexto(i.vence)}</small> : null}</span><strong>{i.estado === 'vencido' ? 'Venció' : i.estado}</strong></div>
        ))}
        {invitados.some((i) => i.estado === 'pendiente') && <Link href="/admin/cupones" className="btn btn-ghost btn-sm w-full">Confirmar pago en Cupones</Link>}
      </section>
      {historial.length > 0 && (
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
    </div>
  );
}
