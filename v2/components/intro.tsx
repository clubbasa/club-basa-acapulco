'use client';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { tocaVideo } from '@/lib/carga';

// El intro sale en la primera visita y luego cada tantas; nunca a quien ya mandó un pedido.
const PAGINAS = ['/', '/menu'];

export function Intro() {
  const path = usePathname();
  const [abierto, setAbierto] = useState(false);
  const [final, setFinal] = useState(false);
  const [sonido, setSonido] = useState(false);
  const [visible, setVisible] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const estuvo = useRef(false);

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
      const visita = (Number(localStorage.getItem('basa-intro-visitas')) || 0) + 1;
      sessionStorage.setItem('basa-intro', '1');
      localStorage.setItem('basa-intro-visitas', String(visita));
      if (tocaVideo(visita)) setAbierto(true);
    } catch {}
  }, [path]);

  useEffect(() => {
    if (!abierto) {
      // Solo al cerrarlo: al cargar la página, la pantalla crema sigue su curso.
      if (estuvo.current) document.documentElement.removeAttribute('data-carga');
      return;
    }
    estuvo.current = true;
    const v = video.current!;
    const antes = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    setFinal(false);
    setSonido(false);
    setVisible(false);
    v.muted = true;
    let espera: ReturnType<typeof setTimeout>;
    // Primero se ve la pantalla de carga (desde que abrió la página) y después entra el video.
    const carga = document.documentElement.hasAttribute('data-carga');
    const inicio = setTimeout(() => {
      setVisible(true);
      v.play().catch(() => setAbierto(false));
      // Con mala señal es mejor enseñar la página que hacer esperar.
      espera = setTimeout(() => { if (v.currentTime === 0) setAbierto(false); }, 4000);
    }, carga ? Math.max(0, 1700 - performance.now()) : 0);
    return () => { clearTimeout(inicio); clearTimeout(espera); document.body.style.overflow = antes; };
  }, [abierto]);

  // El video ya cubre la pantalla: se retira la de carga.
  useEffect(() => {
    if (!visible) return;
    const t = setTimeout(() => document.documentElement.removeAttribute('data-carga'), 300);
    return () => clearTimeout(t);
  }, [visible]);

  if (!abierto) return null;

  // Los teléfonos solo dejan sonar un video después de un toque: al activarlo, empieza de nuevo.
  const alternarSonido = () => {
    const v = video.current!;
    if (sonido) { v.muted = true; setSonido(false); return; }
    v.muted = false;
    v.currentTime = 0;
    setFinal(false);
    setSonido(true);
    setVisible(true);
    v.play().catch(() => setAbierto(false));
  };
  const cerrar = () => setAbierto(false);

  return (
    <div role="dialog" aria-modal="true" aria-label="Cómo pedir en 3 pasos" className="fixed inset-0 z-[100] flex flex-col items-center">
      <div className={`absolute inset-0 bg-[#7E2318] transition-opacity duration-300 ${visible ? 'opacity-100' : 'opacity-0'}`} />
      <div className={`relative flex min-h-0 w-full flex-1 items-center justify-center transition-opacity duration-300 ${visible ? 'opacity-100' : 'opacity-0'}`}>
        <div className="relative aspect-[9/16] h-full max-w-full">
          <video ref={video} src="/intro/intro.mp4" muted playsInline preload="auto" onClick={() => !sonido && alternarSonido()} onError={cerrar} onTimeUpdate={(e) => e.currentTarget.currentTime > 7.3 && setFinal(true)} className="h-full w-full object-contain" />
          {/* El botón ya viene dibujado en el video; este lo hace tocable. */}
          {final && <button onClick={cerrar} aria-label="Empezar mi pedido" className="absolute left-[12.8%] top-[82.5%] h-[9.1%] w-[74.4%] rounded-full" />}
        </div>
      </div>
      {/* Los controles van debajo del video, para no tapar nada. */}
      <div className="relative flex w-full max-w-md shrink-0 gap-2 px-3 pt-2 pb-[max(.75rem,env(safe-area-inset-bottom))]">
        <button onClick={alternarSonido} aria-pressed={sonido} className="min-h-12 flex-1 rounded-full bg-[#FFF7EC] px-3 text-sm font-bold text-[#9B2D1F] shadow-lg">{sonido ? '🔇 Silenciar' : '🔊 Activar audio'}</button>
        <button onClick={cerrar} className="min-h-12 flex-1 rounded-full border-2 border-[#FFF7EC] bg-[#2B1B14]/80 px-3 text-sm font-bold text-white">Saltar y ver el menú</button>
      </div>
    </div>
  );
}
