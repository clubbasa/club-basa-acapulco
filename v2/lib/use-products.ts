'use client';
import { useEffect, useState } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { demoProducts, type Product } from '@/lib/demo-data';

export type LiveProduct = Product & { sortOrder?: number; sku?: string };

/** Productos activos ordenados. `null` mientras carga; si Firestore falla, usa el catálogo de respaldo. */
export function useProducts() {
  const [data, setData] = useState<LiveProduct[] | null>(null);
  useEffect(() => {
    getDocs(collection(db, 'products'))
      .then((s) => {
        const list = s.docs.map((d) => ({ ...d.data(), id: d.id }) as LiveProduct).filter((p) => p.active !== false);
        // La pieza suelta usa la foto del six mientras no tenga una propia.
        const six = list.find((p) => p.id === 'six')?.image;
        const withPhotos = list.map((p) => (p.id === 'single' && !p.image ? { ...p, image: six } : p));
        setData(withPhotos.length ? withPhotos.sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99)) : demoProducts);
      })
      .catch(() => setData(demoProducts));
  }, []);
  return data;
}
