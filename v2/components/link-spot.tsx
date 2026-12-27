'use client';
import { useRef, useState } from 'react';
import { ClipboardPaste, Eraser } from 'lucide-react';
import { parseSpot, type Spot } from '@/lib/spot';

/** Para calcular el envío con la ubicación que alguien mandó por WhatsApp. */
export function LinkSpot({ onSpot, pegar = false }: { onSpot: (s: Spot) => void; pegar?: boolean }) {
  const [text, setText] = useState('');
  const [status, setStatus] = useState('');
  const input = useRef<HTMLInputElement>(null);

  const leer = async (text: string) => {
    const url = text.match(/https?:\/\/\S+/)?.[0];
    let spot = parseSpot(url ?? text);
    if (!spot && url) {
      setStatus('Abriendo el link…');
      try {
        const res = await fetch('/api/ubicacion', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: url.replace(/^http:/, 'https:') }) });
        if (res.ok) spot = await res.json();
      } catch {}
    }
    if (!spot) return setStatus('No encontramos la ubicación en ese link. Pide que te manden su ubicación de Google Maps o pega las coordenadas.');
    setStatus('');
    onSpot(spot);
  };

  const read = (e: React.FormEvent) => {
    e.preventDefault();
    leer(text);
  };

  const pegarYCalcular = async () => {
    try {
      const copiado = (await navigator.clipboard.readText()).trim();
      if (!copiado) return setStatus('No hay nada copiado.');
      setText(copiado);
      await leer(copiado);
    } catch {
      setStatus('El navegador no dejó pegar. Mantén presionada la casilla y toca «Pegar».');
    }
  };

  return (
    <form onSubmit={read} className="panel mt-4 space-y-2">
      <label htmlFor="link" className="block font-bold">¿Te mandaron una ubicación?</label>
      <p className="text-sm text-ink/70">Pega aquí el link de Google Maps para ver la distancia y el costo.</p>
      {pegar && <button type="button" onClick={pegarYCalcular} className="btn btn-mint w-full"><ClipboardPaste size={18} aria-hidden /> Pegar link y calcular</button>}
      <div className="flex gap-2">
        <input ref={input} id="link" value={text} onChange={(e) => setText(e.target.value)} placeholder="https://maps.app.goo.gl/…" autoComplete="off" className="min-w-0 flex-1 rounded-full border-2 border-toast/15 bg-white px-4 py-2 text-base" />
        <button type="button" aria-label="Borrar el link" title="Borrar el link" disabled={!text} onClick={() => { setText(''); setStatus(''); input.current?.focus(); }} className="btn btn-ghost btn-sm shrink-0"><Eraser size={18} aria-hidden /></button>
        <button type="submit" disabled={!text.trim()} className="btn btn-toast btn-sm shrink-0">Calcular</button>
      </div>
      <p role="status" className="text-sm text-ink/70">{status}</p>
    </form>
  );
}
