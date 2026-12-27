'use client';
import { useEffect, useState } from 'react';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { leerFichas, mezclar, type Fichas } from '@/lib/use-sabores';
import type { Sabor } from '@/components/panquecitos/data';
import { Archivo, AVISO_SIN_ARCHIVO, CAJA, Campo, mensajeError, useSinSubir } from './campos';

export function FichasSabores() {
  const [fichas, setFichas] = useState<Fichas | null>(null);
  const [edita, setEdita] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => { leerFichas().then(setFichas).catch((e) => setError(mensajeError(e))); }, []);

  if (error) return <p role="alert" className="font-bold text-toast">{error}</p>;
  if (!fichas) return <p>Cargando fichas…</p>;

  const guardar = async (s: Sabor) => {
    const { id, ...ficha } = s;
    // Firestore no admite «undefined»; con merge, mandar el valor vacío borra lo anterior.
    const limpia = { ...ficha, precio: ficha.precio || 0, video: ficha.video || '', alergeno: ficha.alergeno || '', foto: !!ficha.foto, oculto: !!ficha.oculto };
    await setDoc(doc(db, 'settings', 'fichas'), { sabores: { [id]: limpia }, updatedAt: serverTimestamp() }, { merge: true });
    setFichas({ ...fichas, [id]: limpia });
    setEdita(null);
  };

  const nuevo: Sabor = { id: '', label: '', corta: '', corto: '', nota: '', img: '' };

  return (
    <div className="space-y-3">
      <Precios />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="display text-2xl font-semibold">Fichas de sabores</h2>
        <button onClick={() => setEdita('')} className="btn btn-toast">+ Agregar sabor</button>
      </div>
      {edita === '' && <Editor inicial={nuevo} usados={Object.keys(fichas).concat(mezclar(fichas).map((s) => s.id))} guardar={guardar} cancelar={() => setEdita(null)} />}
      {mezclar(fichas).map((s) => edita === s.id ? (
        <Editor key={s.id} inicial={s} usados={[]} guardar={guardar} cancelar={() => setEdita(null)} />
      ) : (
        <article key={s.id} className={`flex items-center gap-3 rounded-2xl bg-white p-3 shadow-soft ${s.oculto ? 'opacity-60' : ''}`}>
          <img src={s.img} alt="" className="h-20 w-20 shrink-0 rounded-xl object-cover" />
          <div className="min-w-0 flex-1">
            <h3 className="font-bold leading-snug">{s.label}</h3>
            <p className="text-sm text-ink/70">{s.corto}{s.precio ? ` · $${s.precio}` : ''}{s.video ? ' · con video' : ''}{s.oculto ? ' · oculto' : ''}</p>
            <p className="line-clamp-2 text-sm">{s.nota}</p>
          </div>
          <button onClick={() => setEdita(s.id)} className="btn btn-ghost btn-sm shrink-0">Editar</button>
        </article>
      ))}
    </div>
  );
}

function Precios() {
  const [precios, setPrecios] = useState<{ single: string; six: string } | null>(null);
  const [estado, setEstado] = useState('');
  useEffect(() => {
    Promise.all(['single', 'six'].map((id) => getDoc(doc(db, 'products', id))))
      .then(([a, b]) => setPrecios({ single: String(a.data()?.price || 25), six: String(b.data()?.price || 150) }))
      .catch((e) => setEstado(mensajeError(e)));
  }, []);
  if (!precios) return <p>{estado || 'Cargando precios…'}</p>;

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    const single = Number(precios.single);
    const six = Number(precios.six);
    if (!(single > 0) || !(six > 0)) return setEstado('Los dos precios deben ser mayores que cero.');
    setEstado('Guardando…');
    try {
      await Promise.all([['single', single], ['six', six]].map(([id, price]) => setDoc(doc(db, 'products', String(id)), { price, updatedAt: serverTimestamp() }, { merge: true })));
      setEstado('Precios guardados.');
    } catch (err) {
      setEstado(mensajeError(err));
    }
  };

  return (
    <form onSubmit={guardar} className="rounded-2xl bg-white p-4 shadow-soft">
      <h2 className="display text-2xl font-semibold">Precios de panquecitos</h2>
      <div className="mt-2 grid grid-cols-2 gap-3">
        <Campo titulo="Individual"><input type="number" min="1" inputMode="decimal" value={precios.single} onChange={(e) => setPrecios({ ...precios, single: e.target.value })} className={CAJA} /></Campo>
        <Campo titulo="Six"><input type="number" min="1" inputMode="decimal" value={precios.six} onChange={(e) => setPrecios({ ...precios, six: e.target.value })} className={CAJA} /></Campo>
      </div>
      <button className="btn btn-toast mt-3 w-full">Guardar precios</button>
      <p role="status" className="mt-1 text-sm font-bold">{estado}</p>
    </form>
  );
}

function Editor({ inicial, usados, guardar, cancelar }: { inicial: Sabor; usados: string[]; guardar: (s: Sabor) => Promise<void>; cancelar: () => void }) {
  const [s, setS] = useState(inicial);
  const [precio, setPrecio] = useState(inicial.precio ? String(inicial.precio) : '');
  const [ocupado, setOcupado] = useState(0);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const sinSubir = useSinSubir();
  const set = (cambios: Partial<Sabor>) => setS((x) => ({ ...x, ...cambios }));
  const subiendo = (si: boolean) => setOcupado((n) => n + (si ? 1 : -1));

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    const label = s.label.trim();
    if (!label) return setError('Ponle nombre al sabor.');
    if (!s.img) return setError('Sube una foto del sabor.');
    if (sinSubir.detener()) return setError(AVISO_SIN_ARCHIVO);
    let id = s.id;
    if (!id) {
      const base = label.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '') || 'sabor';
      id = base;
      for (let n = 2; usados.includes(id); n++) id = `${base}${n}`;
    }
    setError('');
    setGuardando(true);
    try {
      await guardar({ ...s, id, label, corta: s.corta.trim() || label, precio: Number(precio) || 0 });
    } catch (err) {
      setError(mensajeError(err));
      setGuardando(false);
    }
  };

  return (
    <form onSubmit={enviar} className="space-y-3 rounded-2xl border-2 border-toast/30 bg-white p-4 shadow-soft">
      <h3 className="display text-xl font-semibold">{inicial.id ? `Editando: ${inicial.label}` : 'Sabor nuevo'}</h3>
      <Campo titulo="Nombre del sabor"><input value={s.label} onChange={(e) => set({ label: e.target.value })} className={CAJA} /></Campo>
      <Campo titulo="Nombre corto" ayuda="Va debajo del círculo al armar el six."><input value={s.corta} maxLength={14} onChange={(e) => set({ corta: e.target.value })} className={CAJA} /></Campo>
      <Campo titulo="Frase del frente de la ficha"><input value={s.corto} maxLength={40} onChange={(e) => set({ corto: e.target.value })} className={CAJA} /></Campo>
      <Campo titulo="Descripción (atrás de la ficha)"><textarea rows={3} maxLength={160} value={s.nota} onChange={(e) => set({ nota: e.target.value })} className={CAJA} /></Campo>
      <Campo titulo="Aviso de alergia (opcional)" ayuda="Ejemplo: Contiene nuez."><input value={s.alergeno || ''} onChange={(e) => set({ alergeno: e.target.value })} className={CAJA} /></Campo>
      <Campo titulo="Precio individual de este sabor (opcional)" ayuda="Vacío = el precio individual general. El six cuesta lo mismo con cualquier sabor."><input type="number" min="0" inputMode="decimal" value={precio} onChange={(e) => setPrecio(e.target.value)} className={CAJA} /></Campo>
      <div className="grid gap-3 sm:grid-cols-2">
        <Archivo tipo="foto" url={s.img} onCambio={(img) => set({ img, foto: true })} onOcupado={subiendo} onFallo={sinSubir.marcar} />
        <Archivo tipo="video" url={s.video || ''} onCambio={(video) => set({ video })} onOcupado={subiendo} onFallo={sinSubir.marcar} />
      </div>
      <label className="flex min-h-11 items-center gap-3 font-bold"><input type="checkbox" checked={!s.oculto} onChange={(e) => set({ oculto: !e.target.checked })} className="h-5 w-5" /> Mostrar en el menú</label>
      {error && <p role="alert" className="font-bold text-toast">{error}</p>}
      <div className="flex gap-2">
        <button disabled={guardando || ocupado > 0} className="btn btn-toast flex-1">{guardando ? 'Guardando…' : ocupado > 0 ? 'Subiendo archivo…' : 'Guardar'}</button>
        <button type="button" onClick={cancelar} className="btn btn-ghost">Cancelar</button>
      </div>
    </form>
  );
}
