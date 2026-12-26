// Opciones de entrega restauradas de la versión anterior de
// menu.club-basa.com (video de Luigi, 26 dic 2026): en el club sin costo,
// en un punto de la ruta fija $30 y a domicilio por cotizar. Las zonas
// $60/$80 ya publicadas son solo referencia; el costo a domicilio nunca se
// suma al total sin cotización confirmada.

export type DeliveryMethod = 'club' | 'punto' | 'domicilio';

export type DeliverySelection = {
  method: DeliveryMethod;
  /** Fecha elegida en formato YYYY-MM-DD (input date), opcional. */
  day?: string;
  /** Hora elegida en formato HH:MM (input time), opcional. */
  time?: string;
};

export const DELIVERY_OPTIONS: {
  id: DeliveryMethod;
  label: string;
  detail: string;
  /** Costo fijo que sí suma al total; null = se cotiza, no suma. */
  fee: number | null;
}[] = [
  { id: 'club', label: 'En el club', detail: 'Sin costo', fee: 0 },
  { id: 'punto', label: 'En un punto', detail: 'Ruta fija · $30', fee: 30 },
  { id: 'domicilio', label: 'A domicilio', detail: 'Se cotiza', fee: null },
];

export function deliveryFee(method: DeliveryMethod): number | null {
  return DELIVERY_OPTIONS.find((option) => option.id === method)?.fee ?? null;
}

export function isDeliveryMethod(value: unknown): value is DeliveryMethod {
  return value === 'club' || value === 'punto' || value === 'domicilio';
}

/** "Recoger en el club", "Entrega en un punto de la ruta" o "Entrega a domicilio". */
export function deliveryLabel(method: DeliveryMethod): string {
  if (method === 'club') return 'Recoger en el club';
  if (method === 'punto') return 'Entrega en un punto de la ruta';
  return 'Entrega a domicilio';
}

/** Formatea la fecha del input (YYYY-MM-DD) como "sábado 27 de diciembre". */
export function formatDeliveryDay(day?: string): string | undefined {
  if (!day) return undefined;
  const date = new Date(`${day}T12:00:00`);
  if (Number.isNaN(date.getTime())) return undefined;
  return new Intl.DateTimeFormat('es-MX', { weekday: 'long', day: 'numeric', month: 'long' }).format(date);
}

/** Formatea la hora del input (HH:MM) como "9:00 a. m.". */
export function formatDeliveryTime(time?: string): string | undefined {
  if (!time) return undefined;
  const [hours, minutes] = time.split(':').map(Number);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return undefined;
  const date = new Date(2026, 0, 1, hours, minutes);
  return new Intl.DateTimeFormat('es-MX', { hour: 'numeric', minute: '2-digit' }).format(date);
}
