import { NextResponse } from 'next/server';
import { parseSpot } from '@/lib/spot';

// Abre los links cortos de Google Maps para leer a dónde apuntan. No guarda ni registra la ubicación.
const HOSTS = /^(maps\.app\.goo\.gl|goo\.gl|g\.co|maps\.google\.com(\.mx)?|(www\.)?google\.com(\.mx)?|consent\.google\.com)$/;

const fail = () => NextResponse.json({ error: 'sin-ubicacion' }, { status: 422 });

async function fromPlace(ftid: string) {
  const card = await fetch(`https://www.google.com/maps/preview/place?authuser=0&hl=es&gl=mx&q=lugar&pb=!1m1!1s${ftid}`, { redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(6000) });
  const point = (await card.text()).match(/\[null,null,(-?\d+\.\d+),(-?\d+\.\d+)\]/);
  const spot = point && parseSpot(`${point[1]},${point[2]}`);
  return spot ? NextResponse.json(spot) : fail();
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  let next: string = typeof body?.url === 'string' ? body.url.slice(0, 2000) : '';
  try {
    for (let hop = 0; hop < 6; hop++) {
      const url = new URL(next);
      // Solo se visitan direcciones de Google, también en cada redirección.
      if (url.protocol !== 'https:' || url.port || !HOSTS.test(url.hostname)) return fail();
      const skip = url.hostname === 'consent.google.com' ? url.searchParams.get('continue') : null;
      if (skip) { next = skip; continue; }
      // Los links de negocios no traen coordenadas, solo el identificador de la ficha: con él se pide el punto.
      // No se lee el mapa de la página, porque Google lo centra donde está el servidor y no en el lugar.
      const ftid = url.searchParams.get('ftid') ?? url.pathname.match(/!1s(0x[0-9a-f]+:0x[0-9a-f]+)/i)?.[1];
      if (ftid && /^0x[0-9a-f]+:0x[0-9a-f]+$/i.test(ftid)) return await fromPlace(ftid);
      const res = await fetch(url, { redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(6000) });
      const location = res.headers.get('location');
      if (!location) return fail();
      next = new URL(location, url).toString();
      const spot = parseSpot(next);
      if (spot) return NextResponse.json(spot);
    }
  } catch {
    return fail();
  }
  return fail();
}
