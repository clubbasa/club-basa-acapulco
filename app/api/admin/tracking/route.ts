import { NextResponse } from 'next/server';
import { getAdminDb } from '@/lib/firebase-admin';
import { isAuthError, requireAdmin } from '@/lib/admin-auth';
import {
  isOptionalMxWhatsApp,
  isValidPoint,
  normalizeMxWhatsApp,
  CLUB_BASA_ORIGIN,
  type DeliveryStatus,
} from '@/lib/delivery-tracking';
import {
  TRACKING_COLLECTION,
  TRACKING_TTL_MS,
  hashToken,
  newToken,
  toAdminDelivery,
  type TrackingDoc,
} from '@/lib/tracking-server';

export const dynamic = 'force-dynamic';

const NO_STORE = { headers: { 'Cache-Control': 'no-store' } };
const MANUAL_STATUSES: DeliveryStatus[] = ['received', 'preparing', 'on_the_way', 'delivered'];
const STATUS_NOTE: Record<string, string> = {
  received: 'Pedido recibido en Club BASA',
  preparing: 'Preparando tu pedido en Club BASA',
  on_the_way: 'Tu pedido va en camino',
  delivered: 'Pedido entregado. ¡Gracias!',
};

function links(origin: string, customerToken: string, courierToken: string) {
  return {
    customerUrl: `${origin}/rastreo/${customerToken}`,
    courierUrl: `${origin}/repartidor/${courierToken}`,
  };
}

/**
 * Panel admin de entregas GPS. TODAS las acciones verifican sesión y rol
 * admin en el servidor (requireAdmin); ocultar la página no es la seguridad.
 *
 * - GET: lista entregas (sin hashes ni tokens).
 * - POST: crea una entrega y devuelve los enlaces una sola vez.
 * - PATCH: cambia estatus, guarda WhatsApps de coordinación o regenera
 *   enlaces rotando tokens (los anteriores dejan de funcionar).
 */

export async function GET(request: Request) {
  try {
    const admin = await requireAdmin(request);
    if (isAuthError(admin)) return admin;

    const snap = await getAdminDb()
      .collection(TRACKING_COLLECTION)
      .orderBy('createdAt', 'desc')
      .limit(100)
      .get();
    const deliveries = snap.docs.map((doc) =>
      toAdminDelivery(doc.id, doc.data() as TrackingDoc),
    );
    return NextResponse.json({ deliveries }, NO_STORE);
  } catch (error) {
    console.error('admin/tracking/list', error instanceof Error ? error.name : 'error');
    return NextResponse.json({ error: 'No se pudieron cargar las entregas.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin(request);
    if (isAuthError(admin)) return admin;

    const body = (await request.json().catch(() => ({}))) as {
      orderRef?: string;
      destinationLabel?: string;
      destinationLat?: number;
      destinationLng?: number;
      customerWhatsApp?: string;
      courierWhatsApp?: string;
    };

    if (!isOptionalMxWhatsApp(body.customerWhatsApp) || !isOptionalMxWhatsApp(body.courierWhatsApp)) {
      return NextResponse.json(
        { error: 'Revisa los WhatsApp: deben ser números mexicanos de 10 dígitos.' },
        { status: 400 },
      );
    }

    const destination =
      typeof body.destinationLat === 'number' && typeof body.destinationLng === 'number'
        ? { lat: body.destinationLat, lng: body.destinationLng }
        : { lat: CLUB_BASA_ORIGIN.lat, lng: CLUB_BASA_ORIGIN.lng };
    if (!isValidPoint(destination)) {
      return NextResponse.json({ error: 'Coordenadas de destino inválidas.' }, { status: 400 });
    }

    const customerToken = newToken();
    const courierToken = newToken();
    const now = new Date();
    const customerWhatsApp = normalizeMxWhatsApp(body.customerWhatsApp || '');
    const courierWhatsApp = normalizeMxWhatsApp(body.courierWhatsApp || '');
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
      createdBy: admin.uid,
      ...(customerWhatsApp ? { customerWhatsApp } : {}),
      ...(courierWhatsApp ? { courierWhatsApp } : {}),
    };

    const ref = await getAdminDb().collection(TRACKING_COLLECTION).add(doc);
    const origin = new URL(request.url).origin;
    return NextResponse.json(
      { id: ref.id, ...links(origin, customerToken, courierToken), expiresAt: doc.expiresAt },
      NO_STORE,
    );
  } catch (error) {
    console.error('admin/tracking/create', error instanceof Error ? error.name : 'error');
    return NextResponse.json({ error: 'No se pudo crear el rastreo.' }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const admin = await requireAdmin(request);
    if (isAuthError(admin)) return admin;

    const body = (await request.json().catch(() => ({}))) as {
      id?: string;
      action?: 'status' | 'regenerate' | 'phones';
      status?: DeliveryStatus;
      customerWhatsApp?: string;
      courierWhatsApp?: string;
    };
    const id = typeof body.id === 'string' ? body.id.trim() : '';
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) {
      return NextResponse.json({ error: 'Entrega no válida.' }, { status: 400 });
    }

    const ref = getAdminDb().collection(TRACKING_COLLECTION).doc(id);
    const snap = await ref.get();
    if (!snap.exists) {
      return NextResponse.json({ error: 'Entrega no encontrada.' }, { status: 404 });
    }
    const data = snap.data() as TrackingDoc;
    const now = new Date();

    if (body.action === 'phones') {
      if (!isOptionalMxWhatsApp(body.customerWhatsApp) || !isOptionalMxWhatsApp(body.courierWhatsApp)) {
        return NextResponse.json(
          { error: 'Revisa los WhatsApp: deben ser números mexicanos de 10 dígitos.' },
          { status: 400 },
        );
      }
      const customerWhatsApp = normalizeMxWhatsApp(body.customerWhatsApp || '');
      const courierWhatsApp = normalizeMxWhatsApp(body.courierWhatsApp || '');
      await ref.update({
        customerWhatsApp: customerWhatsApp || '',
        courierWhatsApp: courierWhatsApp || '',
      });
      const updated = { ...data, customerWhatsApp: customerWhatsApp || '', courierWhatsApp: courierWhatsApp || '' };
      return NextResponse.json({ delivery: toAdminDelivery(id, updated) }, NO_STORE);
    }

    if (body.action === 'status') {
      if (!body.status || !MANUAL_STATUSES.includes(body.status)) {
        return NextResponse.json({ error: 'Estatus no válido.' }, { status: 400 });
      }
      if (data.status === 'cancelled') {
        return NextResponse.json({ error: 'Esta entrega está cancelada.' }, { status: 409 });
      }
      const events = [...data.events];
      if (body.status !== data.status) {
        events.push({ status: body.status, at: now.toISOString(), note: STATUS_NOTE[body.status] });
      }
      const update: Record<string, unknown> = {
        status: body.status,
        events: events.slice(-20),
      };
      if (body.status === 'delivered') update.deliveredAt = now.toISOString();
      await ref.update(update);
      const updated = { ...data, ...update } as TrackingDoc;
      return NextResponse.json({ delivery: toAdminDelivery(id, updated) }, NO_STORE);
    }

    if (body.action === 'regenerate') {
      if (data.status === 'delivered' || data.status === 'cancelled') {
        return NextResponse.json(
          { error: 'Esta entrega ya terminó; no se regeneran enlaces.' },
          { status: 409 },
        );
      }
      // Rotación de tokens: solo se guarda el hash nuevo, así que el enlace
      // anterior del cliente y del repartidor dejan de funcionar al instante.
      // También se renueva la vigencia a 6 horas desde ahora.
      const customerToken = newToken();
      const courierToken = newToken();
      const expiresAt = new Date(now.getTime() + TRACKING_TTL_MS).toISOString();
      await ref.update({
        customerTokenHash: hashToken(customerToken),
        courierTokenHash: hashToken(courierToken),
        expiresAt,
        linksRegeneratedAt: now.toISOString(),
      });
      const origin = new URL(request.url).origin;
      const updated = { ...data, expiresAt, linksRegeneratedAt: now.toISOString() };
      return NextResponse.json(
        {
          delivery: toAdminDelivery(id, updated),
          ...links(origin, customerToken, courierToken),
          expiresAt,
        },
        NO_STORE,
      );
    }

    return NextResponse.json({ error: 'Acción no válida.' }, { status: 400 });
  } catch (error) {
    console.error('admin/tracking/update', error instanceof Error ? error.name : 'error');
    return NextResponse.json({ error: 'No se pudo actualizar la entrega.' }, { status: 500 });
  }
}
