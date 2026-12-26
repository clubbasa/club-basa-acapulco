import { NextResponse } from 'next/server';
import { findByCustomerToken, toPublicTracking } from '@/lib/tracking-server';

export const dynamic = 'force-dynamic';

/** Lectura pública con enlace secreto del cliente. Sin datos personales. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  try {
    const { token } = await params;
    const found = await findByCustomerToken(token);
    if (!found) {
      return NextResponse.json({ error: 'Rastreo no encontrado o expirado.' }, { status: 404 });
    }
    return NextResponse.json(
      { tracking: toPublicTracking(found.data, found.id) },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    console.error('tracking/read', error);
    return NextResponse.json({ error: 'No se pudo leer el rastreo.' }, { status: 500 });
  }
}
