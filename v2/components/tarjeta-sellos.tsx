import type { ReactNode } from 'react';
import { META_SELLOS } from '@/lib/sellos-config';

const FOTOS = ['/sellos/natural.webp', '/sellos/girasol.webp', '/sellos/arandano.webp'];

/** Tarjeta de sellos con un panquecito real en cada sello ganado. */
export function TarjetaSellos({ sellos, titulo, portada, children }: { sellos: number; titulo: ReactNode; portada?: boolean; children?: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-[26px] bg-gradient-to-br from-[#3A251A] to-[#241610] text-cream shadow-soft">
      {portada && <img src="/sellos/caja.webp" alt="Caja de seis panquecitos de Club BASA" className="aspect-[2/1] w-full object-cover" />}
      <div className="space-y-[18px] px-[18px] py-5">
        <div className="flex items-baseline justify-between gap-3">
          {titulo}
          <strong className="display shrink-0 text-[22px] text-[#F7C24A]">{sellos} de {META_SELLOS}</strong>
        </div>
        <div role="img" aria-label={`${sellos} de ${META_SELLOS} sellos`} className="grid grid-cols-5 gap-3">
          {Array.from({ length: META_SELLOS }, (_, i) => {
            const ganado = i < sellos;
            return (
              <div key={i} className={`relative flex aspect-square items-center justify-center rounded-full ${ganado ? 'bg-[radial-gradient(circle_at_50%_35%,#FFF6E3,#F3D7A4)] shadow-[0_0_0_2px_#F2A900,0_6px_14px_rgba(0,0,0,.35)]' : `bg-[#3D2A20] ${i === META_SELLOS - 1 ? 'shadow-[inset_0_3px_8px_rgba(0,0,0,.45),0_0_0_2px_#F2A900]' : 'shadow-[inset_0_3px_8px_rgba(0,0,0,.45),0_0_0_1px_#6B5240]'}`}`}>
                <img src={FOTOS[i % FOTOS.length]} alt="" className={`h-[94%] w-[94%] object-contain ${ganado ? 'drop-shadow-[0_4px_4px_rgba(0,0,0,.45)]' : 'opacity-20 grayscale'}`} />
                {!ganado && <span className="absolute text-[15px] font-bold text-oat">{i + 1}</span>}
              </div>
            );
          })}
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-[#4A3427]"><div className="h-full bg-gradient-to-r from-[#C9781F] to-[#F7C24A]" style={{ width: `${Math.min(sellos / META_SELLOS, 1) * 100}%` }} /></div>
        {children}
      </div>
    </section>
  );
}
