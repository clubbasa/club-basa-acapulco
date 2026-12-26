'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from '@/lib/firebase-auth';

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
  const [coords, setCoords] = useState('');
  const [links, setLinks] = useState<{ customerUrl: string; courierUrl: string } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => onAuthStateChanged(auth, setUser), []);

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

  const input: CSSProperties = {
    width: '100%', padding: 14, borderRadius: 12, border: '1px solid #374151',
    background: '#1c2220', color: '#fff', fontSize: 16, marginBottom: 12,
  };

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
          No hay sesión. Entra primero en <a href="/login" style={{ color: '#2dd4bf' }}>/login</a> y regresa aquí.
        </p>
      )}
      <label>Pedido (ej. Six surtido · Gloria)</label>
      <input style={input} value={orderRef} onChange={(e) => setOrderRef(e.target.value)} placeholder="Pedido Club BASA" />
      <label>Destino visible para el cliente</label>
      <input style={input} value={destinationLabel} onChange={(e) => setDestinationLabel(e.target.value)} placeholder="Hotel Real Bananas" />
      <label>Coordenadas del destino (opcional: lat, lng)</label>
      <input style={input} value={coords} onChange={(e) => setCoords(e.target.value)} placeholder="16.8620, -99.8820" inputMode="decimal" />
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
          <div style={{ background: '#1c2220', borderRadius: 14, padding: 14 }}>
            <b>📲 Para el cliente (WhatsApp)</b>
            <div style={{ wordBreak: 'break-all', color: '#2dd4bf', marginTop: 6 }}>{links.customerUrl}</div>
          </div>
          <div style={{ background: '#1c2220', borderRadius: 14, padding: 14 }}>
            <b>🛵 Para el repartidor (GPS)</b>
            <div style={{ wordBreak: 'break-all', color: '#2dd4bf', marginTop: 6 }}>{links.courierUrl}</div>
          </div>
        </div>
      )}
    </main>
  );
}
