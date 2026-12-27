import { NextResponse } from 'next/server';
import { isAuthError, requireAdmin } from '@/lib/admin-auth';

export const dynamic = 'force-dynamic';

/** ¿La sesión es de un administrador? Mismo criterio que el rastreo (admins/{uid}). */
export async function GET(request: Request) {
  const admin = await requireAdmin(request);
  return isAuthError(admin) ? admin : NextResponse.json({ ok: true });
}
