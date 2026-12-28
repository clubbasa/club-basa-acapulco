'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, doc, getDoc, getDocs, onSnapshot } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { META_SELLOS } from '@/lib/sellos-config';
import { FichaCliente, type Cliente, type Invitado } from '@/components/ficha-cliente';

const CERCA = 7; // desde cuántos sellos se considera «cerca del premio»
const limpio = (t = '') => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const FILTROS = {
  todos: { texto: 'Todos', pasa: () => true },
  premio: { texto: 'Premio listo', pasa: (n: number) => n >= META_SELLOS },
  cerca: { texto: 'Cerca del premio', pasa: (n: number) => n >= CERCA && n < META_SELLOS },
  con: { texto: 'Con sellos', pasa: (n: number) => n > 0 },
  sin: { texto: 'Sin sellos', pasa: (n: number) => n === 0 },
};
type Filtro = keyof typeof FILTROS;
type Saldo = { sellos: number; cuando: number };

export default function GestionSellos() {
  const [acceso, setAcceso] = useState<boolean | null>(null);
  const [clientes, setClientes] = useState<Cliente[] | null>(null);
  const [saldos, setSaldos] = useState<Map<string, Saldo> | null>(null);
  const [cupones, setCupones] = useState<{ lista: Invitado[]; prueba: boolean }>({ lista: [], prueba: false });
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [orden, setOrden] = useState<'sellos' | 'nombre' | 'reciente'>('sellos');
  const [elegido, setElegido] = useState<string | null>(null);
  const [error, setError] = useState('');

  // Mismo criterio que las reglas y el servidor: admins/{uid} con enabled.
  useEffect(() => onAuthStateChanged(auth, async (u) => {
    const d = u ? await getDoc(doc(db, 'admins', u.uid)).catch(() => null) : null;
    setAcceso(d?.data()?.enabled === true);
  }), []);

  useEffect(() => {
    if (!acceso) return;
    const fallo = () => setError('No pudimos cargar los clientes. Revisa tu conexión y vuelve a abrir la página.');
    getDocs(collection(db, 'users'))
      .then((s) => setClientes(s.docs.map((d) => ({ ...(d.data() as Omit<Cliente, 'id'>), id: d.id }))))
      .catch(fallo);
    // Los invitados son un extra: si fallan, el resto del panel sigue sirviendo.
    auth.currentUser?.getIdToken()
      .then((t) => fetch('/api/admin/cupones', { headers: { authorization: `Bearer ${t}` } }))
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setCupones({ lista: d.cupones, prueba: d.prueba }))
      .catch(() => {});
    return onSnapshot(collection(db, 'loyalty'), (s) => setSaldos(new Map(s.docs.map((d) => [d.id, { sellos: d.data().sellos ?? 0, cuando: d.data().updatedAt?.toMillis?.() ?? 0 }]))), fallo);
  }, [acceso]);

  if (acceso === null) return <main className="container py-8">Verificando acceso…</main>;
  if (!acceso) return <main className="container max-w-md space-y-4 py-8"><h1 className="display text-3xl font-bold">Acceso restringido</h1><p>Entra con tu cuenta de administrador.</p><Link href="/login?next=/admin/sellos" className="btn btn-toast w-full">Entrar</Link></main>;

  const listo = clientes && saldos;
  const todos = (listo ? clientes : []).map((c) => ({ ...c, sellos: saldos!.get(c.id)?.sellos ?? 0, cuando: saldos!.get(c.id)?.cuando ?? 0 }));
  const q = limpio(busca.trim());
  const visibles = todos
    .filter((c) => FILTROS[filtro].pasa(c.sellos) && (!q || limpio(`${c.name} ${c.whatsapp} ${c.email}`).includes(q)))
    .sort((a, b) => (orden === 'sellos' ? b.sellos - a.sellos : orden === 'reciente' ? b.cuando - a.cuando : 0) || (a.name || '').localeCompare(b.name || '', 'es'));
  const cliente = todos.find((c) => c.id === elegido);
  const porConfirmar = cupones.lista.filter((i) => i.estado === 'pendiente').length;

  return (
    <main className="container space-y-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="display text-3xl font-bold">Clientes y sellos</h1>
        <Link href="/admin/cupones" className="btn btn-ghost btn-sm">Cupones{porConfirmar ? ` (${porConfirmar} por confirmar)` : ''}</Link>
      </div>
      {error && <p role="alert" className="rounded-2xl bg-oat p-4 font-bold">{error}</p>}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)]">
        <div className={`space-y-3 ${cliente ? 'hidden lg:block' : ''}`}>
          <div className="grid grid-cols-3 gap-2">
            {([['todos', 'clientes'], ['premio', 'con premio listo'], ['cerca', 'cerca del premio']] as const).map(([f, texto]) => (
              <button key={f} onClick={() => setFiltro(f)} className={`panel !p-3 text-left ${filtro === f ? '!border-2 !border-toast' : ''}`}>
                <strong className="display block text-2xl">{listo ? todos.filter((c) => FILTROS[f].pasa(c.sellos)).length : '…'}</strong>
                <span className="block text-xs font-bold text-ink/60">{texto}</span>
              </button>
            ))}
          </div>
          <label className="field">Buscar cliente por nombre, WhatsApp o correo
            <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder={listo ? 'Escribe para buscar' : 'Cargando clientes…'} />
          </label>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filtros">
            {(Object.keys(FILTROS) as Filtro[]).map((f) => <button key={f} aria-pressed={filtro === f} onClick={() => setFiltro(f)} className={`btn btn-sm ${filtro === f ? 'btn-toast' : 'btn-ghost'}`}>{FILTROS[f].texto}</button>)}
          </div>
          <label className="field">Ordenar por
            <select value={orden} onChange={(e) => setOrden(e.target.value as typeof orden)}>
              <option value="sellos">Más sellos</option>
              <option value="reciente">Movimiento más reciente</option>
              <option value="nombre">Nombre</option>
            </select>
          </label>
          {listo && !visibles.length && <p className="py-3">{todos.length ? 'Ningún cliente con ese dato o filtro.' : 'Todavía no hay clientes. Cada quien crea su cuenta en Mi cuenta.'}</p>}
          <ul className="space-y-2" aria-label="Clientes">
            {visibles.map((c) => (
              <li key={c.id}>
                <button aria-current={c.id === elegido} onClick={() => { setElegido(c.id); if (!matchMedia('(min-width: 1024px)').matches) scrollTo(0, 0); }} className={`panel flex w-full items-center justify-between gap-3 !p-4 text-left ${c.id === elegido ? '!border-2 !border-toast' : ''}`}>
                  <span className="min-w-0"><strong className="block truncate">{c.name || 'Sin nombre'}</strong><span className="block truncate text-sm text-ink/60">{c.whatsapp || c.email}</span></span>
                  <span className="shrink-0 text-right">
                    <strong className="block">{c.sellos} de {META_SELLOS}</strong>
                    {c.sellos >= META_SELLOS
                      ? <span className="rounded-full bg-mintdark px-2 py-0.5 text-xs font-bold text-white">Premio listo</span>
                      : <span className="mt-1 block h-1.5 w-20 overflow-hidden rounded-full bg-oat"><span className="block h-full bg-toast" style={{ width: `${(c.sellos / META_SELLOS) * 100}%` }} /></span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className={`lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto ${cliente ? '' : 'hidden lg:block'}`}>
          {cliente ? (
            <div className="space-y-3">
              <button onClick={() => setElegido(null)} className="btn btn-ghost btn-sm">← Todos los clientes</button>
              <FichaCliente key={cliente.id} cliente={cliente} prueba={cupones.prueba} invitados={cupones.lista.filter((i) => i.invitaId === cliente.id)} />
            </div>
          ) : <p className="panel text-center text-ink/60">Toca un cliente para ver su tarjeta, ponerle sellos o corregirlos.</p>}
        </div>
      </div>
    </main>
  );
}
