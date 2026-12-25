import type { Metadata } from 'next';

// Nombre, icono y página de inicio del acceso directo en el teléfono.
export const metadata: Metadata = {
  title: 'Cotizar envío',
  manifest: '/envio.webmanifest',
  appleWebApp: { title: 'Cotizar envío' },
};

export default function EnvioLayout({ children }: { children: React.ReactNode }) {
  return children;
}
