import { NextResponse } from 'next/server';
import { appendEventIfChanged, isValidPoint, type DeliveryStatus } from '@/lib/delivery-tracking';
import { findByCourierToken } from '@/lib/tracking-server';

export const dynamic = 'force-dynamic';

const ALLOWED: DeliveryStatus[] = ['preparing', 'on_the_way', 'delivered'];

/**
 * El repartidor publica su GPS con su enlace secreto.
 * Solo acepta posición válida y estados de entrega; al marcar Entregado
 * la sesión deja de aceptar ubicación.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      token?: string;
      lat?: number;
      lng?: number;
      accuracy?: number;
      status?: DeliveryStatus;
    };
    const found = await findByCourierToken(body.token || '');
    if (!found) return NextResponse.json({ error: 'Enlace no válido o expirado.' }, { status: 404 });
    if (found.data.status === 'delivered' || found.data.status === 'cancelled') {
      return NextResponse.json({ error: 'Esta entrega ya terminó.' }, { status: 409 });
    }

    const update: Record<string, unknown> = {};
    const now = new Date().toISOString();
    let events = [...found.data.events];

    if (typeof body.lat === 'number' && typeof body.lng === 'number') {
      const point = { lat: body.lat, lng: body.lng };
      if (!isValidPoint(point)) {
        return NextResponse.json({ error: 'Ubicación inválida.' }, { status: 400 });
      }
      update.courier = {
        ...point,
        updatedAt: now,
        ...(typeof body.accuracy === 'number' && Number.isFinite(body.accuracy)
          ? { accuracy: Math.round(body.accuracy) }
          : {}),
      };
      if (found.data.status === 'preparing') {
        update.status = 'on_the_way';
        events = appendEventIfChanged(events, { status: 'on_the_way', at: now, note: 'Tu pedido va en camino' });
      }
    }

    if (body.status && ALLOWED.includes(body.status) && body.status !== found.data.status) {
      update.status = body.status;
      events = appendEventIfChanged(events, {
        status: body.status,
        at: now,
        note:
          body.status === 'delivered'
            ? 'Pedido entregado. ¡Gracias!'
            : body.status === 'on_the_way'
              ? 'Tu pedido va en camino'
              : 'Preparando tu pedido en Club BASA',
      });
    }

    if (Object.keys(update).length === 0) {
      return NextResponse.json({ error: 'Nada que actualizar.' }, { status: 400 });
    }
    update.events = events.slice(-20);
    await found.ref.update(update);
    return NextResponse.json({ ok: true, status: update.status ?? found.data.status });
  } catch (error) {
    console.error('tracking/courier', error);
    return NextResponse.json({ error: 'No se pudo guardar la ubicación.' }, { status: 500 });
  }
}
