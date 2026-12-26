import { createHash, randomBytes, timingSafeEqual } from 'crypto';
import { getAdminDb } from '@/lib/firebase-admin';
import {
  CLUB_BASA_ORIGIN,
  etaMinutes,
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
 * - La sesión expira a las 6 horas y al marcar Entregado deja de aceptar GPS.
 */

export const TRACKING_COLLECTION = 'deliveryTracking';
export const TRACKING_TTL_MS = 6 * 60 * 60 * 1000;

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
  const snap = await getAdminDb()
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
export function toPublicTracking(data: TrackingDoc): DeliveryTracking {
  const courier = data.courier
    ? { lat: data.courier.lat, lng: data.courier.lng, updatedAt: data.courier.updatedAt, label: 'Ubicación en vivo' }
    : undefined;
  return {
    orderId: data.orderRef,
    status: data.status,
    origin: CLUB_BASA_ORIGIN,
    destination: data.destination,
    courier,
    etaMinutes:
      courier && data.status === 'on_the_way'
        ? etaMinutes(courier, data.destination)
        : undefined,
    events: data.events,
    whatsapp: '527445887237',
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
