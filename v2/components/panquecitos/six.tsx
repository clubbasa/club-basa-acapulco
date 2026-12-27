'use client';
import { useEffect, useRef, useState } from 'react';
import { Check, Minus, Shuffle } from 'lucide-react';
import { useCart } from '@/components/cart-provider';
import { efectoAgregar } from '@/lib/efecto-agregar';
import { SABORES } from './data';

const PIEZAS = 6;
const MAX = 3;
const ORDINAL = ['Primer', 'Segundo', 'Tercer'];
type Pieza = string | null;
const vacio = (): Pieza[] => Array(PIEZAS * MAX).fill(null);
const de = (id: string) => SABORES.find((s) => s.id === id)!;

/**
 * Primero cuántos six; todos quedan a la vista. Tocar un sabor llena el primer hueco libre
 * y tocar una pieza de la caja la quita.
 */
export function SixBuilder({ price }: { price: number }) {
  const { add } = useCart();
  const [n, setN] = useState(1);
  // Siempre 18 lugares: bajar de cantidad y volver a subir no borra lo ya elegido.
  const [todas, setTodas] = useState<Pieza[]>(vacio);
  const [preguntando, setPreguntando] = useState(false);
  const [aviso, setAviso] = useState('');
  const seccion = useRef<HTMLDivElement>(null);
  const cajas = useRef<HTMLDivElement>(null);
  const huecos = useRef<(HTMLButtonElement | null)[]>([]);

  const piezas = todas.slice(0, n * PIEZAS);
  const faltan = piezas.filter((v) => !v).length;
  const libre = piezas.indexOf(null);
  const activa = libre < 0 ? -1 : Math.floor(libre / PIEZAS);
  const porCaja = Array.from({ length: n }, (_, k) => piezas.slice(k * PIEZAS, (k + 1) * PIEZAS));
  const incompletas = porCaja.filter((c) => c.includes(null)).length;
  const nombre = (k: number) => (n === 1 ? 'Tu six' : `${ORDINAL[k]} six`);

  // Mientras se arma la caja, la barra «Ver mi pedido» se quita para no tapar los sabores.
  useEffect(() => {
    const o = new IntersectionObserver(([e]) => document.body.toggleAttribute('data-armando', e.isIntersecting), { rootMargin: '-140px 0px -140px 0px' });
    o.observe(seccion.current!);
    return () => { o.disconnect(); document.body.removeAttribute('data-armando'); };
  }, []);

  const cuantosSix = (nuevo: number) => {
    setN(nuevo);
    setPreguntando(false);
    setAviso('');
    // Sube las cajas para que se vean junto con los sabores.
    requestAnimationFrame(() => cajas.current?.scrollIntoView({ block: 'start' }));
  };

  const meter = (id: string) => {
    if (libre < 0) return;
    efectoAgregar(de(id).img, huecos.current[libre]);
    setTodas(todas.map((v, i) => (i === libre ? id : v)));
    setAviso('');
  };
  const sacar = (i: number) => { setTodas(todas.map((v, x) => (x === i ? null : v))); setAviso(''); };

  /** Llena los huecos libres hasta `tope` con sabores variados. */
  const surtir = (tope: number) => {
    let t = 0;
    efectoAgregar(SABORES[0].img, huecos.current[libre]);
    setTodas(todas.map((v, i) => (i < tope && !v ? SABORES[t++ % SABORES.length].id : v)));
    setPreguntando(false);
  };
  const pedirSurtido = () => (incompletas > 1 ? setPreguntando(true) : surtir(n * PIEZAS));

  const pedir = () => {
    // Las cajas iguales se suman en una sola línea del pedido.
    const lineas = new Map<string, { name: string; qty: number; image: string }>();
    for (const c of porCaja) {
      const usados = SABORES.map((s) => ({ s, veces: c.filter((v) => v === s.id).length })).filter((u) => u.veces);
      const id = `six:${usados.map((u) => u.s.id + u.veces).join('-')}`;
      const linea = lineas.get(id);
      if (linea) linea.qty += 1;
      else lineas.set(id, { name: `Six de panquecitos (${usados.map((u) => `${u.veces} ${u.s.label}`).join(', ')})`, qty: 1, image: de(c[0]!).img });
    }
    // Un solo vuelo y un solo sonido aunque sean varias cajas.
    Array.from(lineas).forEach(([id, l], i) => add({ id, price, ...l }, i > 0));
    setAviso(n > 1 ? `Tus ${n} six ya están en tu pedido.` : 'Tu six ya está en tu pedido.');
    setTodas(vacio());
    setN(1);
  };

  return (
    <div ref={seccion} className="pq-six">
      <p className="mb-2 text-base font-bold">¿Cuántos quieres?</p>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="¿Cuántos six quieres?">
        {[1, 2, 3].map((k) => (
          <button key={k} onClick={() => cuantosSix(k)} aria-pressed={n === k} className="pq-cuantos">
            <b>{k} six</b><span>${price * k}</span>
          </button>
        ))}
      </div>

      <div ref={cajas} className="pq-cajas">
        {porCaja.map((c, k) => {
          const pend = c.filter((v) => !v).length;
          return (
            <div key={k} className={`pq-caja ${k === activa ? 'activa' : ''}`}>
              <div className="mb-1 flex items-center justify-between gap-2 leading-tight">
                <b className="text-[15px]">{nombre(k)}</b>
                <span className="text-sm font-bold">
                  {!pend ? <span className="inline-flex items-center gap-1 text-[#8BE0A4]"><Check size={16} aria-hidden /> Completo</span> : pend === PIEZAS ? 'Vacío' : `Faltan ${pend}`}
                </span>
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {c.map((id, j) => {
                  const i = k * PIEZAS + j;
                  return (
                    <button key={j} ref={(el) => { huecos.current[i] = el; }} onClick={() => id && sacar(i)} className={`pq-hueco ${id ? 'lleno' : ''} ${i === libre ? 'sigue' : ''}`} aria-label={id ? `Quitar ${de(id).label} del ${nombre(k)}` : `Hueco vacío del ${nombre(k)}`}>
                      {id ? <><img key={id} src={de(id).img} alt="" /><i className="pq-menos" aria-hidden><Minus size={11} strokeWidth={4} /></i></> : <span aria-hidden>{j + 1}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <div className="my-1.5" aria-live="polite">
        {faltan ? (
          <p className="text-center leading-tight">
            <b className="block text-lg text-toast">{aviso || `Te ${faltan === 1 ? 'falta 1 panquecito' : `faltan ${faltan} panquecitos`}`}</b>
            <span className="text-[13px] text-ink/70">Toca un sabor. Para quitar o cambiar, toca el «−».</span>
          </p>
        ) : (
          <button onClick={pedir} className="pq-oro w-full !min-h-14 text-lg">Agregar {n} six · ${price * n}</button>
        )}
      </div>

      {preguntando ? (
        <div className="pq-pregunta">
          <p className="display text-xl font-semibold">¿Qué surtimos?</p>
          <button onClick={() => surtir((activa + 1) * PIEZAS)} className="btn btn-toast w-full">Solo el {nombre(activa).toLowerCase()}</button>
          <button onClick={() => surtir(n * PIEZAS)} className="btn btn-toast w-full">Todos los que faltan ({faltan})</button>
          <button onClick={() => setPreguntando(false)} className="btn btn-ghost w-full">Cancelar</button>
        </div>
      ) : (
        <div className="grid grid-cols-4 gap-x-2 gap-y-1.5">
          {SABORES.map((s) => {
            const veces = piezas.filter((v) => v === s.id).length;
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
          <button onClick={pedirSurtido} disabled={!faltan} className="pq-sabor">
            <span className="foto surtido"><Shuffle size={24} aria-hidden /></span>
            <span>Surtido</span>
          </button>
        </div>
      )}
      {todas.some(Boolean) && <button onClick={() => { setTodas(vacio()); setPreguntando(false); }} className="ml-auto mt-1 block min-h-11 font-bold text-toast underline">Vaciar todo</button>}
    </div>
  );
}
