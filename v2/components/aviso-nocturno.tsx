'use client';
import { Moon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { acapulcoNow, avisoNocturno } from '@/lib/club';

/** Aviso para quien pide de noche o de madrugada; de día no muestra nada. */
export function AvisoNocturno() {
  const [texto, setTexto] = useState<string | null>(null);
  useEffect(() => {
    const revisar = () => setTexto(avisoNocturno(acapulcoNow()));
    revisar();
    const t = setInterval(revisar, 60000);
    return () => clearInterval(t);
  }, []);
  if (!texto) return null;
  return <p className="flex gap-2 rounded-2xl border-2 border-toast/30 bg-oat p-3 text-sm font-bold text-toast"><Moon size={18} className="shrink-0" aria-hidden /> {texto}</p>;
}
