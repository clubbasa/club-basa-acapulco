import { adminAuth, adminDb } from '@/lib/firebase-admin';
import { CuponError, entorno, miCodigo, misInvitados } from '@/lib/cupones';

export const runtime = 'nodejs';

export async function GET(req: Request) {
  const token = req.headers.get('authorization')?.replace(/^Bearer /, '') ?? '';
  const uid = await adminAuth().verifyIdToken(token).then((t) => t.uid, () => null);
  if (!uid) return Response.json({ error: 'Entra a tu cuenta.' }, { status: 401 });
  try {
    const db = adminDb(), e = entorno();
    const codigo = await miCodigo(db, e, uid);
    return Response.json({ codigo, invitados: await misInvitados(db, e, uid), ...e });
  } catch (e) {
    if (e instanceof CuponError) return Response.json({ error: e.message }, { status: e.status });
    console.error('mi codigo', e);
    return Response.json({ error: 'No pudimos cargar tu código.' }, { status: 500 });
  }
}
