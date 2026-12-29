import { economicoAt, horariosAt } from '@/lib/envios';
// Datos del club tomados del tablero «Datos Club» y de la ficha de Google Maps (dic 2026).
export const WA = '527445887237';
export const PHONE_LABEL = '744 588 7237';
export const ADDRESS = 'Av. Cuauhtémoc 322, Col. La Garita, 39650 Acapulco, Gro.';
export const REFERENCE = 'Fachada verde, a un lado del Oxxo, frente a la iglesia.';
export const COORDS = { lat: 16.8751181, lng: -99.8679229 };
export const MAPS_URL = `https://www.google.com/maps/dir/?api=1&destination=${COORDS.lat},${COORDS.lng}`;
export const WAZE_URL = `https://waze.com/ul?ll=${COORDS.lat},${COORDS.lng}&navigate=yes`;
export const REVIEW_URL = 'https://g.page/r/Cc_rntaDCl5tEAE/review';
export const ROUTE_FEE = 30;
export const COURIER_NOTICE_MIN = 120;
// Pedidos a domicilio de noche (minutos desde medianoche). Cambia solo estas tres horas.
export const NOCHE_DESDE = 1200; // 8:00 p.m.
export const NOCHE_HASTA = 480; // 8:00 a.m.: a esta hora se empieza a confirmar
export const PRIMERA_TRAS_NOCHE = 600; // 10:00 a.m.: primera entrega para quien pidió de noche
// Anticipación mínima para recoger en el club: los panquecitos se hacen al momento.
export const PICKUP_NOTICE_MIN = 60;
// Primera hora para recoger (8:00 a.m.), aunque el club abra antes.
export const PICKUP_FIRST_MIN = 480;

export const waLink = (text: string) => `https://wa.me/${WA}?text=${encodeURIComponent(text)}`;

export type Method = 'recoger' | 'ruta' | 'domicilio';

export const METHODS: { id: Method; title: string; short: string; detail: string; price: string }[] = [
  { id: 'recoger', title: 'Recoger en el club', short: 'En el club', detail: 'Abrimos de lunes a sábado de 7:00 a.m. a 1:00 p.m. y de 7:00 a 9:00 p.m., y domingo de 8:00 a.m. a 1:00 p.m. (domingo por la tarde cerrado). De lunes a sábado, de 1:00 a 7:00 p.m., solo entregamos pedidos ya confirmados.', price: 'Sin costo' },
  { id: 'ruta', title: 'Punto de entrega', short: 'En un punto', detail: 'Vips La Diana, Gran Plaza y Las Anclas de lunes a viernes. La Y y Plaza La Cima de lunes a sábado. Agenda un día antes, o mínimo 2 horas antes con confirmación.', price: `$${ROUTE_FEE}` },
  { id: 'domicilio', title: 'A domicilio', short: 'A domicilio', detail: 'Todo Acapulco: $60 hasta Costera 125 y $80 después de Costera 125. Punto de entrega en ruta: $30. Pide 2 horas antes; confirmamos tu zona por WhatsApp.', price: 'Desde $60' },
];

// `start` es desde cuándo ya no se puede pedir para hoy; `weekdays` limita el punto a lunes a viernes; los demás van de lunes a sábado.
export const ROUTE_STOPS: { id: string; name: string; time: string; start: number; weekdays?: boolean }[] = [
  { id: 'lay', name: 'La Y', time: '8:30 a 8:45 a.m.', start: 510 },
  { id: 'cima', name: 'Plaza La Cima', time: '9:10 a 9:30 a.m.', start: 550 },
  { id: 'diana', name: 'Vips de La Diana', time: '10:00 a 10:10 a.m.', start: 600, weekdays: true },
  { id: 'plaza', name: 'Gran Plaza (por Starbucks)', time: '10:25 a 10:35 a.m.', start: 625, weekdays: true },
  { id: 'anclas', name: 'Las Anclas (Farmacia del Ahorro)', time: '10:50 a 11:00 a.m.', start: 650, weekdays: true },
];

// Minutos desde medianoche. Índice 0 = domingo.
type Range = [number, number];
const WEEK: Range[] = [[420, 780], [1140, 1260]];
export const OPEN_HOURS: Range[][] = [[[480, 780]], WEEK, WEEK, WEEK, WEEK, WEEK, WEEK];

/** De lunes a sábado, entre los dos turnos, no hay atención: solo queda una persona para entregar pedidos confirmados. */
export const soloEntrega = (date: string, t: number) => {
  const [manana, tarde] = OPEN_HOURS[new Date(`${date}T12:00:00Z`).getUTCDay()];
  return !!tarde && t >= manana[1] && t < tarde[0];
};

export type Now = { date: string; day: number; minutes: number };

export function acapulcoNow(d = new Date()): Now {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((p) => [p.type, p.value]));
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  return { date, day: new Date(`${date}T12:00:00Z`).getUTCDay(), minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

export function clock(minutes: number) {
  const h = Math.floor(minutes / 60), m = minutes % 60;
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'a.m.' : 'p.m.'}`;
}

export function openStatus(now: Now) {
  const current = OPEN_HOURS[now.day].find(([a, b]) => now.minutes >= a && now.minutes < b);
  if (current) return { open: true, text: `Abierto ahora, cierra a las ${clock(current[1])}` };
  const later = OPEN_HOURS[now.day].find(([a]) => a > now.minutes);
  if (later) return { open: false, text: `Cerrado, abre hoy a las ${clock(later[0])}` };
  return { open: false, text: `Cerrado, abre mañana a las ${clock(OPEN_HOURS[(now.day + 1) % 7][0][0])}` };
}

export function avisoNocturno(now: Now) {
  const madrugada = now.minutes < NOCHE_HASTA;
  if (!madrugada && now.minutes < NOCHE_DESDE) return null;
  return `Estás pidiendo fuera de horario. La primera entrega a domicilio es ${madrugada ? 'hoy' : 'mañana'} a partir de las ${clock(PRIMERA_TRAS_NOCHE)} y te confirmamos por WhatsApp desde las ${clock(NOCHE_HASTA)}`;
}

// Horas disponibles (cada 30 minutos) para un método en un día.
function slots(method: Method, day: number, earliest: number, far: boolean): number[] {
  if (method === 'ruta') return [];
  const [from, to] = method === 'recoger' ? (day === 0 ? [480, 780] : [420, 1260]) : [480, 1200];
  const out: number[] = [];
  for (let t = from; t <= to; t += 30) if (t >= earliest && (method === 'recoger' || horariosAt(t) || (!far && economicoAt(day, t)))) out.push(t);
  return out;
}

export type DayOption = { date: string; label: string; times: number[]; stops: string[] };

export function availableDays(method: Method, now: Now, far = false): DayOption[] {
  const out: DayOption[] = [];
  const base = Date.parse(`${now.date}T12:00:00Z`);
  for (let i = 0; i < 8 && out.length < 6; i++) {
    const d = new Date(base + i * 86400000);
    const day = d.getUTCDay();
    const earliest = i === 0 ? now.minutes + (method === 'recoger' ? PICKUP_NOTICE_MIN : COURIER_NOTICE_MIN) : 0;
    // De noche, la primera entrega a domicilio (hoy si es madrugada, mañana si es noche) se recorre.
    const trasNoche = method === 'domicilio' && ((i === 0 && now.minutes < NOCHE_HASTA) || (i === 1 && now.minutes >= NOCHE_DESDE));
    const desde = method === 'recoger' ? Math.max(earliest, PICKUP_FIRST_MIN) : trasNoche ? Math.max(earliest, PRIMERA_TRAS_NOCHE) : earliest;
    const times = slots(method, day, desde, far);
    const stops = method === 'ruta' ? ROUTE_STOPS.filter((s) => day !== 0 && (!s.weekdays || day <= 5) && s.start >= earliest).map((s) => s.id) : [];
    if (!times.length && !stops.length) continue;
    const name = new Intl.DateTimeFormat('es-MX', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(d);
    out.push({ date: d.toISOString().slice(0, 10), label: i === 0 ? 'Hoy' : i === 1 ? 'Mañana' : name, times, stops });
  }
  return out;
}
