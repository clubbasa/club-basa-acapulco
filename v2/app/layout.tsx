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

export const metadata: Metadata = { title: 'Club BASA Acapulco | Panquecitos y malteadas en La Garita', description: 'Pide panquecitos con proteína y avena: recoge en el club, en la ruta de entrega o a domicilio en Acapulco.', manifest: '/site.webmanifest', appleWebApp: { title: 'Club BASA' } };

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
