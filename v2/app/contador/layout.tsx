import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Contador | Club BASA', robots: { index: false, follow: false } };

export default function ContadorLayout({ children }: { children: React.ReactNode }) {
  return children;
}
