'use client';
import { useMemo, useState } from 'react';
import { extractMapsCoords, firstUrl, formatCoords, isAllowedMapsHost, isShortMapsUrl, type LatLng } from '@/lib/maps-link';
import { soundAdd, soundArrive } from '@/lib/sounds';
import { waLink } from '@/lib/whatsapp';

export default function CotizaEnvioForm() {
  const [text, setText] = useState('');
  const [coords, setCoords] = useState<LatLng | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const valid = useMemo(() => {
    const t = text.trim(); if (!t) return false;
    if (extractMapsCoords(t)) return true;
    const url = firstUrl(t);
    if (url) { try { return isShortMapsUrl(url) || isAllowedMapsHost(new URL(url).hostname); } catch { return false; } }
    return t.length >= 8; // dirección escrita
  }, [text]);

  async function resolveShort(url: string) {
    setBusy(true); setMsg('Revisando tu enlace de Maps…');
    try {
      const res = await fetch('/api/cotiza-envio/maps-link', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url }) });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.lat) { setCoords(data); setMsg(`Ubicación detectada: ${formatCoords(data)}`); soundArrive(); }
      else setMsg('No pude leer coordenadas de ese enlace, pero puedes enviarlo por WhatsApp y lo revisamos.');
    } catch { setMsg('No pude revisar el enlace; puedes enviarlo por WhatsApp y lo revisamos.'); }
    setBusy(false);
  }

  function onText(v: string) {
    setText(v); setCoords(null); setMsg('');
    const c = extractMapsCoords(v);
    if (c) { setCoords(c); setMsg(`Ubicación detectada: ${formatCoords(c)}`); return; }
    const url = firstUrl(v);
    if (url && isShortMapsUrl(url)) void resolveShort(url);
  }

  function locate() {
    if (!navigator.geolocation) { setMsg('Tu navegador no permite ubicación. Pega tu enlace de Maps abajo.'); return; }
    setBusy(true); setMsg('Pidiendo permiso de ubicación…');
    navigator.geolocation.getCurrentPosition(
      (pos) => { const c = { lat: pos.coords.latitude, lng: pos.coords.longitude }; setCoords(c); setText(formatCoords(c)); setMsg(`Ubicación detectada: ${formatCoords(c)}`); setBusy(false); soundArrive(); },
      () => { setMsg('No diste permiso de ubicación. No pasa nada: pega tu enlace de Google Maps abajo o compártela por WhatsApp.'); setBusy(false); },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  async function paste() {
    try { const v = await navigator.clipboard.readText(); if (v) { onText(v); soundAdd(); } else setMsg('El portapapeles está vacío. Copia tu enlace de Maps y vuelve a tocar Pegar.'); }
    catch { setMsg('No pude leer el portapapeles. Mantén presionada la caja y toca Pegar.'); }
  }

  const waText = `Hola Club BASA, quiero cotizar mi envío a domicilio.\nMi ubicación: ${text.trim()}${coords ? `\nCoordenadas: ${formatCoords(coords)}\nMaps: https://www.google.com/maps?q=${coords.lat},${coords.lng}` : ''}\nVi las zonas de referencia $60 cercana / $80 ampliada. ¿Cuánto sería mi envío?`;

  return (
    <div className="cotizaForm card">
      <h3>Cotiza con tu ubicación</h3>
      <div className="cotizaTutorial">
        <p><strong>Opción 1:</strong> pega tu enlace de Google Maps en la caja.</p>
        <p><strong>Opción 2:</strong> toca “Permitir ubicación” o comparte tu ubicación por WhatsApp.</p>
      </div>
      <button type="button" className="btn primary cotizaLocate" onClick={locate} disabled={busy}>📍 Permitir ubicación</button>
      <label className="cotizaLabel" htmlFor="cotiza-maps">Dirección o enlace de Google Maps</label>
      <div className="cotizaRow">
        <input id="cotiza-maps" value={text} onChange={(e) => onText(e.target.value)} placeholder="Pega aquí tu enlace de Maps o tu dirección" inputMode="url" autoComplete="off" />
        <button type="button" className="btn secondary cotizaIconBtn" onClick={paste} aria-label="Pegar enlace">📋 Pegar</button>
        <button type="button" className="btn secondary cotizaIconBtn" onClick={() => { setText(''); setCoords(null); setMsg(''); }} aria-label="Limpiar caja de texto" title="Limpiar">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/></svg>
        </button>
      </div>
      <p className="small">Acepta enlaces largos de Google Maps, acortadores maps.app.goo.gl / goo.gl/maps / g.page y coordenadas pegadas.</p>
      {msg && <p className="cotizaMsg" role="status">{msg}</p>}
      <a className={`btn primary cotizaWa${valid ? '' : ' cotizaWaDisabled'}`} href={valid ? waLink(waText) : undefined} target="_blank" rel="noreferrer" aria-disabled={!valid} onClick={(e) => { if (!valid) e.preventDefault(); else soundAdd(); }}>
        Cotizar envío por WhatsApp · 744 588 7237
      </a>
      {!valid && <p className="small">Primero permite tu ubicación o pega tu enlace/dirección.</p>}
    </div>
  );
}
