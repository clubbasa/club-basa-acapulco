'use client';

import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from '@/lib/firebase-auth';
import { extractMapsCoords, firstUrl, formatCoords, isShortMapsUrl } from '@/lib/maps-link';
import {
  STATUS_LABEL,
  courierWhatsAppMessage,
  customerWhatsAppMessage,
  whatsappHref,
  type DeliveryStatus,
} from '@/lib/delivery-tracking';

type Delivery = {
  id: string;
  orderRef: string;
  status: DeliveryStatus;
  destinationLabel: string;
  customerWhatsApp: string;
  courierWhatsApp: string;
  createdAt: string;
  expiresAt: string;
  expired: boolean;
  courierUpdatedAt: string | null;
  deliveredAt: string | null;
  linksRegeneratedAt: string | null;
};

type Links = { customerUrl: string; courierUrl: string };
type Filter = 'all' | DeliveryStatus | 'expired';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'Todas' },
  { key: 'received', label: 'Recibido' },
  { key: 'preparing', label: 'Preparando' },
  { key: 'on_the_way', label: 'En camino' },
  { key: 'delivered', label: 'Entregado' },
  { key: 'expired', label: 'Expiradas' },
];

const STATUS_COLOR: Record<string, string> = {
  received: '#93c5fd',
  preparing: '#fbbf24',
  on_the_way: '#2dd4bf',
  delivered: '#4ade80',
  cancelled: '#fca5a5',
  expired: '#9ca3af',
};

function fmtTime(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('es-MX', {
    day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit',
  });
}

function gpsState(delivery: Delivery, nowMs: number): string {
  if (delivery.status === 'delivered') return 'Entrega terminada';
  if (!delivery.courierUpdatedAt) return 'Sin ubicación todavía';
  const ageSec = Math.max(0, Math.round((nowMs - Date.parse(delivery.courierUpdatedAt)) / 1000));
  if (ageSec < 60) return `🟢 Compartiendo en vivo (hace ${ageSec} s)`;
  const ageMin = Math.round(ageSec / 60);
  return `⏸️ Pausado o sin señal (última hace ${ageMin} min)`;
}

/**
 * Panel exclusivo de administrador: entregas GPS.
 * Pestaña «Nueva entrega» crea enlaces; «Entregas» lista por estatus con
 * WhatsApp para cliente y repartidor. La API verifica rol admin en servidor;
 * esta pantalla solo es la interfaz.
 *
 * Los enlaces no se pueden recuperar de la lista (en la base solo hay hash):
 * si no están en memoria de esta sesión, «Regenerar links» crea unos nuevos
 * y los anteriores dejan de funcionar.
 */
export default function AdminRastreoPage() {
  const [user, setUser] = useState<User | null>(null);
  const [tab, setTab] = useState<'new' | 'list'>('new');
  const [orderRef, setOrderRef] = useState('');
  const [destinationLabel, setDestinationLabel] = useState('');
  const [customerWhatsApp, setCustomerWhatsApp] = useState('');
  const [courierWhatsApp, setCourierWhatsApp] = useState('');
  const [mapsLink, setMapsLink] = useState('');
  const [coords, setCoords] = useState('');
  const [mapsMsg, setMapsMsg] = useState('');
  const [mapsBusy, setMapsBusy] = useState(false);
  const [links, setLinks] = useState<Links | null>(null);
  const [copied, setCopied] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [filter, setFilter] = useState<Filter>('all');
  const [listError, setListError] = useState('');
  const [listBusy, setListBusy] = useState(false);
  const [actionBusy, setActionBusy] = useState('');
  const [sessionLinks, setSessionLinks] = useState<Record<string, Links>>({});
  const [phoneDrafts, setPhoneDrafts] = useState<Record<string, { customer: string; courier: string }>>({});
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => onAuthStateChanged(auth, setUser), []);

  const api = useCallback(
    async (method: string, body?: unknown) => {
      if (!user) throw new Error('Inicia sesión como administrador primero.');
      const token = await user.getIdToken();
      const res = await fetch('/api/admin/tracking', {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'No se pudo completar la acción.');
      return data;
    },
    [user],
  );

  const loadDeliveries = useCallback(async () => {
    if (!user) return;
    setListBusy(true);
    try {
      const data = await api('GET');
      setDeliveries(Array.isArray(data.deliveries) ? data.deliveries : []);
      setListError('');
      setNowMs(Date.now());
    } catch (e) {
      setListError(e instanceof Error ? e.message : 'No se pudieron cargar las entregas.');
    } finally {
      setListBusy(false);
    }
  }, [api, user]);

  // Lista viva sin recargar: refresco suave cada 15 s en la pestaña Entregas.
  useEffect(() => {
    if (tab !== 'list' || !user) return;
    void loadDeliveries();
    const timer = setInterval(() => void loadDeliveries(), 15000);
    return () => clearInterval(timer);
  }, [tab, user, loadDeliveries]);

  const applyMapsText = async (text: string) => {
    const value = text.trim();
    if (!value) return;
    const found = extractMapsCoords(value);
    if (found) {
      setCoords(formatCoords(found));
      setMapsMsg('✅ Coordenadas detectadas y rellenadas abajo.');
      return;
    }
    const url = firstUrl(value);
    if (url && isShortMapsUrl(url)) {
      if (!user) {
        setMapsMsg('Inicia sesión como administrador para resolver el enlace corto de Google Maps.');
        return;
      }
      setMapsBusy(true);
      setMapsMsg('Resolviendo enlace de Google Maps…');
      try {
        const token = await user.getIdToken();
        const res = await fetch('/api/admin/maps-link', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ url }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'No se pudo resolver el enlace.');
        setCoords(formatCoords(data));
        setMapsMsg('✅ Coordenadas detectadas y rellenadas abajo.');
      } catch (e) {
        setMapsMsg(e instanceof Error ? e.message : 'No se pudo resolver el enlace de Google Maps.');
      } finally {
        setMapsBusy(false);
      }
      return;
    }
    setMapsMsg('No pude obtener las coordenadas de ese enlace. Abre el enlace en Maps, mantén presionado el pin y copia las coordenadas, o escríbelas abajo (lat, lng).');
  };

  const pasteFromClipboard = async () => {
    setMapsMsg('');
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setMapsMsg('El portapapeles está vacío. Copia primero el enlace en Google Maps.');
        return;
      }
      setMapsLink(text.trim());
      await applyMapsText(text);
    } catch {
      setMapsMsg('El navegador no dejó leer el portapapeles. Pega el enlace manualmente en la caja de arriba.');
    }
  };

  const create = async () => {
    setError('');
    setLinks(null);
    if (!user) {
      setError('Inicia sesión como administrador primero.');
      return;
    }
    const [lat, lng] = coords.split(',').map((v) => Number(v.trim()));
    setBusy(true);
    try {
      const data = await api('POST', {
        orderRef,
        destinationLabel,
        customerWhatsApp,
        courierWhatsApp,
        ...(Number.isFinite(lat) && Number.isFinite(lng)
          ? { destinationLat: lat, destinationLng: lng }
          : {}),
      });
      const created: Links = { customerUrl: data.customerUrl, courierUrl: data.courierUrl };
      setLinks(created);
      if (data.id) setSessionLinks((prev) => ({ ...prev, [data.id]: created }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo crear el rastreo.');
    } finally {
      setBusy(false);
    }
  };

  const copyLink = async (which: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(which);
      setTimeout(() => setCopied(''), 2000);
    } catch {
      setCopied('');
    }
  };

  const patchDelivery = async (delivery: Delivery, body: Record<string, unknown>) => {
    setActionBusy(delivery.id);
    setListError('');
    try {
      const data = await api('PATCH', { id: delivery.id, ...body });
      if (data.delivery) {
        setDeliveries((prev) =>
          prev.map((d) => (d.id === delivery.id ? data.delivery : d)),
        );
      }
      if (data.customerUrl && data.courierUrl) {
        setSessionLinks((prev) => ({
          ...prev,
          [delivery.id]: { customerUrl: data.customerUrl, courierUrl: data.courierUrl },
        }));
      }
      setNowMs(Date.now());
    } catch (e) {
      setListError(e instanceof Error ? e.message : 'No se pudo actualizar la entrega.');
    } finally {
      setActionBusy('');
    }
  };

  const changeStatus = (delivery: Delivery, status: DeliveryStatus) => {
    if (status === 'delivered' && !window.confirm(
      `¿Marcar como ENTREGADO el pedido «${delivery.orderRef}»? El repartidor ya no podrá compartir ubicación.`,
    )) return;
    void patchDelivery(delivery, { action: 'status', status });
  };

  const regenerate = (delivery: Delivery) => {
    if (!window.confirm(
      'Al regenerar, el link anterior del cliente y del repartidor DEJA DE FUNCIONAR y se crean links nuevos (vigencia 6 horas). Tendrás que reenviarlos por WhatsApp. ¿Continuar?',
    )) return;
    void patchDelivery(delivery, { action: 'regenerate' });
  };

  const savePhones = (delivery: Delivery) => {
    const draft = phoneDrafts[delivery.id] || {
      customer: delivery.customerWhatsApp,
      courier: delivery.courierWhatsApp,
    };
    void patchDelivery(delivery, {
      action: 'phones',
      customerWhatsApp: draft.customer,
      courierWhatsApp: draft.courier,
    });
  };

  const input: CSSProperties = {
    width: '100%', padding: 14, paddingRight: 44, borderRadius: 12, border: '1px solid #374151',
    background: '#1c2220', color: '#fff', fontSize: 16, boxSizing: 'border-box',
  };
  const clearBtn: CSSProperties = {
    position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)',
    width: 34, height: 34, borderRadius: 999, border: 0, background: '#374151',
    color: '#fff', fontSize: 18, lineHeight: 1, cursor: 'pointer',
  };
  const bigBtn: CSSProperties = {
    flex: '1 1 150px', textAlign: 'center', borderRadius: 12, padding: '13px 10px',
    fontWeight: 800, textDecoration: 'none', border: 0, cursor: 'pointer', fontSize: 15,
  };

  const field = (
    label: string,
    value: string,
    setValue: (v: string) => void,
    placeholder: string,
    extra?: { inputMode?: 'decimal' | 'tel'; type?: string; onBlur?: () => void },
  ) => (
    <div style={{ marginBottom: 12 }}>
      <label>{label}</label>
      <div style={{ position: 'relative', marginTop: 4 }}>
        <input
          style={input}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onBlur={extra?.onBlur}
          placeholder={placeholder}
          inputMode={extra?.inputMode}
          type={extra?.type || 'text'}
        />
        {value && (
          <button
            type="button"
            aria-label={`Borrar ${label.toLowerCase()}`}
            onClick={() => setValue('')}
            style={clearBtn}
          >
            ×
          </button>
        )}
      </div>
    </div>
  );

  const linkCard = (which: string, title: string, url: string, href: string) => (
    <div style={{ background: '#1c2220', borderRadius: 14, padding: 14 }}>
      <b>{title}</b>
      <div style={{ wordBreak: 'break-all', color: '#2dd4bf', marginTop: 6 }}>{url}</div>
      <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          style={{ ...bigBtn, background: '#22c55e', color: '#052e12' }}
        >
          Enviar por WhatsApp
        </a>
        <button
          type="button"
          onClick={() => copyLink(which, url)}
          style={{ ...bigBtn, flex: '1 1 120px', border: '1px solid #374151', background: '#111', color: '#fff' }}
        >
          {copied === which ? '✅ Copiado' : 'Copiar enlace'}
        </button>
      </div>
    </div>
  );

  const visible = deliveries.filter((d) => {
    if (filter === 'all') return true;
    if (filter === 'expired') return d.expired;
    return d.status === filter && !d.expired;
  });

  const deliveryCard = (delivery: Delivery) => {
    const known = sessionLinks[delivery.id];
    const draft = phoneDrafts[delivery.id] || {
      customer: delivery.customerWhatsApp,
      courier: delivery.courierWhatsApp,
    };
    const statusKey = delivery.expired ? 'expired' : delivery.status;
    const customerMsg = customerWhatsAppMessage({
      orderRef: delivery.orderRef,
      status: delivery.status,
      customerUrl: known?.customerUrl,
    });
    const courierMsg = courierWhatsAppMessage({
      orderRef: delivery.orderRef,
      destinationLabel: delivery.destinationLabel,
      courierUrl: known?.courierUrl,
    });
    const working = actionBusy === delivery.id;
    return (
      <article
        key={delivery.id}
        style={{ background: '#1c2220', borderRadius: 16, padding: 16, display: 'grid', gap: 10 }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
          <b style={{ fontSize: 17 }}>{delivery.orderRef}</b>
          <span
            style={{
              color: '#052e12', background: STATUS_COLOR[statusKey], borderRadius: 999,
              padding: '3px 12px', fontWeight: 800, fontSize: 13, height: 'fit-content',
            }}
          >
            {delivery.expired ? 'Expirada' : STATUS_LABEL[delivery.status]}
          </span>
        </div>
        <div style={{ color: '#d1d5db', fontSize: 14, display: 'grid', gap: 3 }}>
          <span>📍 {delivery.destinationLabel || 'Destino sin etiqueta'}</span>
          <span>Creada: {fmtTime(delivery.createdAt)} · Vence: {fmtTime(delivery.expiresAt)}</span>
          <span>Última ubicación: {fmtTime(delivery.courierUpdatedAt)} · {gpsState(delivery, nowMs)}</span>
          {delivery.deliveredAt && <span>✅ Entregado: {fmtTime(delivery.deliveredAt)}</span>}
        </div>

        {!known && delivery.status !== 'delivered' && (
          <p style={{ color: '#fbbf24', margin: 0, fontSize: 14 }}>
            Los links de esta entrega no están en esta sesión y no se pueden recuperar.
            Toca «Regenerar links» para crear unos nuevos: <b>el link anterior deja de funcionar</b>.
          </p>
        )}
        {known && (
          <div style={{ color: '#2dd4bf', fontSize: 13, wordBreak: 'break-all', display: 'grid', gap: 4 }}>
            <span>Cliente: {known.customerUrl}</span>
            <span>Repartidor: {known.courierUrl}</span>
          </div>
        )}

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <a
            href={whatsappHref(delivery.customerWhatsApp, customerMsg)}
            target="_blank"
            rel="noopener noreferrer"
            style={{ ...bigBtn, background: '#22c55e', color: '#052e12' }}
          >
            📲 WhatsApp cliente
          </a>
          <a
            href={whatsappHref(delivery.courierWhatsApp, courierMsg)}
            target="_blank"
            rel="noopener noreferrer"
            style={{ ...bigBtn, background: '#0f766e', color: '#fff' }}
          >
            🛵 WhatsApp repartidor
          </a>
          {delivery.status !== 'delivered' && (
            <button
              type="button"
              disabled={working}
              onClick={() => regenerate(delivery)}
              style={{ ...bigBtn, background: '#374151', color: '#fff' }}
            >
              {working ? 'Trabajando…' : '🔁 Regenerar links'}
            </button>
          )}
        </div>
        {(!delivery.customerWhatsApp || !delivery.courierWhatsApp) && (
          <p style={{ color: '#9ca3af', margin: 0, fontSize: 13 }}>
            Sin WhatsApp guardado, el botón abre WhatsApp para elegir contacto.
            Guarda los números abajo para enviar directo la próxima vez.
          </p>
        )}

        <div style={{ display: 'grid', gap: 8 }}>
          <input
            style={{ ...input, paddingRight: 14 }}
            value={draft.customer}
            inputMode="tel"
            type="tel"
            placeholder="WhatsApp cliente (10 dígitos, opcional)"
            onChange={(e) => setPhoneDrafts((prev) => ({
              ...prev, [delivery.id]: { ...draft, customer: e.target.value },
            }))}
          />
          <input
            style={{ ...input, paddingRight: 14 }}
            value={draft.courier}
            inputMode="tel"
            type="tel"
            placeholder="WhatsApp repartidor (10 dígitos, opcional)"
            onChange={(e) => setPhoneDrafts((prev) => ({
              ...prev, [delivery.id]: { ...draft, courier: e.target.value },
            }))}
          />
          <button
            type="button"
            disabled={working}
            onClick={() => savePhones(delivery)}
            style={{ ...bigBtn, background: '#111', color: '#fff', border: '1px solid #374151' }}
          >
            Guardar WhatsApps
          </button>
        </div>

        <div>
          <div style={{ color: '#9ca3af', fontSize: 13, marginBottom: 6 }}>Cambiar estatus:</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {(['received', 'preparing', 'on_the_way', 'delivered'] as DeliveryStatus[]).map((status) => (
              <button
                key={status}
                type="button"
                disabled={working || delivery.status === status}
                onClick={() => changeStatus(delivery, status)}
                style={{
                  flex: '1 1 110px', borderRadius: 12, padding: '11px 8px', fontWeight: 800,
                  border: '1px solid #374151', cursor: 'pointer',
                  background: delivery.status === status ? STATUS_COLOR[status] : '#111',
                  color: delivery.status === status ? '#052e12' : '#fff',
                  opacity: delivery.status === status ? 0.85 : 1,
                }}
              >
                {STATUS_LABEL[status]}
              </button>
            ))}
          </div>
        </div>
      </article>
    );
  };

  return (
    <main style={{ maxWidth: 640, margin: '0 auto', minHeight: '100dvh', background: '#111', color: '#fff', fontFamily: 'system-ui,sans-serif', padding: 24, boxSizing: 'border-box' }}>
      <h1 style={{ fontSize: 24 }}>🛵 Entregas GPS · Admin</h1>
      <p style={{ color: '#9ca3af' }}>
        Sección exclusiva de administrador. Crea enlaces, revisa entregas por
        estatus y coordina por WhatsApp con cliente y repartidor.
      </p>
      {!user && (
        <p style={{ color: '#fca5a5' }}>
          No hay sesión. <a href="/login?next=/admin/rastreo" style={{ color: '#2dd4bf', fontWeight: 800 }}>Inicia sesión</a> y regresas aquí automáticamente.
        </p>
      )}

      <div style={{ display: 'flex', gap: 8, margin: '16px 0' }}>
        {([
          { key: 'new', label: '➕ Nueva entrega' },
          { key: 'list', label: '📋 Entregas' },
        ] as const).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            style={{
              flex: 1, borderRadius: 14, padding: 14, fontSize: 16, fontWeight: 800,
              cursor: 'pointer', border: '1px solid #374151',
              background: tab === item.key ? '#22c55e' : '#1c2220',
              color: tab === item.key ? '#052e12' : '#fff',
            }}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'new' && (
        <section>
          <p style={{ color: '#9ca3af', marginTop: 0 }}>
            El enlace del cliente va por WhatsApp; el del repartidor lo abre quien
            entrega y toca “Compartir mi ubicación”. Vencen en 6 horas.
          </p>
          {field('Pedido (ej. Six surtido · Gloria)', orderRef, setOrderRef, 'Pedido Club BASA')}
          {field('Destino visible para el cliente', destinationLabel, setDestinationLabel, 'Hotel Real Bananas')}
          {field('WhatsApp del cliente (opcional, 10 dígitos)', customerWhatsApp, setCustomerWhatsApp, '744 123 4567', { inputMode: 'tel', type: 'tel' })}
          {field('WhatsApp del repartidor (opcional, 10 dígitos)', courierWhatsApp, setCourierWhatsApp, '744 123 4567', { inputMode: 'tel', type: 'tel' })}
          <p style={{ color: '#9ca3af', fontSize: 13, marginTop: -4 }}>
            Los WhatsApp solo los ve el administrador para coordinar; no aparecen
            en la página del cliente ni en la del repartidor.
          </p>
          {field(
            'Enlace de Google Maps del destino (opcional)',
            mapsLink,
            (v) => { setMapsLink(v); setMapsMsg(''); },
            'Pega aquí el enlace de Google Maps',
            { onBlur: () => { if (mapsLink.trim()) void applyMapsText(mapsLink); } },
          )}
          <button
            type="button"
            onClick={pasteFromClipboard}
            disabled={mapsBusy}
            style={{
              width: '100%', border: '1px solid #2dd4bf', borderRadius: 14, padding: 14,
              fontSize: 16, fontWeight: 800, background: '#0f2e2a', color: '#2dd4bf',
              cursor: 'pointer', marginBottom: 12,
            }}
          >
            {mapsBusy ? 'Resolviendo enlace…' : '📍 Pegar enlace de Google Maps'}
          </button>
          {mapsMsg && <p style={{ color: mapsMsg.startsWith('✅') ? '#4ade80' : '#fca5a5', marginTop: 0 }}>{mapsMsg}</p>}
          {field('Coordenadas del destino (opcional: lat, lng)', coords, setCoords, '16.8620, -99.8820', { inputMode: 'decimal' })}
          <button
            onClick={create}
            disabled={busy}
            style={{ width: '100%', border: 0, borderRadius: 14, padding: 16, fontSize: 17, fontWeight: 800, background: '#22c55e', color: '#052e12', cursor: 'pointer' }}
          >
            {busy ? 'Creando…' : 'Crear enlaces de rastreo'}
          </button>
          {error && <p style={{ color: '#fca5a5' }}>{error}</p>}
          {links && (
            <div style={{ marginTop: 20, display: 'grid', gap: 12 }}>
              {linkCard(
                'cliente',
                '📲 Para el cliente (WhatsApp)',
                links.customerUrl,
                whatsappHref(customerWhatsApp, customerWhatsAppMessage({
                  orderRef: orderRef || 'Pedido Club BASA',
                  status: 'preparing',
                  customerUrl: links.customerUrl,
                })),
              )}
              {linkCard(
                'repartidor',
                '🛵 Para el repartidor (GPS)',
                links.courierUrl,
                whatsappHref(courierWhatsApp, courierWhatsAppMessage({
                  orderRef: orderRef || 'Pedido Club BASA',
                  destinationLabel,
                  courierUrl: links.courierUrl,
                })),
              )}
              <button
                type="button"
                onClick={() => setTab('list')}
                style={{ ...bigBtn, background: '#1c2220', color: '#fff', border: '1px solid #374151' }}
              >
                📋 Ver en Entregas
              </button>
            </div>
          )}
        </section>
      )}

      {tab === 'list' && (
        <section>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
            {FILTERS.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setFilter(item.key)}
                style={{
                  borderRadius: 999, padding: '10px 14px', fontWeight: 800, cursor: 'pointer',
                  border: '1px solid #374151',
                  background: filter === item.key ? '#22c55e' : '#1c2220',
                  color: filter === item.key ? '#052e12' : '#fff',
                }}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => void loadDeliveries()}
              style={{
                borderRadius: 999, padding: '10px 14px', fontWeight: 800, cursor: 'pointer',
                border: '1px solid #2dd4bf', background: '#0f2e2a', color: '#2dd4bf',
              }}
            >
              {listBusy ? 'Actualizando…' : '↻ Actualizar'}
            </button>
          </div>
          {listError && <p style={{ color: '#fca5a5' }}>{listError}</p>}
          {!user && <p style={{ color: '#9ca3af' }}>Inicia sesión como administrador para ver las entregas.</p>}
          {user && !listBusy && visible.length === 0 && (
            <div style={{ background: '#1c2220', borderRadius: 16, padding: 24, textAlign: 'center', color: '#d1d5db' }}>
              <div style={{ fontSize: 36 }}>🛵</div>
              <p>No hay entregas en «{FILTERS.find((f) => f.key === filter)?.label}».</p>
              <p style={{ color: '#9ca3af' }}>Crea una en la pestaña «Nueva entrega».</p>
            </div>
          )}
          <div style={{ display: 'grid', gap: 14 }}>
            {visible.map(deliveryCard)}
          </div>
          <p style={{ color: '#6b7280', fontSize: 13 }}>
            La lista se actualiza sola cada 15 segundos. Los enlaces no se guardan
            recuperables: solo su huella segura; por eso se regeneran cuando hace falta.
          </p>
        </section>
      )}
    </main>
  );
}
