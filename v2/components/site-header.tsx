'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowLeft, Bike, Home, MapPin, ShoppingBag, UtensilsCrossed } from 'lucide-react';
import { useCart } from './cart-provider';
import { esRastreo } from '@/lib/es-rastreo';
import { MAPS_URL } from '@/lib/club';

export function SiteHeader() {
  const { items, total } = useCart();
  const path = usePathname();
  // Quien llegó desde el cotizador para prospectos ve cómo regresar.
  const [cotizando, setCotizando] = useState(false);
  useEffect(() => { setCotizando(sessionStorage.getItem('basa-cotizando') === '1'); }, [path]);
  const count = items.reduce((n, i) => n + i.qty, 0);
  // Llegar abre Google Maps directo (ruta a Av. Cuauhtémoc 322): el ancla
  // /#llegar no llevaba a la dirección desde la barra inferior en el celular.
  const activeIndex = ['/', '/menu', '/envio', '', '/carrito'].indexOf(path);
  const tabs = [
    { href: '/', label: 'Inicio', Icon: Home, external: false },
    { href: '/menu', label: 'Menú', Icon: UtensilsCrossed, external: false },
    { href: '/envio', label: 'Envío', Icon: Bike, external: false },
    { href: MAPS_URL, label: 'Llegar', Icon: MapPin, external: true },
    { href: '/carrito', label: 'Pedido', Icon: ShoppingBag, external: false },
  ];
  // /cotiza-envio se manda a prospectos: sin menú ni barra de abajo.
  if (path === '/cotiza-envio' || esRastreo(path)) return null;
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-toast/10 bg-cream/95 backdrop-blur">
        <div className="container flex h-16 items-center justify-between gap-4">
          <Link href="/" className="display whitespace-nowrap text-lg font-semibold text-toast sm:text-2xl">Club BASA <span className="text-mintdark">Acapulco</span></Link>
          <nav aria-label="Principal" className="hidden items-center gap-5 whitespace-nowrap text-sm font-bold lg:flex">
            <Link href="/menu">Menú</Link>
            <Link href="/#envios">Envíos</Link>
            <Link href="/#llegar">Cómo llegar</Link>
            <Link href="/arma-tu-menu">Arma tu menú</Link>
            <a href="https://cotiza.club-basa.com">Cotizar</a>
            <Link href="/cuenta">Cuenta</Link>
            <Link href="/carrito" className="btn btn-toast btn-sm"><ShoppingBag size={16} aria-hidden /> Pedido ({count})</Link>
          </nav>
          <Link href="/arma-tu-menu" className="chip lg:hidden">Arma tu menú</Link>
        </div>
      </header>

      {cotizando && path !== '/envio' && (
        <Link href="/cotiza-envio" className="flex min-h-11 items-center justify-center gap-2 bg-toast px-4 text-sm font-bold text-white"><ArrowLeft size={18} aria-hidden /> Volver a cotizar mi envío</Link>
      )}

      {count > 0 && path !== '/carrito' && (
        <Link href="/carrito" className="cartbar lg:hidden">
          <span className="rounded-full bg-white/20 px-2.5">{count}</span> Ver mi pedido <span>${total}</span>
        </Link>
      )}
      <nav aria-label="Secciones" className="tabbar lg:hidden">
        <span aria-hidden className="tabbar-pill" style={{ opacity: activeIndex < 0 ? 0 : 1, transform: `translateX(calc(${Math.max(activeIndex, 0)} * (100% + 12px)))` }} />
        {tabs.map(({ href, label, Icon, external }) => external ? (
          <a key={label} href={href} target="_blank" rel="noreferrer" aria-label="Cómo llegar a Club BASA en Google Maps">
            <span className="relative"><Icon size={21} aria-hidden /></span>
            {label}
          </a>
        ) : (
          <Link key={href} href={href} aria-current={path === href ? 'page' : undefined}>
            <span className="relative"><Icon size={21} aria-hidden />{href === '/carrito' && count > 0 && <i>{count}</i>}</span>
            {label}
          </Link>
        ))}
      </nav>
    </>
  );
}
