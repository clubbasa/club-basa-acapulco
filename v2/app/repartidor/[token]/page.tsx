'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useParams } from 'next/navigation';

/**
 * Pantalla del repartidor: comparte GPS en vivo con su enlace secreto.
 * La ubicación solo se envía mientras esta pantalla está abierta y el
 * repartidor tocó "Compartir mi ubicación". Al entregar, se detiene.
 */
export default function RepartidorPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token || '';
  const [sharing, setSharing] = useState(false);
  const [status, setStatus] = useState('Listo para salir');
  const [lastSent, setLastSent] = useState('');
  const [error, setError] = useState('');
  const watchId = useRef<number | null>(null);
  const lastPost = useRef(0);

  const post = async (payload: Record<string, unknown>) => {
    const res = await fetch('/api/tracking/courier', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, ...payload }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'No se pudo enviar.');
    return data;
  };

  const stop = () => {
    if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    setSharing(false);
  };

  useEffect(() => stop, []);

  const start = () => {
    setError('');
    if (!('geolocation' in navigator)) {
      setError('Este teléfono no permite compartir ubicación desde el navegador.');
      return;
    }
    setSharing(true);
    setStatus('Compartiendo ubicación en vivo…');
    watchId.current = navigator.geolocation.watchPosition(
      async (pos) => {
        const now = Date.now();
        if (now - lastPost.current < 5000) return;
        lastPost.current = now;
        try {
          await post({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
            status: 'on_the_way',
          });
          setLastSent(new Date().toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit', second: '2-digit' }));
          setError('');
        } catch (e) {
          setError(e instanceof Error ? e.message : 'No se pudo enviar la ubicación.');
        }
      },
      (err) => {
        setError(
          err.code === err.PERMISSION_DENIED
            ? 'Permite la ubicación para que el cliente vea tu avance.'
            : 'No se pudo obtener tu ubicación. Revisa el GPS.',
        );
        stop();
        setStatus('Listo para salir');
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );
  };

  const delivered = async () => {
    try {
      await post({ status: 'delivered' });
      stop();
      setStatus('Entregado ✅ Ya no compartes ubicación.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo marcar entregado.');
    }
  };

  const btn: CSSProperties = {
    width: '100%', border: 0, borderRadius: 16, padding: 18,
    fontSize: 18, fontWeight: 800, cursor: 'pointer',
  };

  return (
    <main style={{ maxWidth: 480, margin: '0 auto', minHeight: '100dvh', background: '#111', color: '#fff', fontFamily: 'system-ui,sans-serif', padding: 24 }}>
      <div style={{ fontSize: 52, textAlign: 'center', marginTop: 32 }}>🛵</div>
      <h1 style={{ textAlign: 'center', fontSize: 24 }}>Entrega Club BASA</h1>
      <p style={{ textAlign: 'center', color: '#9ca3af' }}>
        El cliente verá tu avance en vivo solo mientras compartas ubicación.
      </p>
      <div style={{ background: '#1c2220', borderRadius: 16, padding: 16, margin: '20px 0', textAlign: 'center' }}>
        <b>{status}</b>
        {lastSent && <div style={{ color: '#2dd4bf', marginTop: 6 }}>Última ubicación enviada: {lastSent}</div>}
        {error && <div style={{ color: '#fca5a5', marginTop: 6 }}>{error}</div>}
      </div>
      {!sharing ? (
        <button style={{ ...btn, background: '#22c55e', color: '#052e12' }} onClick={start}>
          Compartir mi ubicación
        </button>
      ) : (
        <button style={{ ...btn, background: '#374151', color: '#fff' }} onClick={() => { stop(); setStatus('Ubicación pausada'); }}>
          Pausar ubicación
        </button>
      )}
      <button style={{ ...btn, background: '#f5820b', color: '#1a0e00', marginTop: 12 }} onClick={delivered}>
        Marcar entregado
      </button>
      <p style={{ color: '#6b7280', fontSize: 13, textAlign: 'center', marginTop: 18 }}>
        Mantén esta pantalla abierta durante la entrega. El enlace vence unas horas después de la entrega.
      </p>
    </main>
  );
}
