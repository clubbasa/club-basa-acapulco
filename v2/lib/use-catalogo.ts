'use client';
import { useEffect, useState } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { leerFichas, mezclar } from '@/lib/use-sabores';
import type { Catalogo } from '@/lib/carrito-al-dia';

/** Precios y sabores reales, sin catálogo de respaldo: si no se pueden leer, queda `null` y no se toca el carrito. */
export function useCatalogo() {
  const [data, setData] = useState<Catalogo | null>(null);
  useEffect(() => {
    Promise.all([getDocs(collection(db, 'products')), leerFichas()])
      .then(([s, fichas]) => {
        if (s.empty || s.metadata.fromCache) return;
        setData({ productos: s.docs.map((d) => ({ ...d.data(), id: d.id })), sabores: mezclar(fichas) });
      })
      .catch(() => {});
  }, []);
  return data;
}
