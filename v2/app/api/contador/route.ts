import { createHash } from 'node:crypto';
import { dias, hoy } from '@/lib/stats';

export const runtime = 'nodejs';
// Huella de la clave del enlace privado; la clave no está en el código.
const HUELLA = '7ba8e10acb5b09abbf9d3d35212b87d07e8a8d424e9ff54e50669ea9b8492c0e';

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const huella = createHash('sha256').update(String(body?.clave ?? '')).digest('hex');
  if (huella !== HUELLA) return Response.json({ error: 'sin-acceso' }, { status: 401 });
  try {
    const snap = await dias().get();
    const lista = snap.docs.map((d) => ({ fecha: d.id, ...d.data() })).sort((a, b) => b.fecha.localeCompare(a.fecha));
    return Response.json({ hoy: hoy(), dias: lista }, { headers: { 'cache-control': 'no-store' } });
  } catch (e) {
    console.error('contador', e);
    return Response.json({ error: 'base' }, { status: 500 });
  }
}
