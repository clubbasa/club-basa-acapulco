'use client';
import { useEffect, useRef, useState } from 'react';
import { Check, Play, Plus, RotateCw, X } from 'lucide-react';
import { useCart } from '@/components/cart-provider';
import type { Sabor } from './data';

/** Ficha individual: al tocarla gira y cuenta más; atrás se agrega al pedido. */
export function Ficha({ s, price }: { s: Sabor; price: number }) {
  const { add } = useCart();
  const [girada, setGirada] = useState(false);
  const [listo, setListo] = useState(false);
  const video = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (!listo) return;
    const t = setTimeout(() => setListo(false), 1400);
    return () => clearTimeout(t);
  }, [listo]);

  const agregar = () => {
    add({ id: `single:${s.id}`, name: `Panquecito individual (${s.label})`, price, qty: 1, image: s.img });
    setListo(true);
  };

  // Un toque en cualquier parte de la ficha la gira y otro la regresa; los botones de precio solo agregan.
  const girar = (e: React.MouseEvent) => {
    if (!(e.target as Element).closest('.pq-mas, .pq-oro, .pq-video')) setGirada((g) => !g);
  };

  return (
    <>
    <article onClick={girar} className={`pq-ficha cursor-pointer ${girada ? 'girada' : ''}`}>
      <div className="pq-giro">
        <div className="pq-cara pq-frente">
          <button aria-label={`Conocer ${s.label}`} className="relative block aspect-square w-full overflow-hidden">
            <img src={s.img} alt={s.foto ? `Panquecito ${s.label}` : ''} loading="lazy" className="h-full w-full object-cover" />
            <span className="pq-pista"><RotateCw size={13} aria-hidden /> Girar</span>
          </button>
          <div className="flex flex-1 flex-col p-3">
            <h3 className="display text-base font-semibold leading-tight sm:text-lg">{s.label}</h3>
            <p className="mt-0.5 text-sm text-ink/80">{s.corto}</p>
            <div className="mt-auto flex items-center justify-between pt-2">
              <strong className="text-lg">${price}</strong>
              <button onClick={agregar} aria-label={`Agregar ${s.label}`} className="pq-mas">{listo ? <Check size={18} aria-hidden /> : <Plus size={18} aria-hidden />}</button>
            </div>
          </div>
        </div>
        <div className="pq-cara pq-reverso">
          <button aria-label="Regresar la ficha" className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center"><X size={18} aria-hidden /></button>
          <h3 className="display pr-8 text-base font-semibold leading-tight text-[#F6D58F] sm:text-lg">{s.label}</h3>
          <p className="mt-2 text-sm leading-5 sm:leading-6">{s.nota}</p>
          <p className="mt-2 text-[13px] leading-[1.15rem] text-[#F3E3C8]/90">Base de avena y proteína. Sin harinas, aceite ni azúcar refinada. {s.alergeno}</p>
          {s.video && <button onClick={() => video.current?.showModal()} className="pq-video mb-2 mt-2 flex min-h-11 items-center gap-2 text-sm font-bold text-[#F9DF9E] underline"><Play size={16} aria-hidden /> Ver video</button>}
          <button onClick={agregar} className="pq-oro mt-auto w-full !min-h-11 !px-2 text-sm">{listo ? 'Agregado ✓' : `Agregar · $${price}`}</button>
        </div>
      </div>
    </article>
    {s.video && (
      <dialog ref={video} onClose={(e) => e.currentTarget.querySelector('video')?.pause()} onClick={(e) => e.target === video.current && video.current?.close()} aria-label={`Video de ${s.label}`} className="sheet">
        <div className="grid gap-3 p-4">
          <video src={s.video} controls playsInline preload="none" className="max-h-[70dvh] w-full rounded-2xl" />
          <button onClick={() => video.current?.close()} className="btn btn-ghost w-full">Cerrar</button>
        </div>
      </dialog>
    )}
    </>
  );
}
