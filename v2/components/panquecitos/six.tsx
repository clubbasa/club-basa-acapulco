'use client';
import { useEffect, useRef, useState } from 'react';
import { Check, Shuffle } from 'lucide-react';
import { useCart } from '@/components/cart-provider';
import { efectoAgregar } from '@/lib/efecto-agregar';
import { SABORES } from './data';

const PIEZAS = 6;
type Caja = (string | null)[];
const vacia = (): Caja => Array(PIEZAS).fill(null);
const de = (id: string) => SABORES.find((s) => s.id === id)!;
const llevas = (c: Caja) => c.filter(Boolean).length;

/** Primero cuántos six; luego puro tap: tocar un sabor lo agrega y tocar la pieza de arriba la quita. */
export function SixBuilder({ price }: { price: number }) {
  const { add } = useCart();
  const [cajas, setCajas] = useState<Caja[]>([vacia()]);
  const [ver, setVer] = useState(0);
  const [aviso, setAviso] = useState('');
  const seccion = useRef<HTMLDivElement>(null);
  const huecos = useRef<(HTMLButtonElement | null)[]>([]);
  const n = cajas.length;
  const caja = cajas[ver] ?? cajas[0];
  const total = cajas.reduce((s, c) => s + llevas(c), 0);
  const faltan = n * PIEZAS - total;

  // Mientras se arma la caja, la barra «Ver mi pedido» se quita para no tapar los sabores.
  useEffect(() => {
    const o = new IntersectionObserver(([e]) => document.body.toggleAttribute('data-armando', e.isIntersecting), { rootMargin: '-140px 0px -140px 0px' });
    o.observe(seccion.current!);
    return () => { o.disconnect(); document.body.removeAttribute('data-armando'); };
  }, []);

  const cuantosSix = (nuevo: number) => {
    setCajas(Array.from({ length: nuevo }, (_, i) => cajas[i] ?? vacia()));
    setVer(Math.min(ver, nuevo - 1));
    setAviso('');
  };

  // La pieza cae en la caja que se ve; si ya está llena, en la siguiente con lugar.
  const meter = (id: string) => {
    const k = caja.includes(null) ? ver : cajas.findIndex((c) => c.includes(null));
    if (k < 0) return;
    const i = cajas[k].indexOf(null);
    efectoAgregar(de(id).img, huecos.current[i]);
    setCajas(cajas.map((c, x) => (x === k ? c.map((v, y) => (y === i ? id : v)) : c)));
    setVer(k);
    setAviso('');
  };
  const sacar = (i: number) => setCajas(cajas.map((c, x) => (x === ver ? c.map((v, y) => (y === i ? null : v)) : c)));
  const surtir = () => {
    let t = 0;
    const llenas = cajas.map((c) => c.map((v) => v ?? SABORES[t++ % SABORES.length].id));
    efectoAgregar(SABORES[0].img, huecos.current[Math.max(0, caja.indexOf(null))]);
    setCajas(llenas);
  };

  const pedir = () => {
    // Las cajas iguales se suman en una sola línea del pedido.
    const lineas = new Map<string, { name: string; qty: number; image: string }>();
    for (const c of cajas) {
      const usados = SABORES.map((s) => ({ s, veces: c.filter((v) => v === s.id).length })).filter((u) => u.veces);
      const id = `six:${usados.map((u) => u.s.id + u.veces).join('-')}`;
      const linea = lineas.get(id);
      if (linea) linea.qty += 1;
      else lineas.set(id, { name: `Six de panquecitos (${usados.map((u) => `${u.veces} ${u.s.label}`).join(', ')})`, qty: 1, image: de(c[0]!).img });
    }
    // Un solo vuelo y un solo sonido aunque sean varias cajas.
    Array.from(lineas).forEach(([id, l], i) => add({ id, price, ...l }, i > 0));
    setAviso(n > 1 ? `Tus ${n} six ya están en el pedido.` : 'Tu six ya está en el pedido.');
    setCajas([vacia()]);
    setVer(0);
  };

  return (
    <div ref={seccion} className="pq-six">
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="¿Cuántos six quieres?">
        {[1, 2, 3].map((k) => (
          <button key={k} onClick={() => cuantosSix(k)} aria-pressed={n === k} className="pq-cuantos">
            <b>{k} six</b><span>${price * k}</span>
          </button>
        ))}
      </div>

      <div className="pq-caja">
        <div className="flex min-h-7 items-center justify-between gap-2 text-xs text-[#F3E3C8]">
          <div className="flex gap-1.5">
            {n > 1 && cajas.map((c, k) => (
              <button key={k} onClick={() => setVer(k)} aria-pressed={ver === k} className="pq-pestana">
                Six {k + 1} {llevas(c) === PIEZAS ? <Check size={12} aria-label="completo" /> : <small>{llevas(c)}/6</small>}
              </button>
            ))}
            {n === 1 && <span>Toca una pieza para quitarla</span>}
          </div>
          <b className="text-sm text-[#F6D58F]" aria-live="polite">{total}/{n * PIEZAS}</b>
        </div>
        <div className="mt-2 grid grid-cols-6 gap-1.5">
          {caja.map((id, i) => (
            <button key={i} ref={(el) => { huecos.current[i] = el; }} onClick={() => id && sacar(i)} className={`pq-hueco ${id ? 'lleno' : ''}`} aria-label={id ? `Quitar ${de(id).label}` : `Hueco ${i + 1} vacío`}>
              {id ? <img key={`${ver}-${id}`} src={de(id).img} alt="" /> : <span aria-hidden>{i + 1}</span>}
            </button>
          ))}
        </div>
        {!faltan && <button onClick={pedir} className="pq-oro mt-3 w-full">Agregar {n} six · ${price * n}</button>}
      </div>

      <div className="mt-3 grid grid-cols-4 gap-x-2 gap-y-3">
        {SABORES.map((s) => {
          const veces = caja.filter((v) => v === s.id).length;
          return (
            <button key={s.id} onClick={() => meter(s.id)} disabled={!faltan} className="pq-sabor" aria-label={`Agregar ${s.label}`}>
              <span className="foto">
                <img src={s.img} alt="" />
                {veces > 0 && <i key={veces}>{veces}</i>}
              </span>
              <span>{s.corta}</span>
            </button>
          );
        })}
        <button onClick={surtir} disabled={!faltan} className="pq-sabor">
          <span className="foto surtido"><Shuffle size={24} aria-hidden /></span>
          <span>Surtido</span>
        </button>
      </div>
      <div className="mt-2 flex min-h-9 items-center justify-between text-sm text-ink/60">
        <span aria-live="polite">{aviso || (faltan ? 'Toca un sabor para agregarlo' : '¡Listo!')}</span>
        {total > 0 && <button onClick={() => { setCajas(cajas.map(vacia)); setVer(0); }} className="min-h-9 font-bold text-toast underline">Vaciar</button>}
      </div>
    </div>
  );
}
