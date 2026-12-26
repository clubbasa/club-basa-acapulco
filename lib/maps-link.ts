/**
 * Extrae coordenadas de enlaces de Google Maps.
 * Solo parseo local: no hace peticiones de red.
 * Los enlaces cortos (maps.app.goo.gl) se resuelven en el servidor
 * (app/api/admin/maps-link) validando dominios de Google.
 */

export type LatLng = { lat: number; lng: number };

const NUM = '-?\\d{1,3}(?:\\.\\d+)?';

function valid(lat: number, lng: number): LatLng | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  if (lat === 0 && lng === 0) return null;
  return { lat, lng };
}

function fromPair(a: string, b: string): LatLng | null {
  return valid(Number(a), Number(b));
}

/** Busca coordenadas en cualquier texto/enlace de Google Maps. */
export function extractMapsCoords(text: string): LatLng | null {
  if (!text) return null;
  const raw = text.trim();
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }

  // !3d<lat>!4d<lng> (pin exacto del lugar; va primero por precisión)
  let m = decoded.match(new RegExp(`!3d(${NUM})!4d(${NUM})`));
  if (m) return fromPair(m[1], m[2]);

  // Parámetros q=, ll=, center=, destination=, daddr=, query=
  m = decoded.match(
    new RegExp(`[?&](?:q|ll|center|destination|daddr|query)=(${NUM})[,+ ]+(${NUM})`),
  );
  if (m) return fromPair(m[1], m[2]);

  // /@lat,lng,zoom  y  /place/.../@lat,lng
  m = decoded.match(new RegExp(`@(${NUM}),(${NUM})(?:,|/|$)`));
  if (m) return fromPair(m[1], m[2]);

  // Texto suelto "lat, lng"
  m = decoded.match(new RegExp(`^(${NUM})\\s*,\\s*(${NUM})$`));
  if (m) return fromPair(m[1], m[2]);

  return null;
}

const SHORT_HOSTS = new Set(['maps.app.goo.gl', 'goo.gl']);
const GOOGLE_HOSTS = new Set([
  'maps.app.goo.gl',
  'goo.gl',
  'maps.google.com',
  'www.google.com',
  'google.com',
]);

/** Extrae la primera URL http(s) de un texto pegado (puede traer texto extra). */
export function firstUrl(text: string): string | null {
  const m = text.match(/https?:\/\/[^\s<>"']+/i);
  return m ? m[0].replace(/[),.]+$/, '') : null;
}

export function isShortMapsUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return (
      u.protocol === 'https:' &&
      SHORT_HOSTS.has(u.hostname.toLowerCase()) &&
      (u.hostname !== 'goo.gl' || u.pathname.startsWith('/maps'))
    );
  } catch {
    return false;
  }
}

/** Host permitido para resolver redirecciones: solo dominios de Google Maps. */
export function isAllowedMapsHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (GOOGLE_HOSTS.has(host)) return true;
  // google.com.mx, www.google.com.mx, maps.google.co.uk, etc.
  return /^(www\.|maps\.)?google\.[a-z]{2,3}(\.[a-z]{2})?$/.test(host);
}

export function formatCoords({ lat, lng }: LatLng): string {
  return `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
}
