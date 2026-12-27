'use client';
import { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { SABORES, type Sabor } from '@/components/panquecitos/data';

/**
 * Fichas de sabores editables desde /admin/productos.
 * Viven en settings/fichas (lectura pública, escritura solo administrador) como
 * { sabores: { [id]: cambios } } y se ponen encima de los textos y fotos del código.
 */
export type CambiosSabor = Partial<Omit<Sabor, 'id'>>;
export type Fichas = Record<string, CambiosSabor>;

const VACIA = { label: '', corta: '', img: '/panquecitos/natural.jpg', corto: '', nota: '' };

export function mezclar(fichas: Fichas): Sabor[] {
  const base = SABORES.map((s) => ({ ...s, ...fichas[s.id] }));
  const nuevos = Object.keys(fichas)
    .filter((id) => !SABORES.some((s) => s.id === id))
    .sort()
    .map((id) => ({ ...VACIA, ...fichas[id], id }));
  return [...base, ...nuevos];
}

export const leerFichas = async (): Promise<Fichas> => (await getDoc(doc(db, 'settings', 'fichas'))).data()?.sabores ?? {};

/** Sabores visibles. Mientras carga, o si falla la lectura, quedan los del código. */
export function useSabores(): Sabor[] {
  const [data, setData] = useState<Sabor[]>(SABORES);
  useEffect(() => {
    leerFichas()
      .then((f) => {
        const visibles = mezclar(f).filter((s) => !s.oculto);
        if (visibles.length) setData(visibles);
      })
      .catch(() => {});
  }, []);
  return data;
}
