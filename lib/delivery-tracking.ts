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
  return `Entrega Club BASA 🛵 Pedido: ${args.orderRef}${destino}${link}`;
}
