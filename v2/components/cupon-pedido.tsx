'use client';
import { useState } from 'react';
import { leerCuponVence, quitarCupon, guardarCupon } from '@/lib/cupon-local';
import { fechaTexto, MAX_SIX_PROMOCION, PREMIO_EXPRESS } from '@/lib/cupones-config';
import { useSabores } from '@/lib/use-sabores';

/** Campo «¿Tienes un cupón?» del pedido. Aplicarlo lo registra, igual que en /cupon. */
export function CuponPedido({ cupon, onCupon, nombre, cantidadSix, saboresExtra, onSabores }: { cupon: string; onCupon: (c: string) => void; nombre: string; cantidadSix: number; saboresExtra: string[]; onSabores: (s: string[]) => void }) {
  const sabores = useSabores();
  const [codigo, setCodigo] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');

  async function aplicar() {
    if (!nombre.trim()) return setError('Primero escribe tu nombre, arriba.');
    setEnviando(true); setError('');
    try {
      const res = await fetch('/api/cupones/canjear', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ codigo, nombre, whatsapp }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      guardarCupon(data.codigo, whatsapp, data.vence);
      onCupon(data.codigo);
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : 'No pudimos revisar tu cupón. Intenta de nuevo.');
    } finally {
      setEnviando(false);
    }
  }

  if (cupon) {
    return (
      <div className="grid gap-3 rounded-2xl bg-[#E7F4EC] p-4">
      <div role="status" className="flex items-center justify-between gap-3">
        <p className="text-sm"><b className="block text-base">✓ Cupón {cupon}</b>{cantidadSix ? `${PREMIO_EXPRESS}. Va en tu mensaje.` : 'Agrega un six para recibir tus panquecitos extra.'}<span className="block text-ink/70">Úsalo hasta el {fechaTexto(leerCuponVence())}.</span></p>
        <button type="button" onClick={() => { quitarCupon(); onCupon(''); }} className="min-h-11 shrink-0 text-sm font-bold underline">Quitar</button>
      </div>
      {cantidadSix > 0 && Array.from({ length: Math.min(cantidadSix, MAX_SIX_PROMOCION) }, (_, i) => <label key={i} className="field">Sabor de tu panquecito extra {i + 1}
        <select value={saboresExtra[i] ?? ''} onChange={(e) => onSabores(Array.from({ length: MAX_SIX_PROMOCION }, (_, n) => n === i ? e.target.value : saboresExtra[n] ?? ''))}>
          <option value="">Elige un sabor</option>
          {sabores.map((s) => <option key={s.id} value={s.label}>{s.label}</option>)}
        </select>
      </label>)}
      </div>
    );
  }
  return (
    <details>
      <summary className="min-h-11 cursor-pointer py-2 font-bold text-toast">¿Tienes un cupón?</summary>
      <div className="mt-2 grid gap-3">
        <label className="field">Código
          <input value={codigo} onChange={(e) => setCodigo(e.target.value)} placeholder="BASA-7K4M2P" autoCapitalize="characters" />
        </label>
        <label className="field">Tu WhatsApp (10 dígitos)
          <input type="tel" inputMode="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} autoComplete="tel" />
        </label>
        <button type="button" disabled={enviando} onClick={aplicar} className="btn btn-ghost w-full">{enviando ? 'Revisando…' : 'Aplicar cupón'}</button>
        {error && <p role="alert" className="rounded-xl bg-oat p-3 text-sm font-bold">{error}</p>}
      </div>
    </details>
  );
}
