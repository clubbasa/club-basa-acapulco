'use client';
import { useEffect } from 'react';
import { esRastreo } from '@/lib/es-rastreo';

const PAGINAS: Record<string, string> = { '/': 'inicio', '/menu': 'menu', '/carrito': 'carrito', '/envio': 'envio', '/cotiza-envio': 'cotiza-envio' };

function contar(tipo: string) {
  if (navigator.webdriver || localStorage.getItem('basa-nocontar') === '1') return;
  const path = location.pathname;
  if (path.startsWith('/admin') || path === '/contador' || esRastreo(path)) return;
  navigator.sendBeacon('/api/contar', JSON.stringify({ tipo, pagina: PAGINAS[path] ?? 'otra' }));
}

/** Cuenta una visita por sesión del navegador y los toques a los botones de WhatsApp. */
export function Contador() {
  useEffect(() => {
    const path = location.pathname;
    if (path !== '/contador' && !path.startsWith('/admin') && !esRastreo(path) && !sessionStorage.getItem('basa-visita')) {
      sessionStorage.setItem('basa-visita', '1');
      contar('visita');
    }
    const click = (e: MouseEvent) => {
      const link = (e.target as Element).closest?.('a[href^="https://wa.me/"]');
      if (link) contar(link.getAttribute('data-cuenta') ?? 'mensaje');
    };
    document.addEventListener('click', click, true);
    return () => document.removeEventListener('click', click, true);
  }, []);
  return null;
}
