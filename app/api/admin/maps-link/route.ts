import { NextResponse } from 'next/server';
import { getAdminAuth, getAdminDb } from '@/lib/firebase-admin';
import { extractMapsCoords, firstUrl, isAllowedMapsHost, isShortMapsUrl } from '@/lib/maps-link';

export const dynamic = 'force-dynamic';

/**
 * Resuelve un enlace corto de Google Maps (maps.app.goo.gl / goo.gl/maps)
 * y devuelve las coordenadas del destino.
 * Solo admin. Seguridad anti-SSRF:
 * - Solo se sigue la redirección si cada salto es https y el host es de Google.
 * - Máximo 5 saltos, timeout corto, sin leer el cuerpo de la respuesta.
 * - No se guarda nada ni se registran enlaces en logs.
 */
export async function POST(request: Request) {
  try {
    const authorization = request.headers.get('authorization') || '';
    const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
    if (!token) return NextResponse.json({ error: 'No autenticado.' }, { status: 401 });

    const decoded = await getAdminAuth().verifyIdToken(token);
    const adminDoc = await getAdminDb().collection('admins').doc(decoded.uid).get();
    if (!adminDoc.exists || adminDoc.data()?.enabled !== true) {
      return NextResponse.json({ error: 'No tienes permisos de administrador.' }, { status: 403 });
    }

    const body = (await request.json().catch(() => ({}))) as { url?: string };
    const url = firstUrl(typeof body.url === 'string' ? body.url.slice(0, 2000) : '');
    if (!url || !isShortMapsUrl(url)) {
      return NextResponse.json(
        { error: 'Ese enlace no es un enlace corto de Google Maps.' },
        { status: 400 },
      );
    }

    let current = url;
    for (let hop = 0; hop < 5; hop += 1) {
      const coords = extractMapsCoords(current);
      if (coords) return NextResponse.json(coords);

      const parsed = new URL(current);
      if (parsed.protocol !== 'https:' || !isAllowedMapsHost(parsed.hostname)) {
        return NextResponse.json(
          { error: 'El enlace llevó a un sitio que no es de Google Maps.' },
          { status: 400 },
        );
      }

      const res = await fetch(current, {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(6000),
        headers: { 'User-Agent': 'ClubBASA-Admin/1.0' },
      }).catch(() => null);
      if (!res) {
        return NextResponse.json(
          { error: 'No se pudo abrir el enlace de Google Maps. Revisa tu conexión e intenta de nuevo.' },
          { status: 502 },
        );
      }
      // No necesitamos el cuerpo; solo el destino de la redirección.
      await res.body?.cancel().catch(() => {});

      const location = res.headers.get('location');
      if (!location) break;
      current = new URL(location, current).toString();
    }

    const coords = extractMapsCoords(current);
    if (coords) return NextResponse.json(coords);

    return NextResponse.json(
      { error: 'No encontré coordenadas en ese enlace. Pega el enlace completo de Google Maps o escribe lat, lng.' },
      { status: 422 },
    );
  } catch (error) {
    console.error('admin/maps-link', error instanceof Error ? error.name : 'error');
    return NextResponse.json({ error: 'No se pudo resolver el enlace de Google Maps.' }, { status: 500 });
  }
}
