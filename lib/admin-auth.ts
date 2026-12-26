import { NextResponse } from 'next/server';
import { getAdminAuth, getAdminDb } from '@/lib/firebase-admin';

/**
 * Verificación de administrador EN EL SERVIDOR para rutas /api/admin/*.
 *
 * No basta con ocultar la página en el cliente: cada ruta admin debe llamar
 * a requireAdmin() antes de leer o escribir datos. Se verifica el ID token
 * de Firebase y que exista admins/{uid} con enabled === true (mismo criterio
 * que las reglas de Firestore).
 *
 * Devuelve { uid } si es admin, o una NextResponse de error lista para
 * regresar (401 sin sesión/token inválido, 403 sesión sin rol admin).
 */
export async function requireAdmin(
  request: Request,
): Promise<{ uid: string } | NextResponse> {
  const authorization = request.headers.get('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
  if (!token) {
    return NextResponse.json({ error: 'No autenticado.' }, { status: 401 });
  }

  let uid: string;
  try {
    const decoded = await getAdminAuth().verifyIdToken(token);
    uid = decoded.uid;
  } catch {
    // Token inválido, expirado o revocado: nunca se registra el token.
    return NextResponse.json({ error: 'Sesión no válida. Inicia sesión de nuevo.' }, { status: 401 });
  }

  const adminDoc = await getAdminDb().collection('admins').doc(uid).get();
  if (!adminDoc.exists || adminDoc.data()?.enabled !== true) {
    return NextResponse.json(
      { error: 'No tienes permisos de administrador.' },
      { status: 403 },
    );
  }
  return { uid };
}

export function isAuthError(
  result: { uid: string } | NextResponse,
): result is NextResponse {
  return result instanceof NextResponse;
}
