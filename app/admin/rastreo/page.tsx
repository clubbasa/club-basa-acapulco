'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from '@/lib/firebase-auth';
import { extractMapsCoords, firstUrl, formatCoords, isShortMapsUrl } from '@/lib/maps-link';

/**
 * Admin: crea los enlaces de rastreo de una entrega.
 * 1) Enlace del cliente para mandar por WhatsApp.
 * 2) Enlace del repartidor para que comparta su GPS.
 * Requiere sesión de administrador (la API lo verifica en el servidor).
 */
export default function AdminRastreoPage() {
  const [user, setUser] = useState<User | null>(null);
  const [orderRef, setOrderRef] = useState('');
  const [destinationLabel, setDestinationLabel] = useState('');
  const [mapsLink, setMapsLink] = useState('');
  const [coords, setCoords] = useState('');
  const [mapsMsg, setMapsMsg] = useState('');
  const [mapsBusy, setMapsBusy] = useState(false);
  const [links, setLinks] = useState<{ customerUrl: string; courierUrl: string } | null>(null);
  const [copied, setCopied] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => onAuthStateChanged(auth, setUser), []);

  /** Aplica un texto pegado: si trae coordenadas, rellena lat,lng. */
  const applyMapsText = async (text: string) => {
    const value = text.trim();
    if (!value) return;
    const found = extractMapsCoords(value);
    if (found) {
      setCoords(formatCoords(found));
      setMapsMsg('✅ Coordenadas detectadas y rellenadas abajo.');
      return;
    }
    const url = firstUrl(value);
    if (url && isShortMapsUrl(url)) {
      if (!user) {
        setMapsMsg('Inicia sesión como administrador para resolver el enlace corto de Google Maps.');
        return;
      }
      setMapsBusy(true);
      setMapsMsg('Resolviendo enlace de Google Maps…');
      try {
        const token = await user.getIdToken();
        const res = await fetch('/api/admin/maps-link', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ url }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'No se pudo resolver el enlace.');
        setCoords(formatCoords(data));
        setMapsMsg('✅ Coordenadas detectadas y rellenadas abajo.');
      } catch (e) {
        setMapsMsg(e instanceof Error ? e.message : 'No se pudo resolver el enlace de Google Maps.');
      } finally {
        setMapsBusy(false);
      }
      return;
    }
    setMapsMsg('No pude obtener las coordenadas de ese enlace. Abre el enlace en Maps, mantén presionado el pin y copia las coordenadas, o escríbelas abajo (lat, lng).');
  };

  const pasteFromClipboard = async () => {
    setMapsMsg('');
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setMapsMsg('El portapapeles está vacío. Copia primero el enlace en Google Maps.');
        return;
      }
      setMapsLink(text.trim());
      await applyMapsText(text);
    } catch {
      setMapsMsg('El navegador no dejó leer el portapapeles. Pega el enlace manualmente en la caja de arriba.');
    }
  };

  const create = async () => {
    setError('');
    setLinks(null);
    if (!user) {
      setError('Inicia sesión como administrador primero.');
      return;
    }
    const [lat, lng] = coords.split(',').map((v) => Number(v.trim()));
    setBusy(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/admin/tracking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          orderRef,
          destinationLabel,
          ...(Number.isFinite(lat) && Number.isFinite(lng)
            ? { destinationLat: lat, destinationLng: lng }
            : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'No se pudo crear el rastreo.');
      setLinks(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo crear el rastreo.');
    } finally {
      setBusy(false);
    }
  };

  const copyLink = async (which: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(which);
      setTimeout(() => setCopied(''), 2000);
    } catch {
      setCopied('');
    }
  };

  const whatsappHref = (message: string) =>
    `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;

  const input: CSSProperties = {
    width: '100%', padding: 14, paddingRight: 44, borderRadius: 12, border: '1px solid #374151',
    background: '#1c2220', color: '#fff', fontSize: 16, boxSizing: 'border-box',
  };

  const clearBtn: CSSProperties = {
    position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)',
    width: 34, height: 34, borderRadius: 999, border: 0, background: '#374151',
    color: '#fff', fontSize: 18, lineHeight: 1, cursor: 'pointer',
  };

  const field = (
    label: string,
    value: string,
    setValue: (v: string) => void,
    placeholder: string,
    extra?: { inputMode?: 'decimal'; onBlur?: () => void },
  ) => (
    <div style={{ marginBottom: 12 }}>
      <label>{label}</label>
      <div style={{ position: 'relative', marginTop: 4 }}>
        <input
          style={input}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onBlur={extra?.onBlur}
          placeholder={placeholder}
          inputMode={extra?.inputMode}
        />
        {value && (
          <button
            type="button"
            aria-label={`Borrar ${label.toLowerCase()}`}
            onClick={() => setValue('')}
            style={clearBtn}
          >
            ×
          </button>
        )}
      </div>
    </div>
  );

  const linkCard = (
    which: string,
    title: string,
    url: string,
    whatsappMessage: string,
  ) => (
    <div style={{ background: '#1c2220', borderRadius: 14, padding: 14 }}>
      <b>{title}</b>
      <div style={{ wordBreak: 'break-all', color: '#2dd4bf', marginTop: 6 }}>{url}</div>
      <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
        <a
          href={whatsappHref(whatsappMessage)}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            flex: '1 1 160px', textAlign: 'center', borderRadius: 12, padding: '12px 10px',
            background: '#22c55e', color: '#052e12', fontWeight: 800, textDecoration: 'none',
          }}
        >
          Enviar por WhatsApp
        </a>
        <button
          type="button"
          onClick={() => copyLink(which, url)}
          style={{
            flex: '1 1 120px', borderRadius: 12, padding: '12px 10px', border: '1px solid #374151',
            background: '#111', color: '#fff', fontWeight: 700, cursor: 'pointer',
          }}
        >
          {copied === which ? '✅ Copiado' : 'Copiar enlace'}
        </button>
      </div>
    </div>
  );

  return (
    <main style={{ maxWidth: 560, margin: '0 auto', minHeight: '100dvh', background: '#111', color: '#fff', fontFamily: 'system-ui,sans-serif', padding: 24 }}>
      <h1 style={{ fontSize: 24 }}>🛵 Rastreo GPS de entrega</h1>
      <p style={{ color: '#9ca3af' }}>
        Crea los enlaces de esta entrega. El del cliente va por WhatsApp; el del
        repartidor lo abre quien entrega y toca “Compartir mi ubicación”.
        Vencen en 6 horas.
      </p>
      {!user && (
        <p style={{ color: '#fca5a5' }}>
          No hay sesión. <a href="/login?next=/admin/rastreo" style={{ color: '#2dd4bf', fontWeight: 800 }}>Inicia sesión</a> y regresas aquí automáticamente para generar los links.
        </p>
      )}
      {field('Pedido (ej. Six surtido · Gloria)', orderRef, setOrderRef, 'Pedido Club BASA')}
      {field('Destino visible para el cliente', destinationLabel, setDestinationLabel, 'Hotel Real Bananas')}
      {field(
        'Enlace de Google Maps del destino (opcional)',
        mapsLink,
        (v) => { setMapsLink(v); setMapsMsg(''); },
        'Pega aquí el enlace de Google Maps',
        { onBlur: () => { if (mapsLink.trim()) void applyMapsText(mapsLink); } },
      )}
      <button
        type="button"
        onClick={pasteFromClipboard}
        disabled={mapsBusy}
        style={{
          width: '100%', border: '1px solid #2dd4bf', borderRadius: 14, padding: 14,
          fontSize: 16, fontWeight: 800, background: '#0f2e2a', color: '#2dd4bf',
          cursor: 'pointer', marginBottom: 12,
        }}
      >
        {mapsBusy ? 'Resolviendo enlace…' : '📍 Pegar enlace de Google Maps'}
      </button>
      {mapsMsg && <p style={{ color: mapsMsg.startsWith('✅') ? '#4ade80' : '#fca5a5', marginTop: 0 }}>{mapsMsg}</p>}
      {field('Coordenadas del destino (opcional: lat, lng)', coords, setCoords, '16.8620, -99.8820', { inputMode: 'decimal' })}
      <button
        onClick={create}
        disabled={busy}
        style={{ width: '100%', border: 0, borderRadius: 14, padding: 16, fontSize: 17, fontWeight: 800, background: '#22c55e', color: '#052e12', cursor: 'pointer' }}
      >
        {busy ? 'Creando…' : 'Crear enlaces de rastreo'}
      </button>
      {error && <p style={{ color: '#fca5a5' }}>{error}</p>}
      {links && (
        <div style={{ marginTop: 20, display: 'grid', gap: 12 }}>
          {linkCard(
            'cliente',
            '📲 Para el cliente (WhatsApp)',
            links.customerUrl,
            `Hola 💚 Tu pedido de Club BASA va en camino. Puedes seguir tu entrega en vivo aquí: ${links.customerUrl}`,
          )}
          {linkCard(
            'repartidor',
            '🛵 Para el repartidor (GPS)',
            links.courierUrl,
            `Entrega Club BASA 🛵 Abre este enlace y toca “Compartir mi ubicación” para que el cliente siga tu ruta: ${links.courierUrl}`,
          )}
        </div>
      )}
    </main>
  );
}
