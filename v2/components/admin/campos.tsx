'use client';
import { useRef, useState } from 'react';
import { MAX_VIDEO_MB, subirArchivo } from '@/lib/subir-archivo';

export const CAJA = 'mt-1 w-full rounded-xl border border-toast/20 bg-white p-3 text-base font-normal';

export const AVISO_SIN_ARCHIVO = 'Ojo: un archivo NO se subió. Elígelo otra vez, o toca «Guardar» de nuevo para guardar sin él.';

/** Si una subida falló, el primer «Guardar» solo avisa. */
export function useSinSubir() {
  const fallos = useRef(new Set<string>());
  return {
    marcar: (tipo: string, fallo: boolean) => { if (fallo) fallos.current.add(tipo); else fallos.current.delete(tipo); },
    detener: () => { const hay = fallos.current.size > 0; fallos.current.clear(); return hay; },
  };
}

export const mensajeError = (e: unknown) =>
  (e as { code?: string })?.code === 'permission-denied'
    ? 'No se guardó: tu cuenta no tiene permiso de administrador en la base de datos.'
    : e instanceof Error ? e.message : 'Algo falló. Inténtalo de nuevo.';

export function Campo({ titulo, ayuda, children }: { titulo: string; ayuda?: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm font-bold">
      {titulo}
      {children}
      {ayuda && <span className="mt-1 block text-xs font-normal text-ink/70">{ayuda}</span>}
    </label>
  );
}

/** Foto o video: elegir, ver cómo quedó y quitar. No se publica hasta tocar «Guardar». */
export function Archivo({ tipo, url, onCambio, onOcupado, onFallo }: { tipo: 'foto' | 'video'; url: string; onCambio: (url: string) => void; onOcupado: (si: boolean) => void; onFallo: (tipo: string, fallo: boolean) => void }) {
  const [estado, setEstado] = useState('');
  const [fallo, setFallo] = useState(false);
  const elegir = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const f = input.files?.[0];
    if (!f) return;
    setEstado('Subiendo…');
    setFallo(false);
    onFallo(tipo, false);
    onOcupado(true);
    try {
      onCambio(await subirArchivo(f, tipo));
      setEstado('Listo. Falta tocar «Guardar».');
    } catch (err) {
      setEstado(mensajeError(err));
      setFallo(true);
      onFallo(tipo, true);
    }
    input.value = '';
    onOcupado(false);
  };
  return (
    <div className="rounded-2xl bg-oat/60 p-3">
      <p className="text-sm font-bold">{tipo === 'foto' ? 'Foto' : `Video (opcional, máx. ${MAX_VIDEO_MB} MB)`}</p>
      {url && (tipo === 'foto'
        ? <img src={url} alt="" className="mt-2 h-36 w-36 rounded-xl object-cover" />
        : <video src={url} controls playsInline preload="metadata" className="mt-2 max-h-56 w-full rounded-xl" />)}
      <input type="file" accept={tipo === 'foto' ? 'image/*' : 'video/mp4,video/webm,video/quicktime'} onChange={elegir} aria-label={`Elegir ${tipo}`} className="mt-2 block w-full text-sm" />
      {url && <button type="button" onClick={() => { onCambio(''); setEstado('Se quitará al guardar.'); }} className="mt-1 min-h-11 text-sm font-bold text-toast underline">Quitar {tipo}</button>}
      <p role="status" className={`text-sm ${fallo ? 'rounded-xl bg-toast p-2 font-bold text-white' : ''}`}>{estado}</p>
    </div>
  );
}
