'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Productos } from '@/components/admin/productos';
import { FichasSabores } from '@/components/admin/fichas';

const PESTANAS = [['fichas', 'Panquecitos y fichas'], ['productos', 'Otros productos']] as const;

export default function Panel() {
  const [ver, setVer] = useState<(typeof PESTANAS)[number][0]>('fichas');
  return (
    <main className="container max-w-3xl py-8">
      <Link href="/admin" className="text-sm font-bold text-toast underline">← Administración</Link>
      <h1 className="display mt-2 text-4xl font-bold">Productos y fichas</h1>
      <p className="mt-1 text-ink/80">Lo que guardes aquí se ve en el menú al recargar la página.</p>
      <div role="group" aria-label="Sección" className="my-5 grid grid-cols-2 gap-2">
        {PESTANAS.map(([id, nombre]) => (
          <button key={id} onClick={() => setVer(id)} aria-pressed={ver === id} className={`btn ${ver === id ? 'btn-toast' : 'btn-ghost'}`}>{nombre}</button>
        ))}
      </div>
      {ver === 'fichas' ? <FichasSabores /> : <Productos />}
    </main>
  );
}
