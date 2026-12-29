import { isAuthError, requireAdmin } from '@/lib/admin-auth';
import { adminDb } from '@/lib/firebase-admin';
import { CuponError, entorno, listar, resolver } from '@/lib/cupones';
import { LealtadError } from '@/lib/lealtad';

export const runtime = 'nodejs';

export async function GET(req: Request) {
  const admin = await requireAdmin(req);
  if (isAuthError(admin)) return admin;
  const e = entorno();
  return Response.json({ cupones: await listar(adminDb(), e), ...e });
}

export async function POST(req: Request) {
  const admin = await requireAdmin(req);
  if (isAuthError(admin)) return admin;
  const b = await req.json().catch(() => null);
  try {
    await resolver(adminDb(), entorno(), admin.uid, String(b?.id ?? ''), b?.accion, b?.sixPagados, b?.pagoAntesDeVencer);
    return Response.json({ ok: true });
  } catch (e) {
    if (e instanceof CuponError || e instanceof LealtadError) return Response.json({ error: e.message }, { status: e.status });
    console.error('cupones', e);
    return Response.json({ error: 'No se pudo guardar.' }, { status: 500 });
  }
}
