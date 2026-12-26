export type DeliveryStatus = 'received' | 'preparing' | 'on_the_way' | 'delivered' | 'cancelled';

export type DeliveryPoint = { lat: number; lng: number; label?: string };

export type DeliveryEvent = {
  status: DeliveryStatus;
  at: string; // ISO date
  note?: string;
};

export type DeliveryTracking = {
  orderId: string;
  status: DeliveryStatus;
  /** Club BASA: Av. Cuauhtémoc 322, Col. La Garita, Acapulco. */
  origin: DeliveryPoint;
  destination: DeliveryPoint;
  /** Última posición reportada por el repartidor. Sin esto, no hay GPS real. */
  courier?: DeliveryPoint & { updatedAt: string };
  /** Ruta codificada o lista de puntos; si falta, se dibuja línea origen-destino. */
  route?: DeliveryPoint[];
  etaMinutes?: number;
  events: DeliveryEvent[];
  whatsapp: string;
};

export const CLUB_BASA_ORIGIN: DeliveryPoint = {
  lat: 16.875169,
  lng: -99.867914,
  label: 'Club BASA · Av. Cuauhtémoc 322, La Garita',
};

export const DELIVERY_STEPS: { status: DeliveryStatus; label: string }[] = [
  { status: 'received', label: 'Recibido' },
  { status: 'preparing', label: 'Preparando' },
  { status: 'on_the_way', label: 'En camino' },
  { status: 'delivered', label: 'Entregado' },
];

/** Distancia recta en km (para ETA aproximado, no ruta vial). */
export function distanceKm(a: DeliveryPoint, b: DeliveryPoint): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/** ETA aproximado en moto urbana (~22 km/h promedio con semáforos). */
export function etaMinutes(from: DeliveryPoint, to: DeliveryPoint): number {
  return Math.max(1, Math.round((distanceKm(from, to) / 22) * 60));
}

export function isValidPoint(p: unknown): p is DeliveryPoint {
  if (!p || typeof p !== 'object') return false;
  const { lat, lng } = p as DeliveryPoint;
  return (
    typeof lat === 'number' && typeof lng === 'number' &&
    Number.isFinite(lat) && Number.isFinite(lng) &&
    lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
  );
}
