import { NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebase-admin';
import { isAuthError, requireAdmin } from '@/lib/admin-auth';
import {
  appendEventIfChanged,
  isGoogleMapsUrl,
  isOptionalMxWhatsApp,
  isValidPoint,
  normalizeMxWhatsApp,
  type DeliveryStatus,
} from '@/lib/delivery-tracking';
import {
  TRACKING_COLLECTION,
  expiryFor,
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

type CoordinationDetails = {
  customerName?: string;
  deliveryTime?: string;
  amountDue?: number | null;
  destinationMapsUrl?: string;
};

/** Limpia/valida los datos de coordinación; devuelve error legible o campos. */
function cleanDetails(body: CoordinationDetails): { error: string } | Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (body.customerName !== undefined) {
    if (typeof body.customerName !== 'string') return { error: 'Nombre del cliente no válido.' };
    out.customerName = body.customerName.trim().slice(0, 80);
  }
  if (body.deliveryTime !== undefined) {
    if (typeof body.deliveryTime !== 'string') return { error: 'Hora de entrega no válida.' };
    out.deliveryTime = body.deliveryTime.trim().slice(0, 40);
  }
  if (body.amountDue !== undefined) {
    if (body.amountDue === null) out.amountDue = null;
    else if (
      typeof body.amountDue !== 'number' || !Number.isFinite(body.amountDue) ||
      body.amountDue < 0 || body.amountDue > 100000
    ) return { error: 'La resta por pagar debe ser un monto válido.' };
    else out.amountDue = Math.round(body.amountDue * 100) / 100;
  }
  if (body.destinationMapsUrl !== undefined) {
    const value = typeof body.destinationMapsUrl === 'string' ? body.destinationMapsUrl.trim() : '';
    if (value && !isGoogleMapsUrl(value)) {
      return { error: 'El enlace del destino debe ser de Google Maps.' };
    }
    out.destinationMapsUrl = value.slice(0, 500);
  }
  return out;
}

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

    const snap = await adminDb()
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
      deliveryAt?: string;
    } & CoordinationDetails;

    if (!isOptionalMxWhatsApp(body.customerWhatsApp) || !isOptionalMxWhatsApp(body.courierWhatsApp)) {
      return NextResponse.json(
        { error: 'Revisa los WhatsApp: deben ser números mexicanos de 10 dígitos.' },
        { status: 400 },
      );
    }
    const details = cleanDetails(body);
    if ('error' in details) {
      return NextResponse.json({ error: details.error }, { status: 400 });
    }

    // Sin ubicación no se crea: antes quedaba el club como destino sin avisar.
    if (typeof body.destinationLat !== 'number' || typeof body.destinationLng !== 'number') {
      return NextResponse.json({ error: 'Falta la ubicación del destino.' }, { status: 400 });
    }
    const destination = { lat: body.destinationLat, lng: body.destinationLng };
    if (!isValidPoint(destination)) {
      return NextResponse.json({ error: 'Coordenadas de destino inválidas.' }, { status: 400 });
    }

    let deliveryAt = '';
    if (body.deliveryAt) {
      const at = Date.parse(String(body.deliveryAt));
      if (!Number.isFinite(at) || at - Date.now() > 7 * 24 * 60 * 60 * 1000) {
        return NextResponse.json({ error: 'La fecha de entrega debe ser dentro de los próximos 7 días.' }, { status: 400 });
      }
      deliveryAt = new Date(at).toISOString();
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
      expiresAt: expiryFor(now, deliveryAt),
      ...(deliveryAt ? { deliveryAt } : {}),
      createdBy: admin.uid,
      ...(customerWhatsApp ? { customerWhatsApp } : {}),
      ...(courierWhatsApp ? { courierWhatsApp } : {}),
      ...(details.customerName ? { customerName: details.customerName as string } : {}),
      ...(details.deliveryTime ? { deliveryTime: details.deliveryTime as string } : {}),
      ...(typeof details.amountDue === 'number' && details.amountDue > 0
        ? { amountDue: details.amountDue }
        : {}),
      ...(details.destinationMapsUrl
        ? { destinationMapsUrl: details.destinationMapsUrl as string }
        : {}),
    };

    const ref = await adminDb().collection(TRACKING_COLLECTION).add(doc);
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
    } & CoordinationDetails;
    const id = typeof body.id === 'string' ? body.id.trim() : '';
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) {
      return NextResponse.json({ error: 'Entrega no válida.' }, { status: 400 });
    }

    const ref = adminDb().collection(TRACKING_COLLECTION).doc(id);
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
      const details = cleanDetails(body);
      if ('error' in details) {
        return NextResponse.json({ error: details.error }, { status: 400 });
      }
      const customerWhatsApp = normalizeMxWhatsApp(body.customerWhatsApp || '');
      const courierWhatsApp = normalizeMxWhatsApp(body.courierWhatsApp || '');
      const update = {
        customerWhatsApp: customerWhatsApp || '',
        courierWhatsApp: courierWhatsApp || '',
        ...details,
      };
      await ref.update(update);
      const updated = { ...data, ...update } as TrackingDoc;
      return NextResponse.json({ delivery: toAdminDelivery(id, updated) }, NO_STORE);
    }

    if (body.action === 'status') {
      if (!body.status || !MANUAL_STATUSES.includes(body.status)) {
        return NextResponse.json({ error: 'Estatus no válido.' }, { status: 400 });
      }
      if (data.status === 'cancelled') {
        return NextResponse.json({ error: 'Esta entrega está cancelada.' }, { status: 409 });
      }
      const events = appendEventIfChanged(data.events, {
        status: body.status,
        at: now.toISOString(),
        note: STATUS_NOTE[body.status],
      });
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
      // La vigencia se renueva: 6 horas después de la entrega programada o desde ahora.
      const customerToken = newToken();
      const courierToken = newToken();
      const expiresAt = expiryFor(now, data.deliveryAt);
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
