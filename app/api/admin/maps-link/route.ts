import { NextResponse } from 'next/server';
import { getAdminAuth, getAdminDb } from '@/lib/firebase-admin';
import {
  embedQueries,
  extractCoordsFromEmbedHtml,
  extractCoordsFromMapsHtml,
  extractMapsCoords,
  firstUrl,
  isAllowedMapsHost,
  isShortMapsUrl,
  mapsQueryFromFinalUrl,
  type LatLng,
} from '@/lib/maps-link';

export const dynamic = 'force-dynamic';

const UA = 'Mozilla/5.0 (compatible; ClubBASA-Admin/1.0)';
const HEADERS = { 'User-Agent': UA, 'Accept-Language': 'es-MX,es;q=0.9' };
const FAIL_MSG =
  'No pude obtener las coordenadas de ese enlace de Google Maps. Abre el enlace en Maps, mantén presionado el pin y copia las coordenadas, o escríbelas abajo (lat, lng).';

/** Lee el cuerpo con límite de bytes para no cargar respuestas enormes. */
async function readBounded(res: Response, maxBytes: number): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      total += value.byteLength;
      if (total >= maxBytes) {
        await reader.cancel().catch(() => {});
        break;
      }
    }
  }
  const buf = new Uint8Array(Math.min(total, maxBytes));
  let offset = 0;
  for (const chunk of chunks) {
    if (offset >= buf.length) break;
    buf.set(chunk.subarray(0, buf.length - offset), offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(buf);
}

/**
 * Sigue redirecciones solo en hosts de Google permitidos (anti-SSRF).
 * Devuelve la URL final y, si la respuesta final trae cuerpo útil, su HTML.
 */
async function followGoogle(start: string, maxHops = 6): Promise<{ finalUrl: string; html: string } | null> {
  let current = start;
  for (let hop = 0; hop <= maxHops; hop += 1) {
    const parsed = new URL(current);
    if (parsed.protocol !== 'https:' || !isAllowedMapsHost(parsed.hostname)) return null;
    const res = await fetch(current, {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(8000),
      headers: HEADERS,
    }).catch(() => null);
    if (!res) return null;
    const location = res.headers.get('location');
    if (!location) {
      const html = res.ok ? await readBounded(res, 600_000).catch(() => '') : '';
      return { finalUrl: current, html };
    }
    await res.body?.cancel().catch(() => {});
    // Con algunos User-Agent, Maps responde intent:// con la URL web en
    // S.browser_fallback_url; se usa esa como siguiente salto.
    if (location.startsWith('intent://')) {
      const fallback = location.match(/S\.browser_fallback_url=([^;]+)/);
      if (!fallback) return null;
      current = decodeURIComponent(fallback[1]);
    } else {
      current = new URL(location, current).toString();
    }
    const coords = extractMapsCoords(current);
    if (coords) return { finalUrl: current, html: '' };
  }
  return { finalUrl: current, html: '' };
}

/**
 * Resuelve un enlace corto de Google Maps (maps.app.goo.gl / goo.gl/maps)
 * y devuelve las coordenadas del destino.
 * Solo admin. Seguridad anti-SSRF:
 * - Solo se sigue la redirección si cada salto es https y el host es de Google.
 * - Máximo 6 saltos, timeout corto y cuerpo con límite de bytes.
 * - No se guarda nada ni se registran enlaces en logs.
 *
 * Ojo: la URL final de muchos enlaces cortos NO trae coordenadas (solo el
 * nombre/dirección y el CID del lugar). En ese caso se pide el embed de
 * Google de ese mismo lugar (output=embed), cuyo HTML trae el [lat,lng]
 * del pin; si hay CID, se exige que el embed sea de ese mismo lugar.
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

    const followed = await followGoogle(url);
    if (!followed) {
      return NextResponse.json(
        { error: 'No se pudo abrir el enlace de Google Maps. Revisa tu conexión e intenta de nuevo.' },
        { status: 502 },
      );
    }

    let coords: LatLng | null = extractMapsCoords(followed.finalUrl);

    if (!coords) {
      const target = mapsQueryFromFinalUrl(followed.finalUrl);
      if (target) {
        for (const query of embedQueries(target.query)) {
          const embedUrl = `https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed`;
          const embed = await followGoogle(embedUrl).catch(() => null);
          if (!embed) continue;
          coords = extractMapsCoords(embed.finalUrl);
          if (!coords && target.cid) coords = extractCoordsFromEmbedHtml(embed.html, target.cid);
          // Sin CID en el embed (p. ej. dirección geocodificada por Google),
          // se acepta el par [lat,lng] solo si la consulta trae número de
          // calle/dirección, para no aceptar un lugar homónimo cualquiera.
          if (!coords && /\d/.test(query)) coords = extractCoordsFromEmbedHtml(embed.html, null);
          if (coords) break;
        }
      }
    }

    if (!coords && followed.html) coords = extractCoordsFromMapsHtml(followed.html);

    if (coords) return NextResponse.json(coords);
    return NextResponse.json({ error: FAIL_MSG }, { status: 422 });
  } catch (error) {
    console.error('admin/maps-link', error instanceof Error ? error.name : 'error');
    return NextResponse.json({ error: 'No se pudo resolver el enlace de Google Maps.' }, { status: 500 });
  }
}
