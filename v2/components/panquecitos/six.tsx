'use client';
import { useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { useCart } from '@/components/cart-provider';
import { efectoAgregar } from '@/lib/efecto-agregar';
import { SABORES } from './data';

const PIEZAS = 6;

/** Caja de seis: cada toque manda un panquecito a su hueco. */
export function SixBuilder({ price }: { price: number }) {
  const { add } = useCart();
  const [caja, setCaja] = useState<string[]>([]);
  const [aviso, setAviso] = useState('');
  const huecos = useRef<(HTMLButtonElement | null)[]>([]);
  const lleno = caja.length === PIEZAS;
  const de = (id: string) => SABORES.find((s) => s.id === id)!;
  const cuantos = (id: string) => caja.filter((x) => x === id).length;

  const meter = (id: string) => {
    if (lleno) return;
    efectoAgregar(de(id).img, huecos.current[caja.length]);
    setCaja([...caja, id]);
    setAviso('');
  };
  const sacar = (i: number) => setCaja(caja.filter((_, n) => n !== i));
  const quitar = (id: string) => sacar(caja.lastIndexOf(id));
  const surtir = () => {
    const resto = Array.from({ length: PIEZAS - caja.length }, (_, i) => SABORES[(caja.length + i) % SABORES.length].id);
    efectoAgregar(de(resto[0]).img, huecos.current[caja.length]);
    setCaja([...caja, ...resto]);
  };
  const pedir = () => {
    // Mismo orden siempre, para que dos cajas iguales se sumen en una sola línea del pedido.
    const usados = SABORES.filter((s) => cuantos(s.id));
    add({
      id: `six:${usados.map((s) => s.id + cuantos(s.id)).join('-')}`,
      name: `Six de panquecitos (${usados.map((s) => `${cuantos(s.id)} ${s.label}`).join(', ')})`,
      price,
      qty: 1,
      image: de(caja[0]).img,
    });
    setCaja([]);
    setAviso('Tu six ya está en el pedido.');
  };

  return (
    <div className="pq-six">
      <div className="pq-caja">
        <div className="grid grid-cols-6 gap-1.5 min-[900px]:grid-cols-3 min-[900px]:gap-3">
          {Array.from({ length: PIEZAS }, (_, i) => {
            const s = caja[i] ? de(caja[i]) : null;
            return (
              <button key={i} ref={(el) => { huecos.current[i] = el; }} onClick={() => s && sacar(i)} className={`pq-hueco ${s ? 'lleno' : ''}`} aria-label={s ? `Quitar ${s.label} del hueco ${i + 1}` : `Hueco ${i + 1} vacío`}>
                {s ? <img key={s.id} src={s.img} alt="" /> : <span aria-hidden>{i + 1}</span>}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-center text-xs min-[900px]:mt-4 min-[900px]:text-sm text-[#F3E3C8]/80" aria-live="polite">{lleno ? '¡Caja completa!' : aviso || `Llevas ${caja.length} de ${PIEZAS}. Toca una pieza para sacarla.`}</p>
        <button onClick={pedir} disabled={!lleno} className="pq-oro mt-2 w-full min-[900px]:mt-3">{lleno ? `Agregar six · $${price}` : `Faltan ${PIEZAS - caja.length} para tu six`}</button>
      </div>

      <div>
        <ul className="divide-y divide-toast/10">
          {SABORES.map((s) => (
            <li key={s.id} className="flex items-center gap-3 py-3">
              <img src={s.img} alt="" className="h-14 w-14 shrink-0 rounded-full object-cover shadow-md" />
              <div className="min-w-0 flex-1"><b className="block leading-tight">{s.label}</b><span className="text-sm text-ink/60">{s.corto}</span></div>
              <div className="stepper">
                <button onClick={() => quitar(s.id)} disabled={!cuantos(s.id)} className="disabled:opacity-30" aria-label={`Quitar ${s.label}`}><Minus size={16} aria-hidden /></button>
                <span aria-live="polite">{cuantos(s.id)}</span>
                <button onClick={() => meter(s.id)} disabled={lleno} className="disabled:opacity-30" aria-label={`Agregar ${s.label} a la caja`}><Plus size={16} aria-hidden /></button>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex gap-3">
          <button onClick={surtir} disabled={lleno} className="btn btn-ghost btn-sm flex-1">{caja.length ? 'Completar surtido' : 'Six surtido'}</button>
          <button onClick={() => setCaja([])} disabled={!caja.length} className="btn btn-ghost btn-sm">Vaciar</button>
        </div>
      </div>
    </div>
  );
}
