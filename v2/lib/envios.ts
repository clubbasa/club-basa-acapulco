// Repartidores y tarifas de envío a domicilio. Para poner o cambiar precios, edita solo TARIFAS.
import { COORDS } from '@/lib/club';

export type CarrierId = 'club' | 'chihua' | 'ideo';

/** Cada tramo: hasta cuántos km del club y cuánto cuesta, de menor a mayor. Vacío = se cotiza por WhatsApp. */
export const TARIFAS: Record<CarrierId, { hastaKm: number; precio: number; hasta?: number }[]> = {
  // Reparto propio (definido por Luigi): solo hasta 4.7 km; más lejos, solo ruta directa y preguntando.
  club: [
    { hastaKm: 2, precio: 30 },
    { hastaKm: 4.7, precio: 50 },
  ],
  // Estimado con cotizaciones de Chihua desde La Garita (mar a dic 2026), distancia en línea recta.
  chihua: [
    // Cerca del club cobra de 60 a 80 según tráfico y acceso (dato de Luigi, p. ej. Plaza La Cima).
    { hastaKm: 2, precio: 60, hasta: 80 },
    { hastaKm: 4.7, precio: 80 },
    { hastaKm: 6, precio: 100 },
    { hastaKm: 8, precio: 140 },
    { hastaKm: 10, precio: 160 },
    { hastaKm: 13, precio: 180 },
    { hastaKm: 17, precio: 200 },
  ],
  ideo: [], // usa la tabla de Chihua (ver shippingPrice)
};

// Horas en minutos desde medianoche; días con 0 = domingo.
export const CARRIERS: { id: CarrierId; name: string; hours: string; note: string }[] = [
  { id: 'club', name: 'Envío económico', hours: 'Lun, mié y vie: 8:00 a.m. a 6:00 p.m.\nMar, jue y sáb: 8:00 a.m. a 1:00 p.m.', note: 'Para zonas cercanas, según disponibilidad.' },
  { id: 'chihua', name: 'Envío con más horarios', hours: 'Hasta las 8:00 p.m., según disponibilidad.', note: 'Puede haber cargo extra de $20 si se entrega en la calle o si hay que esperar más de 10 minutos.' },
];

/** Horario del envío económico según el día (0 = domingo), en minutos desde medianoche. */
export const economicoAt = (day: number, t: number) => day !== 0 && t >= 480 && t <= (day % 2 ? 1080 : 780);
/** Horario del envío con más horarios, todos los días. */
export const horariosAt = (t: number) => t >= 600 && t <= 1200;

/** Distancia en línea recta desde el club. */
export function kmFromClub(lat: number, lng: number) {
  const rad = Math.PI / 180;
  const a = Math.sin(((lat - COORDS.lat) * rad) / 2) ** 2 + Math.cos(lat * rad) * Math.cos(COORDS.lat * rad) * Math.sin(((lng - COORDS.lng) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
}

/** Precio del envío, o null si hay que cotizarlo. */
export function shippingPrice(id: CarrierId, km: number | null) {
  if (km === null) return null;
  // Ideo Mercado suele cobrar menos que Chihua: su tabla sirve de tope.
  return TARIFAS[id === 'ideo' ? 'chihua' : id].find((t) => km <= t.hastaKm)?.precio ?? null;
}

/** Tope del rango cuando el costo varía (solo Chihua cerca del club), o null. */
export function shippingCeiling(id: CarrierId, km: number | null) {
  if (km === null) return null;
  return TARIFAS[id].find((t) => km <= t.hastaKm)?.hasta ?? null;
}

/** El costo tal como lo ve el cliente en la calculadora; también va en su mensaje de WhatsApp. */
export function priceLabel(id: CarrierId, km: number | null): string {
  const price = shippingPrice(id, km);
  const ceiling = shippingCeiling(id, km);
  if (id === 'club' && km !== null && price === null) return 'Consultar';
  if (price === null) return 'Por cotizar';
  if (id === 'ideo') return `Hasta aprox. $${price}`;
  return ceiling ? `$${price} a $${ceiling}` : `Aprox. $${price}`;
}
