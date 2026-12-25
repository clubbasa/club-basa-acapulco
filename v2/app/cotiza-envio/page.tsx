import type { Metadata } from 'next';
import { Quote } from './quote';

const SITIO = 'https://menu.club-basa.com';
const title = '¿Cuánto cuesta tu envío? | Club BASA Acapulco';
const description = 'Panquecitos a domicilio en Acapulco. Comparte tu ubicación y cotiza al momento.';
const images = [{ url: `${SITIO}/cotiza-envio/og.jpg`, width: 1200, height: 630, alt: 'Cotiza el envío de tus panquecitos de Club BASA Acapulco' }];

// Vista previa al compartir el link por WhatsApp o redes.
export const metadata: Metadata = {
  title,
  description,
  openGraph: { type: 'website', locale: 'es_MX', url: `${SITIO}/cotiza-envio`, siteName: 'Club BASA Acapulco', title, description, images },
  twitter: { card: 'summary_large_image', title, description, images },
};

export default function Cotiza() {
  return <Quote />;
}
