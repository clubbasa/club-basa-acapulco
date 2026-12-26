'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import DeliveryTrackingView from '@/components/DeliveryTrackingView';
import { CLUB_BASA_ORIGIN, type DeliveryTracking } from '@/lib/delivery-tracking';

/**
 * Rastreo del cliente: consulta la API cada 5 s.
 * `/rastreo/demo` muestra una simulación marcada PRUEBA para revisar el
 * diseño sin datos reales; cualquier otro token lee el GPS real.
 */
export default function RastreoPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token || '';
  const [tracking, setTracking] = useState<DeliveryTracking | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return;
    if (token === 'demo') {
      const start = Date.now();
      const tick = () => {
        const t = Math.min(1, ((Date.now() - start) % 60000) / 60000);
        const dest = { lat: 16.862, lng: -99.882, label: 'Destino de PRUEBA' };
        setTracking({
          orderId: 'PRUEBA',
          status: 'on_the_way',
          origin: CLUB_BASA_ORIGIN,
          destination: dest,
          courier: {
            lat: CLUB_BASA_ORIGIN.lat + (dest.lat - CLUB_BASA_ORIGIN.lat) * t,
            lng: CLUB_BASA_ORIGIN.lng + (dest.lng - CLUB_BASA_ORIGIN.lng) * t,
            updatedAt: new Date().toISOString(),
            label: 'PRUEBA · ubicación simulada',
          },
          etaMinutes: Math.max(1, Math.round(12 * (1 - t))),
          events: [
            { status: 'preparing', at: new Date(start).toISOString(), note: 'Preparando tu pedido en Club BASA' },
            { status: 'on_the_way', at: new Date(start + 1000).toISOString(), note: 'Tu pedido va en camino (PRUEBA)' },
          ],
          whatsapp: '527445887237',
        });
      };
      tick();
      const id = setInterval(tick, 2000);
      return () => clearInterval(id);
    }

    let alive = true;
    const load = async () => {
      try {
        const res = await fetch(`/api/tracking/${encodeURIComponent(token)}`, { cache: 'no-store' });
        const data = await res.json().catch(() => ({}));
        if (!alive) return;
        if (!res.ok) setError(data.error || 'Rastreo no encontrado o expirado.');
        else {
          setTracking(data.tracking);
          setError('');
        }
      } catch {
        if (alive) setError('Sin conexión. Reintentando…');
      }
    };
    load();
    const id = setInterval(load, 5000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [token]);

  if (tracking) return <DeliveryTrackingView tracking={tracking} />;
  return (
    <main style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', background: '#111', color: '#fff', fontFamily: 'system-ui,sans-serif', padding: 24, textAlign: 'center' }}>
      <div>
        <div style={{ fontSize: 44 }}>🛵</div>
        <h1 style={{ fontSize: 20 }}>{error || 'Cargando tu entrega…'}</h1>
        <p style={{ color: '#9ca3af' }}>
          {error
            ? 'Pide tu enlace nuevo por WhatsApp al 744 588 7237.'
            : 'Estamos ubicando tu pedido.'}
        </p>
      </div>
    </main>
  );
}
