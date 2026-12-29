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

  // pb de embed: !2d<lng>!3d<lat> (orden invertido)
  m = decoded.match(new RegExp(`!2d(${NUM})!3d(${NUM})`));
  if (m) return fromPair(m[2], m[1]);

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

const SHORT_HOSTS = new Set(['maps.app.goo.gl', 'goo.gl', 'g.page']);
const GOOGLE_HOSTS = new Set([
  'maps.app.goo.gl',
  'goo.gl',
  'g.page',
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

/**
 * Muchos enlaces cortos de la app de Maps redirigen a una URL final SIN
 * coordenadas, por ejemplo:
 *   /maps/place/<nombre y dirección>/data=!4m2!3m1!1s0x...:0x...
 *   /maps/search/?api=1&query=<nombre>&query_place_id=...
 * De esa URL final se extrae el texto del lugar (y el CID si viene) para
 * pedirle a Google el embed de ese mismo lugar, cuyo HTML sí trae el par
 * [lat,lng] del pin. El HTML normal de Maps no sirve: su staticmap trae un
 * centro genérico (zoom 3-6) que no es el destino.
 */
export function mapsQueryFromFinalUrl(url: string): { query: string; cid: string | null } | null {
  try {
    const u = new URL(url);
    const cidMatch = url.match(/!1s(0x[0-9a-f]+:0x[0-9a-f]+)/i);
    const cid = cidMatch ? cidMatch[1].toLowerCase() : null;

    const place = u.pathname.match(/\/maps\/place\/([^/]+)/);
    if (place) {
      const query = decodeURIComponent(place[1]).replace(/\+/g, ' ').trim();
      if (query) return { query, cid };
    }
    const queryParam =
      u.searchParams.get('query') || u.searchParams.get('q') || u.searchParams.get('destination');
    if (queryParam && queryParam.trim()) return { query: queryParam.trim(), cid };
    const placeId = u.searchParams.get('query_place_id');
    if (placeId) return { query: `place_id:${placeId}`, cid };
    return null;
  } catch {
    return null;
  }
}

/**
 * Variantes de consulta para el embed, de más a menos específica.
 * Probado en vivo: el embed a veces no resuelve el nombre completo con
 * comillas/comas, pero sí la dirección sola (geocodificada por Google).
 */
export function embedQueries(query: string): string[] {
  const clean = (s: string) => s.replace(/["“”]/g, '').replace(/\s+/g, ' ').trim();
  const variants = [query, clean(query.replace(/,/g, ' '))];
  const comma = query.indexOf(',');
  if (comma > 0) {
    variants.push(clean(query.slice(comma + 1))); // solo dirección
    variants.push(clean(query.slice(0, comma))); // solo nombre
  }
  return [...new Set(variants.filter(Boolean))].slice(0, 4);
}

/**
 * Extrae coordenadas del HTML del embed de Google Maps (output=embed).
 * Si se conoce el CID del lugar, exige que el embed sea de ese mismo lugar
 * y toma el [lat,lng] que sigue al CID; sin CID toma el primer par
 * [lat,lng] con decimales suficientes.
 */
export function extractCoordsFromEmbedHtml(html: string, cid?: string | null): LatLng | null {
  if (!html) return null;
  const pair = new RegExp(`\\[(${NUM}),(${NUM})\\]`, 'g');
  if (cid) {
    const idx = html.toLowerCase().indexOf(cid.toLowerCase());
    if (idx === -1) return null;
    const slice = html.slice(idx, idx + 600);
    const m = slice.match(new RegExp(`\\[(${NUM}),(${NUM})\\]`));
    return m ? fromPair(m[1], m[2]) : null;
  }
  let m: RegExpExecArray | null;
  while ((m = pair.exec(html)) !== null) {
    // Exige decimales reales para no confundir otros arreglos numéricos.
    if (!m[1].includes('.') || !m[2].includes('.')) continue;
    const coords = fromPair(m[1], m[2]);
    if (coords) return coords;
  }
  return null;
}

/**
 * Respaldo con el HTML normal de Maps: solo patrones inequívocos.
 * El centro del staticmap solo vale con zoom alto (>=12); con zoom bajo
 * Google pone un centro genérico del país/continente, no el destino.
 */
export function extractCoordsFromMapsHtml(html: string): LatLng | null {
  if (!html) return null;
  let m = html.match(new RegExp(`!3d(${NUM})!4d(${NUM})`));
  if (m) return fromPair(m[1], m[2]);
  m = html.match(/staticmap\?center=(-?\d+(?:\.\d+)?)%2C(-?\d+(?:\.\d+)?)(?:&amp;|&)zoom=(\d+)/);
  if (m && Number(m[3]) >= 12) return fromPair(m[1], m[2]);
  return null;
}
