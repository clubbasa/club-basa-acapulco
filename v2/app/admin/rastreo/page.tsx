'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from '@/lib/firebase-auth';
import { extractMapsCoords, firstUrl, formatCoords, isShortMapsUrl } from '@/lib/maps-link';
import {
  STATUS_LABEL,
  capMxPhoneInput,
  courierConfirmMessage,
  courierQuoteMessage,
  courierWhatsAppMessage,
  customerWhatsAppMessage,
  extractMxPhone10,
  googleMapsDirectionsUrl,
  isGoogleMapsUrl,
  isMxPhone10OrEmpty,
  whatsappHref,
  type DeliveryStatus,
} from '@/lib/delivery-tracking';

type Delivery = {
  id: string;
  orderRef: string;
  status: DeliveryStatus;
  destinationLabel: string;
  destinationLat: number;
  destinationLng: number;
  destinationMapsUrl: string;
  customerName: string;
  deliveryTime: string;
  amountDue: number | null;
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

type PickedContact = { tel?: string[] };
type ContactsManagerLike = {
  select: (properties: string[], options?: { multiple?: boolean }) => Promise<PickedContact[]>;
};

/**
 * Campo de WhatsApp con «📇 Cargar contacto» (libreta del celular/tablet vía
 * Contact Picker API, Chrome Android) y «📋 Pegar número» (portapapeles).
 * En iPhone/PC la libreta no se puede abrir desde la página: se explica en
 * llano y se enfoca el campo para pegar a mano. Solo el número elegido entra
 * al campo; se guarda únicamente al crear la entrega o tocar «Guardar
 * WhatsApps», como ya funcionaba. La libreta completa nunca se sube.
 */
function PhoneField(props: {
  label?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const input: CSSProperties = {
    width: '100%', padding: 14, paddingRight: 44, borderRadius: 12, border: '1px solid #374151',
    background: '#1c2220', color: '#fff', fontSize: 16, boxSizing: 'border-box',
  };
  const toolBtn: CSSProperties = {
    flex: '1 1 140px', borderRadius: 12, padding: '12px 8px', fontWeight: 800,
    fontSize: 14, cursor: 'pointer', border: '1px solid #2dd4bf',
    background: '#0f2e2a', color: '#2dd4bf',
  };

  const loadContact = async () => {
    setMsg('');
    const contacts = (navigator as Navigator & { contacts?: ContactsManagerLike }).contacts;
    if (!contacts || typeof contacts.select !== 'function') {
      setMsg('En iPhone/PC no se puede abrir la libreta desde la página; copia el número y toca «Pegar número», o mantén presionado el campo y toca Pegar.');
      inputRef.current?.focus();
      return;
    }
    setBusy(true);
    try {
      const picked = await contacts.select(['tel'], { multiple: false });
      const tels = picked?.[0]?.tel || [];
      if (!tels.length) {
        setMsg('No elegiste contacto o ese contacto no trae teléfono. Puedes escribirlo o pegarlo.');
        return;
      }
      const phone = extractMxPhone10(tels[0]);
      if (!phone) {
        setMsg('Ese contacto no trae un número mexicano válido de 10 dígitos. Revisa el campo y corrígelo.');
        inputRef.current?.focus();
        return;
      }
      props.onChange(phone);
      setMsg(tels.length > 1
        ? '✅ Contacto cargado con su primer número; si no es el de WhatsApp, corrígelo en el campo.'
        : '✅ Contacto cargado. Se guarda al crear la entrega o tocar «Guardar WhatsApps».');
    } catch {
      setMsg('No se pudo abrir la libreta. Copia el número y toca «Pegar número».');
      inputRef.current?.focus();
    } finally {
      setBusy(false);
    }
  };

  const pasteNumber = async () => {
    setMsg('');
    try {
      if (!navigator.clipboard?.readText) throw new Error('sin portapapeles');
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        setMsg('El portapapeles está vacío. Copia primero el número y vuelve a tocar «Pegar número».');
        inputRef.current?.focus();
        return;
      }
      const phone = extractMxPhone10(text);
      if (!phone) {
        setMsg('En lo pegado no encontré un número mexicano de 10 dígitos. Mantén presionado el campo y toca Pegar para revisarlo.');
        inputRef.current?.focus();
        return;
      }
      props.onChange(phone);
      setMsg('✅ Número pegado. Se guarda al crear la entrega o tocar «Guardar WhatsApps».');
    } catch {
      setMsg('El navegador no dejó leer el portapapeles. Mantén presionado el campo y toca Pegar.');
      inputRef.current?.focus();
    }
  };

  return (
    <div style={{ marginBottom: 12 }}>
      {props.label && <label>{props.label}</label>}
      <div style={{ position: 'relative', marginTop: props.label ? 4 : 0 }}>
        <input
          ref={inputRef}
          style={input}
          value={props.value}
          onChange={(e) => props.onChange(capMxPhoneInput(e.target.value))}
          placeholder={props.placeholder}
          inputMode="numeric"
          type="tel"
          autoComplete="tel"
        />
        {props.value && (
          <button
            type="button"
            aria-label="Borrar número"
            onClick={() => props.onChange('')}
            style={{
              position: 'absolute', right: 6, top: '50%', transform: 'translateY(-50%)',
              width: 34, height: 34, borderRadius: 999, border: 0, background: '#374151',
              color: '#fff', fontSize: 18, lineHeight: 1, cursor: 'pointer',
            }}
          >
            ×
          </button>
        )}
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
        <button type="button" disabled={busy} onClick={() => void loadContact()} style={toolBtn}>
          {busy ? 'Abriendo libreta…' : '📇 Cargar contacto'}
        </button>
        <button type="button" disabled={busy} onClick={() => void pasteNumber()} style={toolBtn}>
          📋 Pegar número
        </button>
      </div>
      {props.value.length > 0 && props.value.length < 10 && (
        <p style={{ color: '#fbbf24', margin: '8px 0 0', fontSize: 13 }}>
          Faltan dígitos: el WhatsApp debe tener 10 (van {props.value.length}).
        </p>
      )}
      {msg && (
        <p style={{ color: msg.startsWith('✅') ? '#4ade80' : '#fbbf24', margin: '8px 0 0', fontSize: 13 }}>
          {msg}
        </p>
      )}
    </div>
  );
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
  const [deliveryAt, setDeliveryAt] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [amountDue, setAmountDue] = useState('');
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
  // Confirmación en la propia tarjeta (no window.confirm: algunos
  // navegadores internos lo suprimen y el toque se cancela en silencio).
  const [confirmDeliveredId, setConfirmDeliveredId] = useState('');
  // Mensaje de éxito/error por tarjeta: el refresco de 15 s no lo borra.
  const [cardMsg, setCardMsg] = useState<Record<string, { ok: boolean; text: string }>>({});
  const [sessionLinks, setSessionLinks] = useState<Record<string, Links>>({});
  const [phoneDrafts, setPhoneDrafts] = useState<Record<string, { customer: string; courier: string }>>({});
  const [detailDrafts, setDetailDrafts] = useState<
    Record<string, { customerName: string; deliveryTime: string; amountDue: string }>
  >({});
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

  const parseAmount = (value: string): number | null | 'invalid' => {
    const clean = value.trim().replace(/[$,\s]/g, '');
    if (!clean) return null;
    const amount = Number(clean);
    return Number.isFinite(amount) && amount >= 0 ? amount : 'invalid';
  };

  // Enlace Maps para el repartidor desde el formulario: el original pegado
  // si es de Google; si no, ruta a las coordenadas capturadas.
  const formMapsUrl = (): string => {
    const original = firstUrl(mapsLink.trim());
    if (original && isGoogleMapsUrl(original)) return original;
    const [lat, lng] = coords.split(',').map((v) => Number(v.trim()));
    if (Number.isFinite(lat) && Number.isFinite(lng) && coords.trim()) {
      return googleMapsDirectionsUrl({ lat, lng });
    }
    return '';
  };

  // «10:30 a. m.» si es hoy; si no, «10:30 a. m. del lunes 28».
  const deliveryDate = deliveryAt ? new Date(deliveryAt) : null;
  const deliveryTime = !deliveryDate || Number.isNaN(deliveryDate.getTime())
    ? ''
    : deliveryDate.toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' }) +
      (deliveryDate.toDateString() === new Date().toDateString()
        ? ''
        : ` del ${deliveryDate.toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric' }).replace(',', '')}`);

  const create = async () => {
    setError('');
    setLinks(null);
    if (!user) {
      setError('Inicia sesión como administrador primero.');
      return;
    }
    if (!isMxPhone10OrEmpty(customerWhatsApp) || !isMxPhone10OrEmpty(courierWhatsApp)) {
      setError('Faltan dígitos: el WhatsApp debe tener 10. Revisa el número del cliente y del repartidor, o déjalos vacíos.');
      return;
    }
    const amount = parseAmount(amountDue);
    if (amount === 'invalid') {
      setError('La resta por pagar debe ser un monto válido (ej. 155) o dejarse vacía.');
      return;
    }
    const point = extractMapsCoords(coords);
    if (!point) {
      setError('Falta la ubicación del destino: pega el enlace de Google Maps o las coordenadas (lat, lng).');
      return;
    }
    setBusy(true);
    try {
      const data = await api('POST', {
        orderRef,
        destinationLabel,
        customerWhatsApp,
        courierWhatsApp,
        customerName,
        deliveryTime,
        amountDue: amount,
        destinationMapsUrl: firstUrl(mapsLink.trim()) || '',
        destinationLat: point.lat,
        destinationLng: point.lng,
        deliveryAt: deliveryDate && !Number.isNaN(deliveryDate.getTime()) ? deliveryDate.toISOString() : '',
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

  const patchDelivery = async (
    delivery: Delivery,
    body: Record<string, unknown>,
    successMsg?: string,
  ) => {
    setActionBusy(delivery.id);
    setListError('');
    setCardMsg((prev) => {
      const next = { ...prev };
      delete next[delivery.id];
      return next;
    });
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
      if (successMsg) {
        setCardMsg((prev) => ({ ...prev, [delivery.id]: { ok: true, text: successMsg } }));
      }
      setNowMs(Date.now());
      return data;
    } catch (e) {
      const text = e instanceof Error ? e.message : 'No se pudo actualizar la entrega.';
      // Error visible en la propia tarjeta, no solo arriba de la lista.
      setCardMsg((prev) => ({ ...prev, [delivery.id]: { ok: false, text: `⚠️ ${text}` } }));
      setListError(text);
      return null;
    } finally {
      setActionBusy('');
    }
  };

  const changeStatus = (delivery: Delivery, status: DeliveryStatus) => {
    if (status === 'delivered') {
      // Primer toque: pide confirmación dentro de la tarjeta.
      setConfirmDeliveredId(delivery.id);
      return;
    }
    setConfirmDeliveredId('');
    void patchDelivery(
      delivery,
      { action: 'status', status },
      `✅ Estatus cambiado a «${STATUS_LABEL[status]}».`,
    );
  };

  const confirmDelivered = (delivery: Delivery) => {
    setConfirmDeliveredId('');
    void patchDelivery(
      delivery,
      { action: 'status', status: 'delivered' },
      '✅ Marcado como ENTREGADO. El repartidor ya no comparte ubicación.',
    );
  };

  const regenerate = (delivery: Delivery) => {
    if (!window.confirm(
      'Al regenerar, el link anterior del cliente y del repartidor DEJA DE FUNCIONAR y se crean links nuevos (vencen 6 horas después de la hora de entrega o, si ya pasó, de ahora). Tendrás que reenviarlos por WhatsApp. ¿Continuar?',
    )) return;
    void patchDelivery(delivery, { action: 'regenerate' });
  };

  // Lo guardado viene como 52 + 10 dígitos; en el campo se muestran solo los 10.
  const fieldPhone = (stored: string) => extractMxPhone10(stored) || '';

  const savePhones = (delivery: Delivery) => {
    const draft = phoneDrafts[delivery.id] || {
      customer: fieldPhone(delivery.customerWhatsApp),
      courier: fieldPhone(delivery.courierWhatsApp),
    };
    if (!isMxPhone10OrEmpty(draft.customer) || !isMxPhone10OrEmpty(draft.courier)) {
      setListError('Faltan dígitos: el WhatsApp debe tener 10. Revisa el número del cliente y del repartidor, o déjalos vacíos.');
      return;
    }
    const details = detailDrafts[delivery.id] || {
      customerName: delivery.customerName,
      deliveryTime: delivery.deliveryTime,
      amountDue: delivery.amountDue != null ? String(delivery.amountDue) : '',
    };
    const amount = parseAmount(details.amountDue);
    if (amount === 'invalid') {
      setListError('La resta por pagar debe ser un monto válido (ej. 155) o dejarse vacía.');
      return;
    }
    void patchDelivery(delivery, {
      action: 'phones',
      customerWhatsApp: draft.customer,
      courierWhatsApp: draft.courier,
      customerName: details.customerName,
      deliveryTime: details.deliveryTime,
      amountDue: amount,
    });
  };

  const deliveryMapsUrl = (delivery: Delivery) =>
    googleMapsDirectionsUrl(
      { lat: delivery.destinationLat, lng: delivery.destinationLng, label: delivery.destinationLabel },
      delivery.destinationMapsUrl,
    );

  // Tiempo 2 sin links en sesión: regenera (aviso existente) y abre WhatsApp
  // ya con el link nuevo del repartidor.
  const confirmCourier = async (
    delivery: Delivery,
    buildMessage: (courierUrl?: string) => string,
  ) => {
    if (!window.confirm(
      'Al regenerar, el link anterior del cliente y del repartidor DEJA DE FUNCIONAR y se crean links nuevos (vencen 6 horas después de la hora de entrega o, si ya pasó, de ahora). Tendrás que reenviarlos por WhatsApp. ¿Continuar?',
    )) return;
    const data = await patchDelivery(delivery, { action: 'regenerate' });
    if (data?.courierUrl) {
      window.open(
        whatsappHref(delivery.courierWhatsApp, buildMessage(data.courierUrl)),
        '_blank',
        'noopener,noreferrer',
      );
    }
  };

  const input: CSSProperties = {
    width: '100%', padding: 14, paddingRight: 44, borderRadius: 12, border: '1px solid #374151',
    background: '#1c2220', color: '#fff', fontSize: 16, boxSizing: 'border-box', colorScheme: 'dark',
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

  const linkCard = (which: string, title: string, url: string, href: string, phone: string) => (
    <div style={{ background: '#1c2220', borderRadius: 14, padding: 14 }}>
      <b>{title}</b>
      <div style={{ wordBreak: 'break-all', color: '#2dd4bf', marginTop: 6 }}>{url}</div>
      <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
        <a
          href={href}
          onClick={(e) => {
            if (!isMxPhone10OrEmpty(phone)) {
              e.preventDefault();
              setError('Faltan dígitos: el WhatsApp debe tener 10. Completa el número antes de enviar.');
            }
          }}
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
      customer: fieldPhone(delivery.customerWhatsApp),
      courier: fieldPhone(delivery.courierWhatsApp),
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
    const details = detailDrafts[delivery.id] || {
      customerName: delivery.customerName,
      deliveryTime: delivery.deliveryTime,
      amountDue: delivery.amountDue != null ? String(delivery.amountDue) : '',
    };
    const setDetail = (key: 'customerName' | 'deliveryTime' | 'amountDue', value: string) =>
      setDetailDrafts((prev) => {
        const cur = prev[delivery.id] || {
          customerName: delivery.customerName,
          deliveryTime: delivery.deliveryTime,
          amountDue: delivery.amountDue != null ? String(delivery.amountDue) : '',
        };
        return { ...prev, [delivery.id]: { ...cur, [key]: value } };
      });
    const mapsUrl = deliveryMapsUrl(delivery);
    const quoteMsg = courierQuoteMessage({
      orderRef: delivery.orderRef,
      destinationLabel: delivery.destinationLabel,
      mapsUrl,
      deliveryTime: details.deliveryTime,
    });
    const confirmMsg = (courierUrl?: string) => courierConfirmMessage({
      orderRef: delivery.orderRef,
      customerName: details.customerName,
      customerPhone10: draft.customer,
      deliveryTime: details.deliveryTime,
      destinationLabel: delivery.destinationLabel,
      mapsUrl,
      amountDue: (() => { const a = parseAmount(details.amountDue); return a === 'invalid' ? null : a; })(),
      courierUrl,
    });
    const working = actionBusy === delivery.id;
    // Antes de abrir WhatsApp: número incompleto en el campo no se envía con error.
    const guardWhatsApp = (draftPhone: string) => (e: MouseEvent) => {
      if (!isMxPhone10OrEmpty(draftPhone)) {
        e.preventDefault();
        setListError('Faltan dígitos: el WhatsApp debe tener 10. Completa el número y toca «Guardar WhatsApps» antes de enviar.');
      }
    };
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
          {(delivery.deliveryTime || delivery.customerName || delivery.amountDue != null) && (
            <span>
              {delivery.deliveryTime ? `🕙 ${delivery.deliveryTime}` : ''}
              {delivery.customerName ? ` · 👤 ${delivery.customerName}` : ''}
              {delivery.amountDue != null ? ` · Resta por pagar $${delivery.amountDue.toLocaleString('es-MX')}` : ''}
            </span>
          )}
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
            onClick={guardWhatsApp(draft.customer)}
            target="_blank"
            rel="noopener noreferrer"
            style={{ ...bigBtn, background: '#22c55e', color: '#052e12' }}
          >
            📲 WhatsApp cliente
          </a>
          <a
            href={whatsappHref(delivery.courierWhatsApp, courierMsg)}
            onClick={guardWhatsApp(draft.courier)}
            target="_blank"
            rel="noopener noreferrer"
            style={{ ...bigBtn, background: '#0f766e', color: '#fff' }}
          >
            🛵 WhatsApp repartidor
          </a>
          <a
            href={whatsappHref(delivery.courierWhatsApp, quoteMsg)}
            onClick={guardWhatsApp(draft.courier)}
            target="_blank"
            rel="noopener noreferrer"
            style={{ ...bigBtn, background: '#f59e0b', color: '#451a03' }}
          >
            💬 Cotizar con repartidor
          </a>
          {known ? (
            <a
              href={whatsappHref(delivery.courierWhatsApp, confirmMsg(known.courierUrl))}
              onClick={guardWhatsApp(draft.courier)}
              target="_blank"
              rel="noopener noreferrer"
              style={{ ...bigBtn, background: '#16a34a', color: '#fff' }}
            >
              ✅ Confirmar al repartidor
            </a>
          ) : delivery.status !== 'delivered' ? (
            <button
              type="button"
              disabled={working}
              onClick={() => {
                if (!isMxPhone10OrEmpty(draft.courier)) {
                  setListError('Faltan dígitos: el WhatsApp debe tener 10. Completa el número y toca «Guardar WhatsApps y datos» antes de enviar.');
                  return;
                }
                void confirmCourier(delivery, confirmMsg);
              }}
              style={{ ...bigBtn, background: '#16a34a', color: '#fff' }}
            >
              ✅ Confirmar al repartidor
            </button>
          ) : null}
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
        <p style={{ color: '#9ca3af', margin: 0, fontSize: 13 }}>
          «Cotizar con repartidor» va antes del anticipo y no lleva nombre ni teléfono
          del cliente. «Confirmar al repartidor» úsalo cuando el cliente ya transfirió
          el anticipo: ahí sí van su nombre y teléfono.
        </p>
        {(!delivery.customerWhatsApp || !delivery.courierWhatsApp) && (
          <p style={{ color: '#9ca3af', margin: 0, fontSize: 13 }}>
            Sin WhatsApp guardado, el botón abre WhatsApp para elegir contacto.
            Guarda los números abajo para enviar directo la próxima vez.
          </p>
        )}

        <div style={{ display: 'grid', gap: 8 }}>
          <PhoneField
            value={draft.customer}
            placeholder="WhatsApp cliente (10 dígitos, opcional)"
            onChange={(v) => setPhoneDrafts((prev) => {
              const cur = prev[delivery.id] || {
                customer: fieldPhone(delivery.customerWhatsApp),
                courier: fieldPhone(delivery.courierWhatsApp),
              };
              return { ...prev, [delivery.id]: { ...cur, customer: v } };
            })}
          />
          <PhoneField
            value={draft.courier}
            placeholder="WhatsApp repartidor (10 dígitos, opcional)"
            onChange={(v) => setPhoneDrafts((prev) => {
              const cur = prev[delivery.id] || {
                customer: fieldPhone(delivery.customerWhatsApp),
                courier: fieldPhone(delivery.courierWhatsApp),
              };
              return { ...prev, [delivery.id]: { ...cur, courier: v } };
            })}
          />
          <div style={{ display: 'grid', gap: 8 }}>
            <input
              style={input}
              value={details.customerName}
              onChange={(e) => setDetail('customerName', e.target.value)}
              placeholder="Nombre del cliente (opcional, solo para confirmar al repartidor)"
            />
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                style={{ ...input, flex: '1 1 150px', width: 'auto' }}
                value={details.deliveryTime}
                onChange={(e) => setDetail('deliveryTime', e.target.value)}
                placeholder="Hora de entrega (ej. 10:30 a. m.)"
              />
              <input
                style={{ ...input, flex: '1 1 150px', width: 'auto' }}
                value={details.amountDue}
                onChange={(e) => setDetail('amountDue', e.target.value)}
                placeholder="Resta por pagar $ (opcional)"
                inputMode="decimal"
              />
            </div>
          </div>
          <button
            type="button"
            disabled={working}
            onClick={() => savePhones(delivery)}
            style={{ ...bigBtn, background: '#111', color: '#fff', border: '1px solid #374151' }}
          >
            Guardar WhatsApps y datos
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
                {working && status === 'delivered' ? 'Guardando…' : STATUS_LABEL[status]}
              </button>
            ))}
          </div>
          {confirmDeliveredId === delivery.id && delivery.status !== 'delivered' && (
            <div
              style={{
                marginTop: 10, background: '#3b2f0b', border: '1px solid #f59e0b',
                borderRadius: 12, padding: 12, display: 'grid', gap: 10,
              }}
            >
              <span style={{ fontSize: 14 }}>
                ¿Marcar como <b>ENTREGADO</b> el pedido «{delivery.orderRef}»?
                El repartidor ya no podrá compartir ubicación.
              </span>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  disabled={working}
                  onClick={() => confirmDelivered(delivery)}
                  style={{ ...bigBtn, flex: '1 1 140px', background: '#22c55e', color: '#052e12' }}
                >
                  {working ? 'Guardando…' : '✅ Sí, entregado'}
                </button>
                <button
                  type="button"
                  disabled={working}
                  onClick={() => setConfirmDeliveredId('')}
                  style={{ ...bigBtn, flex: '1 1 120px', background: '#111', color: '#fff', border: '1px solid #374151' }}
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}
          {cardMsg[delivery.id] && (
            <p
              role="status"
              style={{
                margin: '10px 0 0', fontSize: 14, fontWeight: 700,
                color: cardMsg[delivery.id].ok ? '#4ade80' : '#fca5a5',
              }}
            >
              {cardMsg[delivery.id].text}
            </p>
          )}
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
            entrega y toca “Compartir mi ubicación”. Vencen 6 horas después de la hora de
            entrega; si no la pones, 6 horas después de crearlos.
          </p>
          {field('Pedido (ej. Six surtido · Gloria)', orderRef, setOrderRef, 'Pedido Club BASA')}
          {field('Destino visible para el cliente', destinationLabel, setDestinationLabel, 'Hotel Real Bananas')}
          {field('Día y hora de entrega (opcional)', deliveryAt, setDeliveryAt, '', { type: 'datetime-local' })}
          {field('Nombre del cliente (opcional)', customerName, setCustomerName, 'Solo se envía al confirmar, tras el anticipo')}
          {field('Resta por pagar $ (opcional)', amountDue, setAmountDue, '155', { inputMode: 'decimal' })}
          <PhoneField
            label="WhatsApp del cliente (opcional, 10 dígitos)"
            value={customerWhatsApp}
            onChange={setCustomerWhatsApp}
            placeholder="744 123 4567"
          />
          <PhoneField
            label="WhatsApp del repartidor (opcional, 10 dígitos)"
            value={courierWhatsApp}
            onChange={setCourierWhatsApp}
            placeholder="744 123 4567"
          />
          <p style={{ color: '#9ca3af', fontSize: 13, marginTop: -4 }}>
            Los WhatsApp solo los ve el administrador para coordinar; no aparecen
            en la página del cliente ni en la del repartidor.
          </p>
          {field(
            'Enlace de Google Maps del destino',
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
          {field('Ubicación del destino (obligatoria: lat, lng)', coords, setCoords, '16.8620, -99.8820', { inputMode: 'decimal' })}
          <div style={{ background: '#1c2220', borderRadius: 14, padding: 14, marginBottom: 12 }}>
            <b>Flujo repartidor · Tiempo 1: cotizar</b>
            <p style={{ color: '#9ca3af', fontSize: 13, margin: '6px 0 10px' }}>
              Antes del anticipo: le preguntas si puede entregar en el enlace de
              Google Maps a la hora indicada y cuánto cobra. No lleva nombre ni
              teléfono del cliente. Pega primero el enlace de Maps o las coordenadas.
            </p>
            <a
              href={whatsappHref(courierWhatsApp, courierQuoteMessage({
                orderRef: orderRef || 'Pedido Club BASA',
                destinationLabel,
                mapsUrl: formMapsUrl(),
                deliveryTime,
              }))}
              onClick={(e) => {
                if (!isMxPhone10OrEmpty(courierWhatsApp)) {
                  e.preventDefault();
                  setError('Faltan dígitos: el WhatsApp debe tener 10. Completa el número del repartidor antes de enviar.');
                } else if (!formMapsUrl()) {
                  e.preventDefault();
                  setError('Pega primero el enlace de Google Maps del destino (o las coordenadas) para cotizar con el repartidor.');
                }
              }}
              target="_blank"
              rel="noopener noreferrer"
              style={{ ...bigBtn, display: 'block', background: '#f59e0b', color: '#451a03' }}
            >
              💬 Cotizar con repartidor
            </a>
          </div>
          <button
            onClick={create}
            disabled={busy || mapsBusy}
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
                customerWhatsApp,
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
                courierWhatsApp,
              )}
              <div style={{ background: '#1c2220', borderRadius: 14, padding: 14 }}>
                <b>Flujo repartidor · Tiempo 2: confirmar</b>
                <p style={{ color: '#9ca3af', fontSize: 13, margin: '6px 0 10px' }}>
                  Úsalo cuando el cliente ya transfirió el anticipo: lleva su nombre,
                  teléfono, hora, destino, resta por pagar y el link del repartidor.
                </p>
                <a
                  href={whatsappHref(courierWhatsApp, courierConfirmMessage({
                    orderRef: orderRef || 'Pedido Club BASA',
                    customerName,
                    customerPhone10: customerWhatsApp,
                    deliveryTime,
                    destinationLabel,
                    mapsUrl: formMapsUrl() || googleMapsDirectionsUrl({
                      lat: Number(coords.split(',')[0]) || 0,
                      lng: Number(coords.split(',')[1]) || 0,
                    }),
                    amountDue: (() => { const a = parseAmount(amountDue); return a === 'invalid' ? null : a; })(),
                    courierUrl: links.courierUrl,
                  }))}
                  onClick={(e) => {
                    if (!isMxPhone10OrEmpty(courierWhatsApp)) {
                      e.preventDefault();
                      setError('Faltan dígitos: el WhatsApp debe tener 10. Completa el número del repartidor antes de enviar.');
                    }
                  }}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ ...bigBtn, display: 'block', background: '#16a34a', color: '#fff' }}
                >
                  ✅ Confirmar al repartidor
                </a>
              </div>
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
