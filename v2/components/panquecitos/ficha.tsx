'use client';
import { useEffect, useState } from 'react';
import { Check, Plus, RotateCw, X } from 'lucide-react';
import { useCart } from '@/components/cart-provider';
import type { Sabor } from './data';

/** Ficha individual: al tocarla gira y cuenta más; atrás se agrega al pedido. */
export function Ficha({ s, price }: { s: Sabor; price: number }) {
  const { add } = useCart();
  const [girada, setGirada] = useState(false);
  const [listo, setListo] = useState(false);

  useEffect(() => {
    if (!listo) return;
    const t = setTimeout(() => setListo(false), 1400);
    return () => clearTimeout(t);
  }, [listo]);

  const agregar = () => {
    add({ id: `single:${s.id}`, name: `Panquecito individual (${s.label})`, price, qty: 1, image: s.img });
    setListo(true);
  };

  return (
    <article className={`pq-ficha ${girada ? 'girada' : ''}`}>
      <div className="pq-giro">
        <div className="pq-cara pq-frente">
          <button onClick={() => setGirada(true)} aria-label={`Conocer ${s.label}`} className="relative block aspect-square w-full overflow-hidden">
            <img src={s.img} alt={s.foto ? `Panquecito ${s.label}` : ''} loading="lazy" className="h-full w-full object-cover" />
            <span className="pq-pista"><RotateCw size={13} aria-hidden /> Girar</span>
          </button>
          <div className="flex flex-1 flex-col p-3">
            <h3 className="display text-base font-semibold leading-tight sm:text-lg">{s.label}</h3>
            <p className="mt-0.5 text-xs text-ink/60 sm:text-sm">{s.corto}</p>
            <div className="mt-auto flex items-center justify-between pt-2">
              <strong className="text-lg">${price}</strong>
              <button onClick={agregar} aria-label={`Agregar ${s.label}`} className="pq-mas">{listo ? <Check size={18} aria-hidden /> : <Plus size={18} aria-hidden />}</button>
            </div>
          </div>
        </div>
        <div className="pq-cara pq-reverso">
          <button onClick={() => setGirada(false)} aria-label="Regresar la ficha" className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center"><X size={18} aria-hidden /></button>
          <h3 className="display pr-8 text-base font-semibold leading-tight text-[#F6D58F] sm:text-lg">{s.label}</h3>
          <p className="mt-2 text-[13px] leading-5 sm:text-sm sm:leading-6">{s.nota}</p>
          <p className="mt-2 text-[11px] leading-4 text-[#F3E3C8]/70 sm:text-xs">Base de avena y proteína. Sin harinas, aceite ni azúcar refinada. {s.alergeno}</p>
          <button onClick={agregar} className="pq-oro mt-auto w-full !min-h-11 !px-2 text-sm">{listo ? 'Agregado ✓' : `Agregar · $${price}`}</button>
        </div>
      </div>
    </article>
  );
}
