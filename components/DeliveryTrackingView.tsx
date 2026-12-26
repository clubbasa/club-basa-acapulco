'use client';

import { useMemo } from 'react';
import {
  DELIVERY_STEPS,
  dedupeConsecutiveEvents,
  googleMapsDirectionsUrl,
  type DeliveryPoint,
  type DeliveryTracking,
} from '@/lib/delivery-tracking';

/**
 * Vista de rastreo tipo paquetería (mapa oscuro + ruta + línea de tiempo).
 *
 * No carga tiles de terceros: dibuja un mapa esquemático SVG con la ruta.
 * Para mapa real, sustituir el <svg> por el proveedor de mapas elegido y
 * alimentar `courier` desde el GPS del repartidor o actualización manual.
 */
export default function DeliveryTrackingView({ tracking }: { tracking: DeliveryTracking }) {
  const stepIndex = Math.max(
    0,
    DELIVERY_STEPS.findIndex((s) => s.status === tracking.status),
  );

  const points = useMemo<DeliveryPoint[]>(
    () => tracking.route?.length ? tracking.route : [tracking.origin, tracking.destination],
    [tracking],
  );

  const projected = useMemo(() => project(points), [points]);
  const path = projected.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x} ${p.y}`).join(' ');
  // Sin GPS real no se inventa posición: la moto solo aparece cuando el
  // repartidor comparte ubicación.
  const courier = tracking.courier
    ? project([tracking.origin, tracking.destination, tracking.courier])[2]
    : null;

  return (
    <main style={{ maxWidth: 480, margin: '0 auto', minHeight: '100dvh', background: '#111', color: '#fff', fontFamily: 'system-ui,sans-serif' }}>
      <section aria-label="Mapa de rastreo" style={{ position: 'relative', height: '58dvh', minHeight: 430, background: '#151a19', overflow: 'hidden' }}>
        <svg viewBox="0 0 480 560" style={{ width: '100%', height: '100%', display: 'block' }} role="img" aria-label="Ruta de entrega">
          <rect width="480" height="560" fill="#151a19" />
          <path d="M0 470 Q120 420 210 455 T480 430 V560 H0Z" fill="#12333d" />
          <g stroke="#242c2a" strokeWidth="14" strokeLinecap="round">
            <path d="M-20 120H500" /><path d="M-20 240H500" /><path d="M-20 360H500" />
            <path d="M70-20V500" /><path d="M180-20V500" /><path d="M300-20V500" /><path d="M410-20V500" />
          </g>
          <path d={path} fill="none" stroke="#14b8a6" strokeWidth="7" strokeLinecap="round" strokeDasharray="10 8">
            <animate attributeName="stroke-dashoffset" from="18" to="0" dur="1.2s" repeatCount="indefinite" />
          </path>
          <circle cx={projected[0].x} cy={projected[0].y} r="13" fill="#fff" />
          <circle cx={projected[0].x} cy={projected[0].y} r="7" fill="#f5820b" />
          <g transform={`translate(${projected.at(-1)!.x} ${projected.at(-1)!.y})`}>
            <path d="M0-34c-20 0-34 14-34 32C-34 22 0 46 0 46S34 22 34-2c0-18-14-32-34-32z" fill="#22c55e" />
            <circle cy="-2" r="12" fill="#fff" />
          </g>
          {courier && (
            <g transform={`translate(${courier.x} ${courier.y})`}>
              <rect x="-24" y="-17" width="48" height="34" rx="10" fill="#ef4444" />
              <text y="7" textAnchor="middle" fontSize="22">🛵</text>
            </g>
          )}
        </svg>
        <div style={{ position: 'absolute', top: 76, left: '50%', transform: 'translateX(-50%)', background: 'rgba(28,32,31,.94)', padding: '10px 14px', borderRadius: 12, textAlign: 'center', whiteSpace: 'nowrap' }}>
          <small style={{ display: 'block', color: '#cbd5d1' }}>Actualmente en</small>
          <b style={{ color: '#2dd4bf' }}>{tracking.courier ? (tracking.courier.label ?? 'Ubicación en vivo') : 'Esperando GPS del repartidor'}</b>
        </div>
      </section>

      <section style={{ background: '#161a19', borderRadius: '24px 24px 0 0', marginTop: -22, position: 'relative', padding: '12px 20px 28px' }}>
        <div style={{ width: 46, height: 5, background: '#4b5563', borderRadius: 99, margin: '0 auto 16px' }} />
        <h1 style={{ fontSize: 21, margin: '0 0 6px' }}>
          {tracking.status === 'delivered' ? 'Entregado' : 'Llega hoy'}
          {tracking.etaMinutes != null && tracking.status !== 'delivered' && (
            <span style={{ color: '#2dd4bf' }}> · en {tracking.etaMinutes} min aprox.</span>
          )}
        </h1>
        <div style={{ color: '#9ca3af' }}>Pedido a domicilio · Club BASA Acapulco</div>

        <div style={{ display: 'flex', gap: 6, margin: '18px 0 8px' }}>
          {DELIVERY_STEPS.map((s, i) => (
            <i key={s.status} style={{ height: 6, flex: 1, borderRadius: 99, background: i <= stepIndex ? '#22c55e' : '#374151' }} />
          ))}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 6, textAlign: 'center', fontSize: 11, color: '#9ca3af' }}>
          {DELIVERY_STEPS.map((s, i) => (
            <span key={s.status} style={i === stepIndex ? { color: '#fff', fontWeight: 800 } : undefined}>{s.label}</span>
          ))}
        </div>

        <div style={{ borderTop: '1px solid #2b3230', marginTop: 18, paddingTop: 14, display: 'flex', justifyContent: 'space-between', gap: 12 }}>
          <div>
            <b>Entrega a domicilio</b>
            <div style={{ color: '#9ca3af', fontSize: 14 }}>{tracking.destination.label ?? 'Destino confirmado por WhatsApp'}</div>
            {(tracking.orderSummary || (tracking.amountDue != null && tracking.amountDue > 0)) && (
              <div style={{ color: '#d1d5db', fontSize: 14, marginTop: 4 }}>
                {[tracking.orderSummary,
                  tracking.amountDue != null && tracking.amountDue > 0
                    ? `Resta por pagar $${tracking.amountDue.toLocaleString('es-MX')}`
                    : null].filter(Boolean).join(' · ')}
              </div>
            )}
          </div>
          {tracking.folio && <code style={{ whiteSpace: 'nowrap' }}>{tracking.folio}</code>}
        </div>

        <div>
          {[...dedupeConsecutiveEvents(tracking.events)].reverse().map((event, i) => (
            <div key={`${event.status}-${event.at}`} style={{ display: 'grid', gridTemplateColumns: '74px 22px 1fr', gap: 8, padding: '10px 0' }}>
              <span style={{ color: '#9ca3af', fontSize: 14 }}>
                {new Date(event.at).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' })}
              </span>
              <span style={{ width: 14, height: 14, borderRadius: '50%', marginTop: 3, background: i === 0 ? '#22c55e' : '#374151', boxShadow: i === 0 ? '0 0 0 5px rgba(34,197,94,.2)' : undefined }} />
              <div>
                <b>{DELIVERY_STEPS.find((s) => s.status === event.status)?.label ?? event.status}</b>
                {event.note && <div style={{ color: '#9ca3af', fontSize: 14 }}>{event.note}</div>}
              </div>
            </div>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 16 }}>
          <a href={`https://wa.me/${tracking.whatsapp}?text=${encodeURIComponent(`Hola Club BASA, quiero preguntar por mi entrega${tracking.folio ? ` (${tracking.folio})` : ''}`)}`}
             style={{ textAlign: 'center', textDecoration: 'none', borderRadius: 14, padding: 14, fontWeight: 800, background: '#22c55e', color: '#052e12' }}>
            WhatsApp
          </a>
          <a href={googleMapsDirectionsUrl(tracking.destination, tracking.destinationMapsUrl)}
             target="_blank" rel="noopener noreferrer"
             style={{ textAlign: 'center', textDecoration: 'none', borderRadius: 14, padding: 14, fontWeight: 800, background: '#242b29', color: '#fff' }}>
            📍 Cómo llegar
          </a>
        </div>
      </section>
    </main>
  );
}

function project(points: DeliveryPoint[]) {
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  const minLat = Math.min(...lats), maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs), maxLng = Math.max(...lngs);
  const spanLat = Math.max(maxLat - minLat, 0.01);
  const spanLng = Math.max(maxLng - minLng, 0.01);
  return points.map((p) => ({
    x: 60 + ((p.lng - minLng) / spanLng) * 360,
    y: 470 - ((p.lat - minLat) / spanLat) * 380,
  }));
}
