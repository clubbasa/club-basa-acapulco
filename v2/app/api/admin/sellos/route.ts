import { adminAuth, adminDb } from '@/lib/firebase-admin';
import { LealtadError, registrar } from '@/lib/lealtad';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  const header = req.headers.get('authorization') ?? '';
  if (!header.startsWith('Bearer ')) return Response.json({ error: 'No autenticado.' }, { status: 401 });
  let adminUid: string;
  try {
    adminUid = (await adminAuth().verifyIdToken(header.slice(7), true)).uid;
  } catch {
    return Response.json({ error: 'No autenticado.' }, { status: 401 });
  }
  const b = await req.json().catch(() => null);
  try {
    const r = { uid: String(b?.uid ?? ''), tipo: b?.tipo, six: b?.six, folio: String(b?.folio ?? '') };
    return Response.json(await registrar(adminDb(), adminUid, r));
  } catch (e) {
    if (e instanceof LealtadError) return Response.json({ error: e.message }, { status: e.status });
    console.error('sellos', e);
    return Response.json({ error: 'No se pudo guardar.' }, { status: 500 });
  }
}
