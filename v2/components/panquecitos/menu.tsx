'use client';
import Link from 'next/link';
import { Bike } from 'lucide-react';
import { OpenBadge } from '@/components/open-badge';
import { useProducts } from '@/lib/use-products';
import { categories } from '@/lib/demo-data';
import { ProductCard } from '@/components/product-card';
import { Skeletons } from '@/components/catalog-grid';
import { SixBuilder } from '@/components/panquecitos/six';
import { Ficha } from '@/components/panquecitos/ficha';
import { SaboresSueno } from '@/components/panquecitos/sabores-sueno';
import { useSabores } from '@/lib/use-sabores';

const slug = (c: string) => c.toLowerCase();

/** El menú completo. En la entrada (`inicio`) lleva además el horario del club, el envío y lo de abajo. */
export function Menu({ inicio, children }: { inicio?: boolean; children?: React.ReactNode }) {
  const data = useProducts();
  const sabores = useSabores();
  const otras = categories.filter((c) => c !== 'Gancho');
  const groups = otras.map((c) => ({ c, items: (data ?? []).filter((p) => p.category === c) })).filter((g) => !data || g.items.length);
  const poster = data?.find((p) => p.id === 'menu')?.image;
  const single = data?.find((p) => p.id === 'single')?.price || 25;
  const six = data?.find((p) => p.id === 'six')?.price || 150;
  return (
    <main className="pb-10">
      <section className="pq-hero">
        <div className="container grid items-center gap-6 md:grid-cols-[1fr_1.15fr] md:py-14">
          <div className="pq-hero-foto md:order-2"><img src="/panquecitos/hero.jpg" alt="Six de panquecitos Club BASA con girasol, arándano y natural" width={1620} height={911} /></div>
          <div className="pb-8 md:pb-0">
            {inicio && <div className="mb-4 text-ink"><OpenBadge /></div>}
            <h1 aria-label="Panquecitos con proteína." className="display split-title text-[2.5rem] font-semibold leading-[1.04] sm:text-6xl"><span aria-hidden><span className="split-word" style={{animationDelay:'0ms'}}>Panquecitos</span>{' '}<em><span className="split-word" style={{animationDelay:'120ms'}}>con</span>{' '}<span className="split-word" style={{animationDelay:'240ms'}}>proteína.</span></em></span></h1>
            <p className="mt-4 max-w-md leading-7 text-[#F3E3C8]/85">Con avena, sin harinas, aceite ni azúcar refinada. Recién hechos en La Garita: agenda con 1 hora de anticipación.</p>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:flex">
              <a href="#six" className="pq-oro">Armar six · ${six}</a>
              <a href="#individuales" className="pq-linea">Individual · ${single}</a>
            </div>
            {inicio && <Link href="/envio" className="mt-3 flex min-h-11 items-center gap-2 font-bold text-[#F9DF9E] underline"><Bike size={18} aria-hidden /> ¿Cuánto cuesta mi envío?</Link>}
          </div>
        </div>
      </section>

      <div className="marquee" aria-label="Panquecitos, previo pedido, recién hechos en La Garita, Acapulco">
        <div className="marquee-track" aria-hidden>
          {[0,1].map((n) => <span key={n}>Panquecitos&nbsp;·&nbsp;Previo pedido&nbsp;·&nbsp;Recién hechos&nbsp;·&nbsp;La Garita, Acapulco&nbsp;·&nbsp;</span>)}
        </div>
      </div>

      <SaboresSueno sabores={sabores} six={six} single={single} />

      <nav aria-label="Categorías" className="sticky top-16 z-30 border-b border-toast/10 bg-cream/95 backdrop-blur">
        <div className="container flex gap-2 overflow-x-auto py-3">
          <a href="#six" className="chip">Six</a>
          <a href="#individuales" className="chip">Individuales</a>
          {groups.map((g) => <a key={g.c} href={`#${slug(g.c)}`} className="chip">{g.c}</a>)}
          {inicio && <><a href="#envios" className="chip">Envíos</a><a href="#llegar" className="chip">Cómo llegar</a></>}
          {poster && <a href={poster} target="_blank" rel="noreferrer" className="chip">Menú en imagen</a>}
        </div>
      </nav>

      <section id="six" className="container scroll-mt-36 pt-5">
        <h2 className="display text-3xl font-semibold sm:text-4xl">Arma tu six</h2>
        <p className="mt-2 text-ink/80">Elige cuántos y toca los sabores. La primera vez, lleva café de regalo.</p>
        <SixBuilder price={six} sabores={sabores} />
      </section>

      <section id="individuales" className="container scroll-mt-36 pt-12">
        <h2 className="display text-3xl font-semibold sm:text-4xl">De uno en uno</h2>
        <p className="mt-2 text-ink/80">Toca una foto para girar la ficha y conocer el sabor.</p>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {sabores.map((s) => <Ficha key={s.id} s={s} price={s.precio || single} />)}
        </div>
      </section>

      <div className="container">
        {groups.map((g) => (
          <section key={g.c} id={slug(g.c)} className="scroll-mt-36 pt-10">
            <h2 className="display text-2xl font-semibold">{g.c}</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {data ? g.items.map((p) => <ProductCard key={p.id} p={p} />) : <Skeletons n={2} />}
            </div>
          </section>
        ))}
      </div>
      {children}
    </main>
  );
}
