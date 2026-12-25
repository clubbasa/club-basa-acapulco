import { NextResponse } from 'next/server';
import { parseSpot } from '@/lib/spot';

// Abre los links cortos de Google Maps para leer a dónde apuntan. No guarda ni registra la ubicación.
const HOSTS = /^(maps\.app\.goo\.gl|goo\.gl|g\.co|maps\.google\.com(\.mx)?|(www\.)?google\.com(\.mx)?|consent\.google\.com)$/;

const fail = () => NextResponse.json({ error: 'sin-ubicacion' }, { status: 422 });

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
      const res = await fetch(url, { redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(6000) });
      const location = res.headers.get('location');
      if (location) {
        next = new URL(location, url).toString();
        const spot = parseSpot(next);
        if (spot) return NextResponse.json(spot);
        continue;
      }
      // Algunos links de negocios no traen coordenadas en la dirección, solo en la página.
      const html = (await res.text()).slice(0, 500_000);
      const found = html.match(/!3d-?\d+\.\d+!4d-?\d+\.\d+/) ?? html.match(/[?&;]center=-?\d+\.\d+(?:%2C|,)-?\d+\.\d+/);
      const spot = found && parseSpot(found[0].replace(/^;/, '&'));
      return spot ? NextResponse.json(spot) : fail();
    }
  } catch {
    return fail();
  }
  return fail();
}
