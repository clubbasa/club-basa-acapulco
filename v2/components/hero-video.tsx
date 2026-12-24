'use client';
import { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useProducts } from '@/lib/use-products';

/** Video del inicio si está configurado; si no, la foto del six. */
export function HeroVideo() {
  const [url, setUrl] = useState('');
  const photo = useProducts()?.find((p) => p.id === 'six')?.image;
  useEffect(() => { getDoc(doc(db, 'settings', 'general')).then((s) => setUrl(s.data()?.heroVideoUrl || '')).catch(() => {}); }, []);
  if (url) return <video className="aspect-[4/3] w-full object-cover md:aspect-square" autoPlay muted loop playsInline preload="metadata"><source src={url} type="video/mp4" /></video>;
  return (
    <div className="flex aspect-[4/3] w-full items-center justify-center bg-oat md:aspect-square">
      {photo ? <img src={photo} alt="Six de panquecitos BASA" className="h-full w-full object-cover" /> : <span className="display text-5xl text-toast/25">BASA</span>}
    </div>
  );
}
