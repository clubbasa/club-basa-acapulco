'use client';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { CADA } from '@/lib/carga';

// El intro sale en la primera visita y luego cada tantas; nunca a quien ya mandó un pedido.
const PAGINAS = ['/', '/menu'];

export function Intro() {
  const path = usePathname();
  const [abierto, setAbierto] = useState(false);
  const [final, setFinal] = useState(false);
  const video = useRef<HTMLVideoElement>(null);

  // Quien toca «Enviar pedido por WhatsApp» ya sabe pedir.
  useEffect(() => {
    const click = (e: MouseEvent) => {
      if ((e.target as Element).closest?.('a[data-cuenta="pedido"]')) localStorage.setItem('basa-pidio', '1');
    };
    document.addEventListener('click', click, true);
    return () => document.removeEventListener('click', click, true);
  }, []);

  // Cuenta una vez por sesión, y solo las que pasan por el inicio o el menú.
  useEffect(() => {
    if (!PAGINAS.includes(path)) { setAbierto(false); return; }
    try {
      if (sessionStorage.getItem('basa-intro') || localStorage.getItem('basa-pidio')) return;
      // Quien viene del cotizador o pidió menos movimiento no lo ve.
      if (sessionStorage.getItem('basa-cotizando') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const visitas = Number(localStorage.getItem('basa-intro-visitas')) || 0;
      sessionStorage.setItem('basa-intro', '1');
      localStorage.setItem('basa-intro-visitas', String(visitas + 1));
      if (visitas % CADA !== 0) return;
      // Primero termina la pantalla de carga (se queda puesta) y después entra el video.
      const espera = document.documentElement.hasAttribute('data-carga') ? Math.max(0, 1700 - performance.now()) : 0;
      const t = setTimeout(() => setAbierto(true), espera);
      return () => { clearTimeout(t); document.documentElement.removeAttribute('data-carga'); };
    } catch {}
  }, [path]);

  useEffect(() => {
    if (!abierto) return;
    const v = video.current!;
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // El video ya cubre la pantalla: se retira la de carga.
    document.documentElement.removeAttribute('data-carga');
    setFinal(false);
    v.muted = true;
    v.play().catch(() => setAbierto(false));
    // Con mala señal es mejor enseñar la página que hacer esperar.
    const espera = setTimeout(() => { if (v.currentTime === 0) setAbierto(false); }, 4000);
    return () => { clearTimeout(espera); document.body.style.overflow = antes; };
  }, [abierto]);

  if (!abierto) return null;
  // El inicio y /menu ya traen el menú: basta con cerrar el video.
  const pedir = () => setAbierto(false);

  return (
    <div role="dialog" aria-modal="true" aria-label="Cómo pedir en 3 pasos" className="fixed inset-0 z-[100] flex items-center justify-center bg-[#7E2318]">
      <div className="relative aspect-[9/16] w-[min(100vw,56.25dvh)]">
        <video ref={video} src="/intro/intro.mp4" muted playsInline preload="auto" onError={() => setAbierto(false)} onTimeUpdate={(e) => e.currentTarget.currentTime > 7.3 && setFinal(true)} className="h-full w-full" />
        {/* El botón ya viene dibujado en el video; este lo hace tocable. */}
        {final && <button onClick={pedir} aria-label="Empezar mi pedido" className="absolute left-[12.8%] top-[82.5%] h-[9.1%] w-[74.4%] rounded-full" />}
      </div>
      <button onClick={() => setAbierto(false)} className="absolute right-3 top-6 min-h-11 rounded-full bg-[#2B1B14]/55 px-4 text-sm font-bold text-white">Saltar ›</button>
    </div>
  );
}
