'use client';
import { useProducts } from '@/lib/use-products';
import { categories } from '@/lib/demo-data';
import { ProductCard } from '@/components/product-card';
import { Skeletons } from '@/components/catalog-grid';

const slug = (c: string) => c.toLowerCase();

export default function Menu() {
  const data = useProducts();
  const groups = categories.map((c) => ({ c, items: (data ?? []).filter((p) => p.category === c) })).filter((g) => !data || g.items.length);
  const poster = data?.find((p) => p.id === 'menu')?.image;
  return (
    <main className="pb-10">
      <div className="container pt-8 sm:pt-12">
        <h1 className="display text-4xl font-semibold sm:text-5xl">Menú</h1>
        <p className="mt-2 text-ink/70">Agrega lo que se te antoje y envía tu pedido por WhatsApp.</p>
      </div>
      <nav aria-label="Categorías" className="sticky top-16 z-30 mt-4 border-b border-toast/10 bg-cream/95 backdrop-blur">
        <div className="container flex gap-2 overflow-x-auto py-3">
          {groups.map((g) => <a key={g.c} href={`#${slug(g.c)}`} className="chip">{g.c === 'Gancho' ? 'Panquecitos' : g.c}</a>)}
          {poster && <a href={poster} target="_blank" rel="noreferrer" className="chip">Menú en imagen</a>}
        </div>
      </nav>
      <div className="container">
        {groups.map((g) => (
          <section key={g.c} id={slug(g.c)} className="scroll-mt-36 pt-8">
            <h2 className="display text-2xl font-semibold">{g.c === 'Gancho' ? 'Panquecitos' : g.c}</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {data ? g.items.map((p) => <ProductCard key={p.id} p={p} />) : <Skeletons n={2} />}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
