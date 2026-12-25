export type Spot = { lat: number; lng: number };

const NUM = String.raw`(-?\d{1,3}\.\d+)`;
const PAIR = `${NUM}[,\\s+]+${NUM}`;

/** Solo acepta puntos dentro de México, para no tomar por buena una coordenada ajena al link. */
const inMexico = (lat: number, lng: number) => lat > 14 && lat < 33 && lng > -119 && lng < -86;

function match(text: string, pattern: string): Spot | null {
  const m = text.match(new RegExp(pattern));
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  return inMexico(lat, lng) ? { lat, lng } : null;
}

/** Saca la ubicación de un link de Google Maps o Apple Maps, o de unas coordenadas pegadas. */
export function parseSpot(input: string): Spot | null {
  let text = input.trim();
  try { text = decodeURIComponent(text); } catch {}
  return (
    match(text, `!3d${NUM}!4d${NUM}`) ?? // el pin exacto
    match(text, `[?&](?:q|query|ll|destination|daddr|center|coordinate)=(?:loc:)?${PAIR}`) ??
    match(text, `/(?:search|place|dir)/(?:[^@?]*/)?${PAIR}`) ??
    match(text, `@${NUM},${NUM}`) ??
    match(text, `^\\(?${PAIR}\\)?$`)
  );
}
