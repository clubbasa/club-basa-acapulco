import { adminDb } from '@/lib/firebase-admin';
import { cuponVigente, entorno } from '@/lib/cupones';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  const origin = req.headers.get('origin');
  if (!origin || new URL(origin).host !== req.headers.get('host')) return Response.json({ error: 'No permitido.' }, { status: 403 });
  const b = await req.json().catch(() => null);
  try {
    const vigente = await cuponVigente(adminDb(), entorno(), { codigo: String(b?.codigo ?? ''), whatsapp: String(b?.whatsapp ?? '') });
    return Response.json({ vigente }, { headers: { 'cache-control': 'no-store' } });
  } catch (e) {
    console.error('cupon estado', e);
    return Response.json({ error: 'No pudimos revisar tu cupón.' }, { status: 500 });
  }
}
