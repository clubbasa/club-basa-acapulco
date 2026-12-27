'use client';
import { useEffect, useState } from 'react';
import { collection, doc, getDocs, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Archivo, AVISO_SIN_ARCHIVO, CAJA, Campo, mensajeError, useSinSubir } from './campos';

type Producto = { id: string; name: string; category: string; price: number; description: string; image: string; videoUrl: string; active: boolean; sortOrder: number };
const CATEGORIAS = ['Desayunos', 'Bebidas', 'Especialidades'];
const NUEVO: Producto = { id: '', name: '', category: 'Desayunos', price: 0, description: '', image: '', videoUrl: '', active: true, sortOrder: 99 };

const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function Productos() {
  const [items, setItems] = useState<Producto[] | null>(null);
  const [edita, setEdita] = useState<string | null>(null);
  const [busca, setBusca] = useState('');
  const [error, setError] = useState('');

  const cargar = () =>
    getDocs(collection(db, 'products'))
      .then((s) => setItems(s.docs.map((d) => ({ ...NUEVO, ...d.data(), id: d.id }) as Producto).sort((a, b) => a.sortOrder - b.sortOrder)))
      .catch((e) => setError(mensajeError(e)));
  useEffect(() => { cargar(); }, []);

  if (error) return <p role="alert" className="font-bold text-toast">{error}</p>;
  if (!items) return <p>Cargando productos…</p>;

  const guardar = async (p: Producto) => {
    let id = p.id;
    if (!id) {
      id = slug(p.name) || 'producto';
      for (let n = 2; items.some((x) => x.id === id); n++) id = `${slug(p.name)}-${n}`;
    }
    const sortOrder = p.id ? p.sortOrder : Math.max(0, ...items.map((x) => x.sortOrder)) + 1;
    await setDoc(doc(db, 'products', id), { ...p, id, sortOrder, price: Number(p.price) || 0, updatedAt: serverTimestamp() }, { merge: true });
    await cargar();
    setEdita(null);
  };

  // El six y la pieza individual se editan en la pestaña de fichas.
  const lista = items.filter((p) => p.id !== 'six' && p.id !== 'single' && `${p.name} ${p.category}`.toLowerCase().includes(busca.trim().toLowerCase()));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar producto…" aria-label="Buscar producto" className={`${CAJA} !mt-0 flex-1`} />
        <button onClick={() => setEdita('')} className="btn btn-toast">+ Agregar producto</button>
      </div>
      {edita === '' && <Editor inicial={NUEVO} guardar={guardar} cancelar={() => setEdita(null)} />}
      {lista.map((p) => edita === p.id ? (
        <Editor key={p.id} inicial={p} guardar={guardar} cancelar={() => setEdita(null)} />
      ) : (
        <article key={p.id} className={`flex items-center gap-3 rounded-2xl bg-white p-3 shadow-soft ${p.active === false ? 'opacity-60' : ''}`}>
          <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-oat">{p.image && <img src={p.image} alt="" className="h-full w-full object-cover" />}</div>
          <div className="min-w-0 flex-1">
            <h3 className="font-bold leading-snug">{p.name}</h3>
            <p className="text-sm text-ink/70">{p.category} · {p.price > 0 ? `$${p.price}` : 'Precio al preguntar'}{p.videoUrl ? ' · con video' : ''}{p.active === false ? ' · oculto' : ''}</p>
            <p className="line-clamp-2 text-sm">{p.description}</p>
          </div>
          <button onClick={() => setEdita(p.id)} className="btn btn-ghost btn-sm shrink-0">Editar</button>
        </article>
      ))}
      {!lista.length && edita !== '' && <p>Ningún producto coincide con la búsqueda.</p>}
    </div>
  );
}

function Editor({ inicial, guardar, cancelar }: { inicial: Producto; guardar: (p: Producto) => Promise<void>; cancelar: () => void }) {
  const [p, setP] = useState(inicial);
  const [precio, setPrecio] = useState(inicial.price ? String(inicial.price) : '');
  const [ocupado, setOcupado] = useState(0);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const sinSubir = useSinSubir();
  const set = (cambios: Partial<Producto>) => setP((x) => ({ ...x, ...cambios }));
  const subiendo = (si: boolean) => setOcupado((n) => n + (si ? 1 : -1));
  const categorias = CATEGORIAS.includes(p.category) ? CATEGORIAS : [p.category, ...CATEGORIAS];

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!p.name.trim()) return setError('Ponle un nombre al producto.');
    if (sinSubir.detener()) return setError(AVISO_SIN_ARCHIVO);
    setError('');
    setGuardando(true);
    try {
      await guardar({ ...p, name: p.name.trim(), price: Number(precio) || 0 });
    } catch (err) {
      setError(mensajeError(err));
      setGuardando(false);
    }
  };

  return (
    <form onSubmit={enviar} className="space-y-3 rounded-2xl border-2 border-toast/30 bg-white p-4 shadow-soft">
      <h3 className="display text-xl font-semibold">{inicial.id ? `Editando: ${inicial.name}` : 'Producto nuevo'}</h3>
      <Campo titulo="Nombre"><input value={p.name} onChange={(e) => set({ name: e.target.value })} className={CAJA} /></Campo>
      <Campo titulo="Descripción" ayuda="Es lo que ve el cliente al abrir el producto."><textarea rows={3} value={p.description} onChange={(e) => set({ description: e.target.value })} className={CAJA} /></Campo>
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo titulo="Precio (pesos)" ayuda="Vacío = «Precio al preguntar»."><input type="number" min="0" inputMode="decimal" value={precio} onChange={(e) => setPrecio(e.target.value)} className={CAJA} /></Campo>
        <Campo titulo="Categoría"><select value={p.category} onChange={(e) => set({ category: e.target.value })} className={CAJA}>{categorias.map((c) => <option key={c}>{c}</option>)}</select></Campo>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Archivo tipo="foto" url={p.image} onCambio={(image) => set({ image })} onOcupado={subiendo} onFallo={sinSubir.marcar} />
        <Archivo tipo="video" url={p.videoUrl} onCambio={(videoUrl) => set({ videoUrl })} onOcupado={subiendo} onFallo={sinSubir.marcar} />
      </div>
      <label className="flex min-h-11 items-center gap-3 font-bold"><input type="checkbox" checked={p.active !== false} onChange={(e) => set({ active: e.target.checked })} className="h-5 w-5" /> Mostrar en el menú</label>
      {error && <p role="alert" className="font-bold text-toast">{error}</p>}
      <div className="flex gap-2">
        <button disabled={guardando || ocupado > 0} className="btn btn-toast flex-1">{guardando ? 'Guardando…' : ocupado > 0 ? 'Subiendo archivo…' : 'Guardar'}</button>
        <button type="button" onClick={cancelar} className="btn btn-ghost">Cancelar</button>
      </div>
    </form>
  );
}
