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
  /** Enlace original de Google Maps del destino, si el admin lo pegó. */
  destinationMapsUrl?: string;
  /** Folio corto público de la entrega (nunca texto de prueba). */
  folio?: string;
  /** Contenido del pedido para el cliente, sin nombre ni teléfono. */
  orderSummary?: string;
  /** Resta por pagar en pesos, solo si el admin la registró. */
  amountDue?: number;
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

/**
 * Normaliza un WhatsApp mexicano a formato internacional wa.me: 52 + 10 dígitos.
 * Acepta "744 123 4567", "+52 744 123 4567" y el viejo "521...".
 * Devuelve null si está vacío o no es un número MX válido de 10 dígitos.
 */
export function normalizeMxWhatsApp(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  let digits = input.replace(/\D/g, '');
  if (digits.startsWith('521') && digits.length === 13) digits = digits.slice(3);
  else if (digits.startsWith('52') && digits.length === 12) digits = digits.slice(2);
  if (digits.length !== 10) return null;
  // Los números MX de 10 dígitos no empiezan con 0 ni 1.
  if (digits[0] === '0' || digits[0] === '1') return null;
  return `52${digits}`;
}

/**
 * Extrae un teléfono MX de 10 dígitos desde texto libre: un contacto de la
 * libreta («+52 744 123 4567»), texto pegado con nombre («Gloria 744-123-4567»)
 * o el viejo formato 521. Si el candidato trae dígitos de más, se toman los
 * últimos 10. Devuelve null si no hay un número MX válido.
 */
export function extractMxPhone10(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const candidates = input.match(/\+?\d[\d\s().-]{6,}\d/g) || [];
  for (const candidate of candidates) {
    let digits = candidate.replace(/\D/g, '');
    // Número internacional explícito de otro país (+1, +34…): no es WhatsApp MX.
    if (candidate.trimStart().startsWith('+') && !digits.startsWith('52')) continue;
    if (digits.startsWith('521') && digits.length >= 13) digits = digits.slice(3);
    else if (digits.startsWith('52') && digits.length >= 12) digits = digits.slice(2);
    if (digits.length > 10) digits = digits.slice(-10);
    if (digits.length === 10 && digits[0] !== '0' && digits[0] !== '1') return digits;
  }
  return null;
}

/**
 * Tope del campo visible: solo dígitos y máximo 10, para que nunca entre un
 * dígito de más. Si lo escrito/pegado trae +52 o 521, se normaliza primero y
 * quedan los 10 dígitos MX; un dígito extra al teclear simplemente no entra.
 */
export function capMxPhoneInput(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (
    (digits.startsWith('521') && digits.length >= 13) ||
    (digits.startsWith('52') && digits.length >= 12)
  ) {
    return extractMxPhone10(raw) || digits.slice(0, 10);
  }
  return digits.slice(0, 10);
}

/** Campo opcional válido: vacío o exactamente 10 dígitos MX. */
export function isMxPhone10OrEmpty(value: string): boolean {
  return value === '' || (value.length === 10 && extractMxPhone10(value) === value);
}

/** true si el campo viene vacío (opcional) o es un WhatsApp MX válido. */
export function isOptionalMxWhatsApp(input: unknown): boolean {
  if (input === undefined || input === null) return true;
  if (typeof input === 'string' && input.trim() === '') return true;
  return normalizeMxWhatsApp(input) !== null;
}

/** Enlace wa.me a un número concreto, o selector de contacto si no hay número. */
export function whatsappHref(phone: string | null | undefined, message: string): string {
  const normalized = normalizeMxWhatsApp(phone || '');
  const text = encodeURIComponent(message);
  return normalized
    ? `https://wa.me/${normalized}?text=${text}`
    : `https://api.whatsapp.com/send?text=${text}`;
}

export const STATUS_LABEL: Record<DeliveryStatus, string> = {
  received: 'Recibido',
  preparing: 'Preparando',
  on_the_way: 'En camino',
  delivered: 'Entregado',
  cancelled: 'Cancelado',
};

/** Mensaje listo para coordinar con el cliente según el estatus. */
export function customerWhatsAppMessage(args: {
  orderRef: string;
  status: DeliveryStatus;
  customerUrl?: string;
}): string {
  const link = args.customerUrl ? `\nSigue tu entrega en vivo aquí: ${args.customerUrl}` : '';
  switch (args.status) {
    case 'received':
      return `Hola 💚 Recibimos tu pedido de Club BASA (${args.orderRef}). Te avisamos cuando salga.${link}`;
    case 'preparing':
      return `Hola 💚 Tu pedido de Club BASA (${args.orderRef}) se está preparando. Te avisamos cuando vaya en camino.${link}`;
    case 'on_the_way':
      return `Hola 💚 Tu pedido de Club BASA (${args.orderRef}) va en camino 🛵${link}`;
    case 'delivered':
      return `Hola 💚 Tu pedido de Club BASA (${args.orderRef}) ya fue entregado. ¡Gracias por tu compra!`;
    default:
      return `Hola 💚 Te escribimos de Club BASA por tu pedido (${args.orderRef}).${link}`;
  }
}

/** Mensaje listo para coordinar con el repartidor. */
export function courierWhatsAppMessage(args: {
  orderRef: string;
  destinationLabel?: string;
  courierUrl?: string;
}): string {
  const destino = args.destinationLabel ? `\nDestino: ${args.destinationLabel}` : '';
  const link = args.courierUrl
    ? `\nAbre este enlace y toca “Compartir mi ubicación” para que el cliente siga tu ruta: ${args.courierUrl}`
    : '\nAbre tu enlace de repartidor y toca “Compartir mi ubicación”.';
  return `Hola Amigo 🛵 Entrega Club BASA. Pedido: ${args.orderRef}${destino}${link}`;
}

/**
 * Enlace «Cómo llegar» de Google Maps: el enlace original que pegó el admin
 * si existe y es de Google; si no, ruta a las coordenadas del destino.
 */
export function googleMapsDirectionsUrl(
  destination: DeliveryPoint,
  mapsUrl?: string | null,
): string {
  const original = (mapsUrl || '').trim();
  if (isGoogleMapsUrl(original)) return original;
  return `https://www.google.com/maps/dir/?api=1&destination=${destination.lat},${destination.lng}`;
}

/** true solo para enlaces https de Google Maps (no cualquier URL pegada). */
export function isGoogleMapsUrl(value: unknown): value is string {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:') return false;
    const host = url.hostname.toLowerCase();
    return (
      host === 'maps.app.goo.gl' ||
      host === 'goo.gl' ||
      host === 'maps.google.com' ||
      ((host === 'google.com' || host === 'www.google.com') &&
        url.pathname.startsWith('/maps'))
    );
  } catch {
    return false;
  }
}

/**
 * Tiempo 1 del flujo repartidor: cotizar la entrega ANTES del anticipo.
 * Solo lleva destino (enlace Maps), hora y pedido: nunca nombre ni
 * teléfono del cliente.
 */
export function courierQuoteMessage(args: {
  orderRef: string;
  destinationLabel?: string;
  mapsUrl: string;
  deliveryTime?: string;
}): string {
  const hora = args.deliveryTime?.trim() ? ` a las ${args.deliveryTime.trim()}` : '';
  const destino = args.destinationLabel?.trim() ? ` (${args.destinationLabel.trim()})` : '';
  return (
    `Hola Amigo, ¿puedes entregar aquí${hora}?${destino}\n${args.mapsUrl}\n` +
    `Es ${args.orderRef} de Club BASA. ¿Cuánto cobras por la entrega?`
  );
}

/**
 * Tiempo 2 del flujo repartidor: confirmar la entrega cuando el cliente ya
 * transfirió el anticipo. Recién aquí van nombre y teléfono del cliente,
 * para que el repartidor se comunique directo por llamada o WhatsApp.
 */
export function courierConfirmMessage(args: {
  orderRef: string;
  customerName?: string;
  customerPhone10?: string;
  deliveryTime?: string;
  destinationLabel?: string;
  mapsUrl: string;
  amountDue?: number | null;
  courierUrl?: string;
}): string {
  const lines = ['Hola Amigo, entrega confirmada 🛵'];
  if (args.customerName?.trim()) lines.push(`Cliente: ${args.customerName.trim()}`);
  if (args.customerPhone10?.trim()) lines.push(`Teléfono: ${args.customerPhone10.trim()}`);
  if (args.deliveryTime?.trim()) lines.push(`Hora: ${args.deliveryTime.trim()}`);
  const destino = args.destinationLabel?.trim() ? `Destino: ${args.destinationLabel.trim()}\n` : '';
  lines.push(`${destino}${args.mapsUrl}`);
  lines.push(`Pedido: ${args.orderRef}`);
  if (typeof args.amountDue === 'number' && Number.isFinite(args.amountDue) && args.amountDue > 0) {
    lines.push(`Resta por pagar: $${args.amountDue.toLocaleString('es-MX')}`);
  }
  if (args.courierUrl) {
    lines.push(
      `Tu enlace para compartir tu ubicación: ${args.courierUrl}\n` +
      'Ábrelo y toca “Compartir mi ubicación” para que el cliente siga tu ruta.',
    );
  }
  return lines.join('\n');
}

/** Quita estados duplicados consecutivos del historial (datos viejos incluidos). */
export function dedupeConsecutiveEvents(events: DeliveryEvent[]): DeliveryEvent[] {
  const out: DeliveryEvent[] = [];
  for (const event of events || []) {
    if (out.length && out[out.length - 1].status === event.status) continue;
    out.push(event);
  }
  return out;
}

/** Agrega un evento solo si cambia el estado respecto al último registrado. */
export function appendEventIfChanged(
  events: DeliveryEvent[],
  event: DeliveryEvent,
): DeliveryEvent[] {
  const clean = dedupeConsecutiveEvents(events || []);
  if (clean.length && clean[clean.length - 1].status === event.status) return clean;
  return [...clean, event];
}

const TEST_REF = /^(test|prueba|demo)\b/i;

/**
 * Contenido del pedido visible para el cliente. Nunca devuelve texto de
 * prueba («Test 2»), el genérico ni el nombre del cliente si venía en la
 * referencia admin (ej. «Six surtido · Gloria» -> «Six surtido»).
 */
export function publicOrderSummary(
  orderRef: unknown,
  customerName?: string | null,
): string | undefined {
  if (typeof orderRef !== 'string') return undefined;
  let value = orderRef.trim();
  if (!value || TEST_REF.test(value) || value === 'Pedido Club BASA') return undefined;
  const name = (customerName || '').trim();
  if (name) {
    value = value.split(name).join(' ');
  }
  value = value
    .replace(/\s*[·|,-]\s*$/g, '')
    .replace(/^\s*[·|,-]\s*/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (!value || TEST_REF.test(value)) return undefined;
  return value.slice(0, 80);
}

/** Folio corto público desde el id interno; vacío si no hay id real. */
export function publicFolio(id: unknown): string | undefined {
  if (typeof id !== 'string') return undefined;
  const clean = id.replace(/[^A-Za-z0-9]/g, '');
  if (clean.length < 4) return undefined;
  return `Folio ${clean.slice(0, 6).toUpperCase()}`;
}
