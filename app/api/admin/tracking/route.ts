import { NextResponse } from 'next/server';
import { getAdminAuth, getAdminDb } from '@/lib/firebase-admin';
import { isValidPoint, CLUB_BASA_ORIGIN } from '@/lib/delivery-tracking';
import {
  TRACKING_COLLECTION,
  TRACKING_TTL_MS,
  hashToken,
  newToken,
  type TrackingDoc,
} from '@/lib/tracking-server';

export const dynamic = 'force-dynamic';

/**
 * Crea una sesión de rastreo GPS para un pedido a domicilio.
 * Solo admin (mismo patrón que /api/admin/r2-image-upload).
 * Devuelve los dos enlaces una sola vez: cliente y repartidor.
 */
export async function POST(request: Request) {
  try {
    const authorization = request.headers.get('authorization') || '';
    const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
    if (!token) return NextResponse.json({ error: 'No autenticado.' }, { status: 401 });

    const decoded = await getAdminAuth().verifyIdToken(token);
    const adminDoc = await getAdminDb().collection('admins').doc(decoded.uid).get();
    if (!adminDoc.exists || adminDoc.data()?.enabled !== true) {
      return NextResponse.json({ error: 'No tienes permisos de administrador.' }, { status: 403 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      orderRef?: string;
      destinationLabel?: string;
      destinationLat?: number;
      destinationLng?: number;
    };

    const destination =
      typeof body.destinationLat === 'number' && typeof body.destinationLng === 'number'
        ? { lat: body.destinationLat, lng: body.destinationLng }
        : // Sin coordenadas del cliente, el pin queda en el club y la vista
          // sigue al repartidor; nunca se inventa una dirección.
          { lat: CLUB_BASA_ORIGIN.lat, lng: CLUB_BASA_ORIGIN.lng };
    if (!isValidPoint(destination)) {
      return NextResponse.json({ error: 'Coordenadas de destino inválidas.' }, { status: 400 });
    }

    const customerToken = newToken();
    const courierToken = newToken();
    const now = new Date();
    const doc: TrackingDoc = {
      orderRef: (body.orderRef || '').trim().slice(0, 40) || 'Pedido Club BASA',
      status: 'preparing',
      customerTokenHash: hashToken(customerToken),
      courierTokenHash: hashToken(courierToken),
      destination: {
        ...destination,
        label: (body.destinationLabel || 'Destino confirmado por WhatsApp').trim().slice(0, 120),
      },
      events: [{ status: 'preparing', at: now.toISOString(), note: 'Preparando tu pedido en Club BASA' }],
      createdAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + TRACKING_TTL_MS).toISOString(),
      createdBy: decoded.uid,
    };

    await getAdminDb().collection(TRACKING_COLLECTION).add(doc);

    const origin = new URL(request.url).origin;
    return NextResponse.json({
      customerUrl: `${origin}/rastreo/${customerToken}`,
      courierUrl: `${origin}/repartidor/${courierToken}`,
      expiresAt: doc.expiresAt,
    });
  } catch (error) {
    console.error('admin/tracking', error);
    return NextResponse.json({ error: 'No se pudo crear el rastreo.' }, { status: 500 });
  }
}
