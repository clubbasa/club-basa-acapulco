import { createHash, randomBytes, timingSafeEqual } from 'crypto';
import { adminDb } from '@/lib/firebase-admin';
import {
  CLUB_BASA_ORIGIN,
  dedupeConsecutiveEvents,
  etaMinutes,
  publicFolio,
  publicOrderSummary,
  type DeliveryStatus,
  type DeliveryTracking,
} from '@/lib/delivery-tracking';

/**
 * Rastreo GPS en vivo (solo servidor).
 *
 * - Los enlaces del cliente y del repartidor llevan tokens aleatorios de
 *   32 bytes; en Firestore solo se guarda su SHA-256, nunca el token.
 * - La colección `deliveryTracking` no tiene reglas de cliente: todo pasa
 *   por estas rutas API con Admin SDK (mismo patrón que /api/orders/create).
 * - La sesión expira 6 horas después de la entrega programada (o de crearla) y al marcar Entregado deja de aceptar GPS.
 */

export const TRACKING_COLLECTION = 'deliveryTracking';
export const TRACKING_TTL_MS = 6 * 60 * 60 * 1000;
const MAX_ADVANCE_MS = 7 * 24 * 60 * 60 * 1000;

/** Vence 6 horas después de la entrega programada; sin fecha (o ya pasada), 6 horas desde ahora. */
export function expiryFor(now: Date, deliveryAt?: string): string {
  const at = Date.parse(deliveryAt || '');
  const base = Number.isFinite(at) && at > now.getTime() && at - now.getTime() <= MAX_ADVANCE_MS ? at : now.getTime();
  return new Date(base + TRACKING_TTL_MS).toISOString();
}

export type TrackingDoc = {
  orderRef: string;
  status: DeliveryStatus;
  customerTokenHash: string;
  courierTokenHash: string;
  destination: { lat: number; lng: number; label?: string };
  courier?: { lat: number; lng: number; updatedAt: string; accuracy?: number };
  events: { status: DeliveryStatus; at: string; note?: string }[];
  createdAt: string;
  expiresAt: string;
  createdBy: string;
  /**
   * WhatsApp de coordinación (52 + 10 dígitos). SOLO para el panel admin:
   * nunca se incluyen en toPublicTracking ni en la vista del repartidor.
   */
  customerWhatsApp?: string;
  courierWhatsApp?: string;
  /** Datos de coordinación SOLO admin (flujo repartidor en dos tiempos). */
  customerName?: string;
  deliveryTime?: string;
  /** Fecha y hora programada (ISO); de aquí sale el vencimiento. */
  deliveryAt?: string;
  amountDue?: number;
  /** Enlace original de Google Maps del destino pegado por el admin. */
  destinationMapsUrl?: string;
  deliveredAt?: string;
  linksRegeneratedAt?: string;
};

export function newToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

async function findByHash(field: 'customerTokenHash' | 'courierTokenHash', token: string) {
  if (!token || token.length < 20 || token.length > 200) return null;
  const hash = hashToken(token);
  const snap = await adminDb()
    .collection(TRACKING_COLLECTION)
    .where(field, '==', hash)
    .limit(1)
    .get();
  if (snap.empty) return null;
  const doc = snap.docs[0];
  const data = doc.data() as TrackingDoc;
  if (!safeEqual(data[field], hash)) return null;
  if (Date.now() > Date.parse(data.expiresAt)) return null;
  return { id: doc.id, ref: doc.ref, data };
}

export const findByCustomerToken = (token: string) => findByHash('customerTokenHash', token);
export const findByCourierToken = (token: string) => findByHash('courierTokenHash', token);

/** Lo único que ve el cliente: sin teléfono, sin nombre, sin tokens. */
export function toPublicTracking(data: TrackingDoc, id?: string): DeliveryTracking {
  const courier = data.courier
    ? { lat: data.courier.lat, lng: data.courier.lng, updatedAt: data.courier.updatedAt, label: 'Ubicación en vivo' }
    : undefined;
  return {
    orderId: publicFolio(id) || 'Pedido Club BASA',
    status: data.status,
    origin: CLUB_BASA_ORIGIN,
    destination: data.destination,
    courier,
    etaMinutes:
      courier && data.status === 'on_the_way'
        ? etaMinutes(courier, data.destination)
        : undefined,
    events: dedupeConsecutiveEvents(data.events),
    whatsapp: '527445887237',
    destinationMapsUrl: data.destinationMapsUrl,
    folio: publicFolio(id),
    orderSummary: publicOrderSummary(data.orderRef, data.customerName),
    ...(typeof data.amountDue === 'number' && data.amountDue > 0
      ? { amountDue: data.amountDue }
      : {}),
  };
}

/**
 * Vista de una entrega para el panel admin.
 * Nunca incluye hashes de tokens, tokens ni createdBy: los enlaces no se
 * pueden recuperar (solo hay hash), se regeneran rotando los tokens.
 */
export function toAdminDelivery(id: string, data: TrackingDoc) {
  const expired = Date.now() > Date.parse(data.expiresAt) && data.status !== 'delivered';
  return {
    id,
    orderRef: data.orderRef,
    status: data.status,
    destinationLabel: data.destination.label || '',
    destinationLat: data.destination.lat,
    destinationLng: data.destination.lng,
    destinationMapsUrl: data.destinationMapsUrl || '',
    customerName: data.customerName || '',
    deliveryTime: data.deliveryTime || '',
    amountDue: typeof data.amountDue === 'number' ? data.amountDue : null,
    customerWhatsApp: data.customerWhatsApp || '',
    courierWhatsApp: data.courierWhatsApp || '',
    createdAt: data.createdAt,
    expiresAt: data.expiresAt,
    expired,
    courierUpdatedAt: data.courier?.updatedAt || null,
    deliveredAt:
      data.deliveredAt ||
      data.events.filter((e) => e.status === 'delivered').at(-1)?.at ||
      null,
    linksRegeneratedAt: data.linksRegeneratedAt || null,
  };
}
