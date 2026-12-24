import type { Metadata, Viewport } from 'next';
import { DM_Sans, Fraunces } from 'next/font/google';
import './globals.css';
import { CartProvider } from '@/components/cart-provider';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';

const sans = DM_Sans({ subsets: ['latin'], variable: '--font-sans' });
const display = Fraunces({ subsets: ['latin'], variable: '--font-display' });

export const metadata: Metadata = { title: 'Club BASA Acapulco | Panquecitos y malteadas en La Garita', description: 'Pide panquecitos con proteína y avena: recoge en el club, en la ruta de entrega o a domicilio en Acapulco.' };
export const viewport: Viewport = { themeColor: '#F5EBDD', viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${sans.variable} ${display.variable}`}>
      <body><CartProvider><SiteHeader />{children}<SiteFooter /></CartProvider></body>
    </html>
  );
}
