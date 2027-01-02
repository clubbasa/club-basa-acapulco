import type { Metadata, Viewport } from 'next';
import { DM_Sans, Fraunces } from 'next/font/google';
import './globals.css';
import { CartProvider } from '@/components/cart-provider';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { Contador } from '@/components/contador';
import { Intro } from '@/components/intro';
import { DECIDIR_CARGA } from '@/lib/carga';
import { Carga } from '@/components/carga';
import { SONIDO_ESCRITURA } from '@/lib/sonido-escritura';

const sans = DM_Sans({ subsets: ['latin'], variable: '--font-sans' });
const display = Fraunces({ subsets: ['latin'], variable: '--font-display' });

export const metadata: Metadata = { metadataBase: new URL('https://menu.club-basa.com'), title: 'Club BASA Acapulco | Panquecitos y malteadas en La Garita', description: 'Pide panquecitos con proteína y avena: recoge en el club, en la ruta de entrega o a domicilio en Acapulco.', manifest: '/site.webmanifest', appleWebApp: { title: 'Club BASA' }, openGraph: { title: 'Club BASA Acapulco | Desayuno $100 y panquecitos en La Garita', description: 'Desayuno completo $100, panquecito $25 y Six $150 en Av. Cuauhtémoc 322, Col. Garita, Acapulco.', url: 'https://menu.club-basa.com', siteName: 'Club BASA', locale: 'es_MX', type: 'website', images: [{ url: 'https://pub-352f31cc9fa54840a480b2ecf448e2dc.r2.dev/menu-club-basa/og-menu.jpg', width: 1200, height: 630, alt: 'Club BASA Acapulco: desayuno $100 y panquecitos en La Garita' }] }, twitter: { card: 'summary_large_image', title: 'Club BASA Acapulco', description: 'Desayuno $100 y panquecitos en La Garita, Acapulco.', images: ['https://pub-352f31cc9fa54840a480b2ecf448e2dc.r2.dev/menu-club-basa/og-menu.jpg'] } };

// Guarda el aviso de instalación antes de que cargue React, para usarlo desde los botones de acceso directo.
const CAPTURA = `addEventListener('beforeinstallprompt',function(e){if(location.pathname!=='/'&&location.pathname!=='/envio')return;e.preventDefault();var l=document.querySelector('link[rel=manifest]');e.manifest=l&&l.href;window.__instalar=e})`;
export const viewport: Viewport = { themeColor: '#FDEBCB', viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${sans.variable} ${display.variable}`} suppressHydrationWarning>
      <body><script dangerouslySetInnerHTML={{ __html: DECIDIR_CARGA }} /><Carga /><script dangerouslySetInnerHTML={{ __html: SONIDO_ESCRITURA }} /><script dangerouslySetInnerHTML={{ __html: CAPTURA }} /><CartProvider><SiteHeader />{children}<SiteFooter /></CartProvider><Contador /><Intro /></body>
    </html>
  );
}
