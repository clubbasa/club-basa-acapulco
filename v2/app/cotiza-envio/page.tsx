import type { Metadata } from 'next';
import { Quote } from './quote';

export const metadata: Metadata = {
  title: 'Cotiza tu envío | Club BASA Acapulco',
  description: 'Mira cuánto cuesta el envío de tus panquecitos en Acapulco y escríbenos por WhatsApp.',
};

export default function Cotiza() {
  return <Quote />;
}
