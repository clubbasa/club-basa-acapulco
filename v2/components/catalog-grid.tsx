'use client';
import { useProducts } from '@/lib/use-products';
import { ProductCard } from './product-card';

export function Skeletons({ n = 4 }: { n?: number }) {
  return <>{Array.from({ length: n }, (_, i) => <div key={i} className="h-32 animate-pulse rounded-3xl bg-oat sm:h-80" />)}</>;
}

/** Favoritos del inicio: los primeros cuatro productos con precio. */
export function CatalogGrid() {
  const data = useProducts();
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {data ? data.filter((p) => p.price > 0 && p.category !== 'Promoción').slice(0, 4).map((p) => <ProductCard key={p.id} p={p} />) : <Skeletons />}
    </div>
  );
}
