'use client';
import { useEffect, useRef, useState } from 'react';
import { Check, Gift, MessageCircle, Minus, Plus, X } from 'lucide-react';
import { useCart } from './cart-provider';
import type { LiveProduct } from '@/lib/use-products';
import { getFlavors } from '@/lib/flavors';
import { waLink } from '@/lib/club';
import { FlavorPicker } from './flavor-picker';

export function ProductCard({ p }: { p: LiveProduct }) {
  const { add } = useCart();
  const dialog = useRef<HTMLDialogElement>(null);
  const [qty, setQty] = useState(1);
  const [flavorId, setFlavorId] = useState('');
  const [added, setAdded] = useState(false);
  const flavors = getFlavors(p.id);
  const flavor = flavors.find((f) => f.id === flavorId);
  const needsFlavor = flavors.length > 0;
  const ask = !(p.price > 0);

  useEffect(() => {
    if (!added) return;
    const t = setTimeout(() => setAdded(false), 1400);
    return () => clearTimeout(t);
  }, [added]);

  const open = () => dialog.current?.showModal();
  const close = () => { dialog.current?.close(); setFlavorId(''); setQty(1); };
  // Cada sabor es una línea distinta del carrito; el nombre lleva el sabor hasta el mensaje de WhatsApp.
  const addToCart = (n: number) => {
    if (needsFlavor && !flavor) return;
    add({ id: flavor ? `${p.id}:${flavor.id}` : p.id, name: flavor ? `${p.name} (${flavor.label})` : p.name, price: p.price, qty: n, sku: p.sku || p.skuInternal, image: p.image });
    setAdded(true);
    close();
  };

  return (
    <>
      <article className="group flex overflow-hidden rounded-3xl border border-toast/10 bg-white transition duration-300 hover:-translate-y-1 hover:shadow-soft sm:flex-col">
        <button onClick={open} aria-label={`Ver ${p.name}`} className="relative w-32 shrink-0 overflow-hidden bg-oat sm:aspect-[4/3] sm:w-full">
          {p.image ? <img src={p.image} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" /> : <span className="display flex h-full w-full items-center justify-center text-3xl text-toast/25">BASA</span>}
          {p.id === 'six' && <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-xs font-bold text-toast"><Gift size={13} aria-hidden /> <span className="sm:hidden">+ Café</span><span className="hidden sm:inline">Café de regalo la 1ª vez</span></span>}
        </button>
        <div className="flex min-w-0 flex-1 flex-col p-4 sm:p-5">
          <h3 className="display text-lg font-semibold leading-snug sm:text-xl">{p.name}</h3>
          <p className="mt-1 line-clamp-2 text-sm leading-6 text-ink/70">{p.description}</p>
          <div className="mt-auto flex items-center justify-between gap-2 pt-3">
            <strong className="text-lg">{ask ? <span className="text-sm text-ink/60">Precio al preguntar</span> : `$${p.price}`}</strong>
            {ask ? (
              <a href={waLink(`Hola Club BASA, quiero saber precio y disponibilidad de: ${p.name}`)} className="btn btn-ghost btn-sm"><MessageCircle size={16} aria-hidden /> Preguntar</a>
            ) : (
              <button onClick={() => (needsFlavor ? open() : addToCart(1))} className={`btn btn-sm ${added ? 'btn-mint' : 'btn-toast'}`}>
                {added ? <><Check size={16} aria-hidden /> Listo</> : <><Plus size={16} aria-hidden /> {needsFlavor ? 'Sabor' : 'Agregar'}</>}
              </button>
            )}
          </div>
        </div>
      </article>

      <dialog ref={dialog} onClose={close} onClick={(e) => e.target === dialog.current && close()} aria-label={p.name} className="sheet">
        <div className="relative max-h-[88dvh] overflow-y-auto">
          <button onClick={close} aria-label="Cerrar" className="absolute right-3 top-3 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/95 shadow"><X size={20} aria-hidden /></button>
          {p.image && <img src={p.image} alt={p.name} className="h-56 w-full object-cover sm:h-72" />}
          <div className="p-5 sm:p-7">
            <h2 className="display pr-12 text-2xl font-semibold">{p.name}</h2>
            <p className="mt-2 leading-7 text-ink/70">{p.description}</p>
            {p.videoUrl && <video controls className="mt-4 w-full rounded-2xl"><source src={p.videoUrl} /></video>}
            {needsFlavor && <FlavorPicker flavors={flavors} name={`sabor-${p.id}`} value={flavorId} onChange={setFlavorId} />}
            {!ask && (
              <div className="mt-6 flex items-center gap-3">
                <div className="stepper">
                  <button onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Quitar uno"><Minus size={16} aria-hidden /></button>
                  <span aria-live="polite">{qty}</span>
                  <button onClick={() => setQty((q) => Math.min(99, q + 1))} aria-label="Agregar uno"><Plus size={16} aria-hidden /></button>
                </div>
                <button onClick={() => addToCart(qty)} disabled={needsFlavor && !flavor} className="btn btn-toast flex-1">
                  {needsFlavor && !flavor ? 'Elige un sabor' : `Agregar · $${p.price * qty}`}
                </button>
              </div>
            )}
          </div>
        </div>
      </dialog>
    </>
  );
}
