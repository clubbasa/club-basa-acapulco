'use client';

import { track } from '@/lib/analytics';

// Barra inferior móvil restaurada de la versión anterior de
// menu.club-basa.com (video de Luigi, 26 dic 2026):
// Inicio · Menú · Envío · Llegar · Pedido, con contador en Pedido.
// En móvil esta barra sustituye a la barra flotante del carrito (se oculta
// por CSS) para no duplicar barras; el ícono Pedido es el destino del
// efecto "panquecito vuela al carrito" (data-cart-target).

const iconProps = {
  width: 22,
  height: 22,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const;

export default function BottomNav({
  count,
  onOpenMenu,
  onOpenCart,
}: {
  count: number;
  onOpenMenu: () => void;
  onOpenCart: () => void;
}) {
  return (
    <nav className="bottomNav" aria-label="Navegación principal">
      <a
        className="bottomNavItem"
        href="#inicio"
        onClick={(event) => {
          event.preventDefault();
          track('cta_click', { cta: 'bottomnav_inicio' });
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      >
        <svg {...iconProps}><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /><path d="M9 21v-6h6v6" /></svg>
        <span>Inicio</span>
      </a>
      <button
        type="button"
        className="bottomNavItem"
        onClick={() => { track('cta_click', { cta: 'bottomnav_menu' }); onOpenMenu(); }}
      >
        <svg {...iconProps}><path d="M4 5h16M4 12h16M4 19h16" /></svg>
        <span>Menú</span>
      </button>
      <a
        className="bottomNavItem"
        href="/cotiza-envio"
        onClick={() => track('cta_click', { cta: 'bottomnav_envio' })}
      >
        <svg {...iconProps}><circle cx="5.5" cy="17.5" r="3.5" /><circle cx="18.5" cy="17.5" r="3.5" /><path d="M5.5 17.5 9 10h4l2.5 7.5M13 10l1.5-4H17" /></svg>
        <span>Envío</span>
      </a>
      <a
        className="bottomNavItem"
        href="https://g.page/clubbasa"
        target="_blank"
        rel="noreferrer"
        onClick={() => track('cta_click', { cta: 'bottomnav_llegar' })}
      >
        <svg {...iconProps}><path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11z" /><circle cx="12" cy="10" r="2.6" /></svg>
        <span>Llegar</span>
      </a>
      <button
        type="button"
        className="bottomNavItem bottomNavPedido"
        data-cart-target
        aria-label={count > 0 ? `Ver tu pedido, ${count} ${count === 1 ? 'artículo' : 'artículos'}` : 'Ver tu pedido'}
        onClick={() => { track('cta_click', { cta: 'bottomnav_pedido' }); onOpenCart(); }}
      >
        <span className="bottomNavIconWrap">
          <svg {...iconProps}><path d="M5 8h14l-1.2 12.2a1.8 1.8 0 0 1-1.8 1.8H8a1.8 1.8 0 0 1-1.8-1.8L5 8z" /><path d="M8.5 10V6.5a3.5 3.5 0 0 1 7 0V10" /></svg>
          {count > 0 && <span className="bottomNavBadge" aria-hidden="true">{count}</span>}
        </span>
        <span>Pedido</span>
      </button>
    </nav>
  );
}
