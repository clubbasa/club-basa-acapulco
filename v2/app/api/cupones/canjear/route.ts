import { adminDb } from '@/lib/firebase-admin';
import { CuponError, canjear, entorno } from '@/lib/cupones';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  const origin = req.headers.get('origin');
  if (!origin || new URL(origin).host !== req.headers.get('host')) return Response.json({ error: 'No permitido.' }, { status: 403 });
  const b = await req.json().catch(() => null);
  try {
    const e = entorno();
    const r = await canjear(adminDb(), e, { codigo: String(b?.codigo ?? ''), nombre: String(b?.nombre ?? ''), whatsapp: String(b?.whatsapp ?? '') });
    return Response.json({ ...r, ...e });
  } catch (e) {
    if (e instanceof CuponError) return Response.json({ error: e.message }, { status: e.status });
    console.error('cupon', e);
    return Response.json({ error: 'No pudimos revisar tu cupón. Intenta de nuevo.' }, { status: 500 });
  }
}
