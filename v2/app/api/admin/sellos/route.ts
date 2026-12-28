import { isAuthError, requireAdmin } from '@/lib/admin-auth';
import { adminDb } from '@/lib/firebase-admin';
import { LealtadError, registrar } from '@/lib/lealtad';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  const admin = await requireAdmin(req);
  if (isAuthError(admin)) return admin;
  const adminUid = admin.uid;
  const b = await req.json().catch(() => null);
  try {
    const r = { uid: String(b?.uid ?? ''), tipo: b?.tipo, six: b?.six, folio: String(b?.folio ?? ''), anula: String(b?.anula ?? ''), cambio: b?.cambio, nota: String(b?.nota ?? '') };
    return Response.json(await registrar(adminDb(), adminUid, r));
  } catch (e) {
    if (e instanceof LealtadError) return Response.json({ error: e.message }, { status: e.status });
    console.error('sellos', e);
    return Response.json({ error: 'No se pudo guardar.' }, { status: 500 });
  }
}
