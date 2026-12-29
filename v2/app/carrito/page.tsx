'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Bike, MapPin, Minus, Plus, Store, Trash2 } from 'lucide-react';
import { AvisoNocturno } from '@/components/aviso-nocturno';
import { useCart } from '@/components/cart-provider';
import { CuponPedido } from '@/components/cupon-pedido';
import { cuponYaNoSirve, leerCupon, quitarCupon } from '@/lib/cupon-local';
import { ponerAlDia } from '@/lib/carrito-al-dia';
import { useCatalogo } from '@/lib/use-catalogo';
import { ShippingOptions, spotUrl, type Spot } from '@/components/shipping-options';
import { CARRIERS, economicoAt, kmFromClub, priceLabel, shippingPrice, type CarrierId } from '@/lib/envios';
import { ADDRESS, METHODS, ROUTE_FEE, ROUTE_STOPS, acapulcoNow, availableDays, clock, soloEntrega, waLink, type Method, type Now } from '@/lib/club';
import { MAX_SIX_PROMOCION } from '@/lib/cupones-config';

const ICONS = { recoger: Store, ruta: MapPin, domicilio: Bike };
const QUOTE_STORAGE_KEY = 'basa-cotiza-envio';

export default function CartPage() {
  const { items, total, remove, setQty, clear, replace } = useCart();
  const catalogo = useCatalogo();
  const [nota, setNota] = useState('');
  const [avisoCupon, setAvisoCupon] = useState('');
  const [now, setNow] = useState<Now | null>(null);
  const [method, setMethod] = useState<Method>('recoger');
  const [date, setDate] = useState('');
  const [time, setTime] = useState(0);
  const [stop, setStop] = useState('');
  const [name, setName] = useState('');
  const [place, setPlace] = useState('');
  const [spot, setSpot] = useState<Spot | null>(null);
  const [carrierId, setCarrierId] = useState<CarrierId>('club');
  const [notes, setNotes] = useState('');
  const [cupon, setCupon] = useState('');
  const [saboresExtra, setSaboresExtra] = useState<string[]>([]);
  const campoNombre = useRef<HTMLInputElement>(null);
  const campoLugar = useRef<HTMLInputElement>(null);
  const ventana = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    setNow(acapulcoNow());
    setName(localStorage.getItem('basa-name') || '');
    setCupon(leerCupon());
    const wanted = new URLSearchParams(window.location.search).get('envio');
    const hasMethodOverride = METHODS.some((m) => m.id === wanted);
    if (hasMethodOverride) setMethod(wanted as Method);
    try {
      const saved = JSON.parse(sessionStorage.getItem(QUOTE_STORAGE_KEY) || 'null');
      const validSpot = saved?.spot && Number.isFinite(saved.spot.lat) && Number.isFinite(saved.spot.lng)
        && saved.spot.lat >= -90 && saved.spot.lat <= 90 && saved.spot.lng >= -180 && saved.spot.lng <= 180;
      const validCarrier = CARRIERS.some((carrier) => carrier.id === saved?.carrier);
      const validTimestamp = Number.isFinite(saved?.saved);
      if (validSpot && validCarrier && validTimestamp) {
        setSpot(saved.spot);
        setCarrierId(saved.carrier as CarrierId);
        if (!hasMethodOverride) setMethod('domicilio');
      }
    } catch {}
    const t = setInterval(() => setNow(acapulcoNow()), 60000);
    // Al volver de WhatsApp días después, el cupón puede estar ya cobrado.
    const revisarCupon = () => {
      if (document.visibilityState !== 'visible') return;
      cuponYaNoSirve().then((si) => {
        if (!si) return;
        quitarCupon();
        setCupon('');
        setAvisoCupon('Quitamos tu cupón: ya se usó o ya no está vigente.');
      });
    };
    revisarCupon();
    document.addEventListener('visibilitychange', revisarCupon);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', revisarCupon); };
  }, []);

  useEffect(() => {
    if (!catalogo) return;
    const r = ponerAlDia(items, catalogo);
    if (!r.cambio) return;
    replace(r.items);
    setNota(r.nota);
  }, [catalogo, items, replace]);

  const km = spot ? kmFromClub(spot.lat, spot.lng) : null;
  const far = km !== null && priceLabel('club', km) === 'Consultar';
  const days = now ? availableDays(method, now, far) : [];
  const day = days.find((d) => d.date === date) ?? days[0];
  const slot = day?.times.includes(time) ? time : day?.times[0];
  const soloRecoger = method === 'recoger' && !!day && slot !== undefined && soloEntrega(day.date, slot);
  const routeStop = ROUTE_STOPS.find((s) => s.id === stop && day?.stops.includes(s.id)) ?? ROUTE_STOPS.find((s) => day?.stops.includes(s.id));
  // El económico solo se ofrece si el día y la hora pedidos caen en su horario.
  const economico = !far && !!day && slot !== undefined && economicoAt(new Date(`${day.date}T12:00:00Z`).getUTCDay(), slot);
  const shipId: CarrierId = economico ? carrierId : 'chihua';
  const carrier = CARRIERS.find((c) => c.id === shipId)!;
  const quote = method === 'domicilio' ? shippingPrice(shipId, km) : null;
  const fee = method === 'ruta' ? ROUTE_FEE : quote ?? 0;
  const location = spot ? spotUrl(spot) : '';
  const cantidadSix = Math.min(items.filter((i) => i.id.startsWith('six')).reduce((sum, i) => sum + i.qty, 0), MAX_SIX_PROMOCION);
  const haySix = cantidadSix > 0;
  const missing = !name.trim() ? 'Escribe tu nombre' : method === 'domicilio' && !location && !place.trim() ? 'Indica a dónde te lo llevamos' : '';

  // Lleva al dato que falta, en lugar de dejar el botón apagado.
  const irAlFaltante = () => {
    const campo = (name.trim() ? campoLugar : campoNombre).current;
    campo?.focus({ preventScroll: true });
    campo?.scrollIntoView({ block: 'center' });
  };

  const message = () => {
    const m = METHODS.find((x) => x.id === method)!;
    return [
      `Hola Club BASA, soy ${name.trim()} y quiero ${method === 'ruta' ? 'pedir' : 'solicitar (por confirmar)'}:`,
      ...items.map((i) => `• ${i.qty} x ${i.name} - $${i.qty * i.price}`),
      cupon && haySix && `Cupón: ${cupon} (${cantidadSix} ${cantidadSix === 1 ? 'panquecito extra gratis' : 'panquecitos extra gratis'}${saboresExtra.slice(0, cantidadSix).filter(Boolean).length ? `: ${saboresExtra.slice(0, cantidadSix).filter(Boolean).join(', ')}` : ''})`,
      '',
      `Entrega: ${m.title}`,
      day && `Día: ${day.label} (${day.date})`,
      method === 'ruta' ? routeStop && `Punto: ${routeStop.name}, ${routeStop.time}` : slot !== undefined && `Hora preferida: ${clock(slot)}${soloRecoger ? ' (solo entrega, con el club cerrado al público)' : ''}`,
      method === 'domicilio' && `Tipo de envío: ${economico ? carrier.name : 'Envío a domicilio'}${km !== null ? ` (a ${km.toFixed(1)} km del club)` : ''}`,
      method === 'domicilio' && quote !== null && `Envío estimado: $${quote} (por confirmar)`,
      method === 'domicilio' && place.trim() && `Dirección: ${place.trim()}`,
      method === 'domicilio' && location && `Ubicación: ${location}`,
      notes.trim() && `Notas: ${notes.trim()}`,
      method === 'domicilio' && 'Entiendo que hora y costo se confirman según disponibilidad.',
      method === 'ruta' && 'Quedo en espera de su confirmación para el punto.',
      method === 'recoger' && (soloRecoger ? 'No paso por mi pedido hasta que me confirmen la hora.' : 'Quedo en espera de su confirmación de la hora.'),
      '',
      method === 'domicilio' && quote === null ? `Productos: $${total} MXN (el envío se cotiza aparte)` : `Total${method === 'domicilio' ? ' estimado' : ''}: $${total + fee} MXN${fee ? ` (incluye $${fee} de envío)` : ''}`,
    ].filter((l) => l !== false && l !== undefined && l !== null).join('\n');
  };

  if (!items.length) {
    return (
      <main className="container py-20 text-center">
        <h1 className="display text-4xl font-semibold">Tu pedido está vacío</h1>
        <p className="mt-3 text-ink/70">Empieza por un six de panquecitos.</p>
        {nota && <p role="status" className="mx-auto mt-4 max-w-md rounded-2xl bg-oat p-4 font-bold">{nota}</p>}
        <Link href="/menu" className="btn btn-toast mt-6">Ver menú</Link>
      </main>
    );
  }

  return (
    <main className="container py-8 sm:py-12">
      <h1 className="display text-4xl font-semibold sm:text-5xl">Tu pedido</h1>
      {[nota, avisoCupon].filter(Boolean).map((t) => <p key={t} role="status" className="mt-4 rounded-2xl bg-oat p-4 font-bold">{t}</p>)}
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <section className="panel divide-y divide-toast/10">
            {items.map((i) => (
              <div key={i.id} className="flex flex-wrap items-center gap-3 py-4 first:pt-0 last:pb-0">
                <div className="min-w-0 basis-full sm:basis-0 sm:flex-1"><h2 className="font-bold leading-snug">{i.name}</h2><p className="text-sm text-ink/60">${i.price} c/u</p></div>
                <div className="stepper">
                  <button onClick={() => setQty(i.id, i.qty - 1)} aria-label={`Quitar uno de ${i.name}`}><Minus size={16} aria-hidden /></button>
                  <span>{i.qty}</span>
                  <button onClick={() => setQty(i.id, i.qty + 1)} aria-label={`Agregar uno de ${i.name}`}><Plus size={16} aria-hidden /></button>
                </div>
                <strong className="ml-auto w-16 text-right">${i.price * i.qty}</strong>
                <button onClick={() => remove(i.id)} aria-label={`Eliminar ${i.name}`} className="flex h-11 w-11 items-center justify-center text-ink/50 hover:text-toast"><Trash2 size={18} aria-hidden /></button>
              </div>
            ))}
          </section>

          <fieldset className="panel">
            <legend className="sr-only">¿Cómo quieres recibirlo?</legend>
            <h2 className="display text-xl font-semibold">¿Cómo quieres recibirlo?</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {METHODS.map((m) => {
                const Icon = ICONS[m.id];
                return (
                  <label key={m.id} className="cursor-pointer">
                    <input type="radio" name="metodo" className="peer sr-only" checked={method === m.id} onChange={() => setMethod(m.id)} />
                    <span className="flex h-full items-center gap-3 rounded-2xl border-2 border-toast/10 p-4 peer-checked:border-toast peer-checked:bg-oat/60 peer-focus-visible:ring-2 peer-focus-visible:ring-mint sm:flex-col sm:items-start">
                      <Icon size={22} aria-hidden className="text-mintdark" />
                      <span><b className="block">{m.title}</b><span className="text-sm text-ink/60">{m.price}</span></span>
                    </span>
                  </label>
                );
              })}
            </div>
            <p className="mt-3 text-sm leading-6 text-ink/70">{METHODS.find((m) => m.id === method)!.detail}{method === 'recoger' && ` Estamos en ${ADDRESS}`}</p>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="field">Día
                <select value={day?.date ?? ''} onChange={(e) => setDate(e.target.value)}>{days.map((d) => <option key={d.date} value={d.date}>{d.label}</option>)}</select>
              </label>
              {method === 'ruta' ? (
                <div className="space-y-2">
                  <label className="field">Elige el punto
                  <select value={routeStop?.id ?? ''} onChange={(e) => setStop(e.target.value)}>{ROUTE_STOPS.filter((s) => day?.stops.includes(s.id)).map((s) => <option key={s.id} value={s.id}>{s.name} · {s.time}</option>)}</select>
                </label>
                  <p className="text-sm text-ink/70">Agenda un día antes, o mínimo 2 horas antes del punto, para programar la ruta. Te confirmamos por WhatsApp.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  <label className="field">Hora
                    <select value={slot ?? ''} onChange={(e) => setTime(Number(e.target.value))}>{day?.times.map((t) => <option key={t} value={t}>{clock(t)}{method === 'recoger' && day && soloEntrega(day.date, t) ? ' · solo entrega' : ''}</option>)}</select>
                  </label>
                  {soloRecoger && <p role="status" className="rounded-xl bg-oat p-3 text-sm font-bold">A esa hora el club está cerrado al público: solo hay una persona para entregar pedidos. Espera nuestra confirmación por WhatsApp antes de venir.</p>}
                  {method === 'domicilio' && <AvisoNocturno />}
                  {method === 'recoger' && <p className="text-sm text-ink/70">Hacemos tus panquecitos al momento y sin conservadores: pídelos al menos 1 hora antes y te confirmamos la hora por WhatsApp. Recoge desde las 8 a.m.; elaboramos de 7 a.m. a 2 p.m. y por la tarde, previa confirmación.</p>}
                </div>
              )}
            </div>

            {method === 'domicilio' && (
              <div className="mt-4 space-y-3">
                <ShippingOptions spot={spot} onSpot={setSpot} value={shipId} onChange={setCarrierId} economico={economico} />
                <label className="field">Dirección o referencias
                  <input ref={campoLugar} value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Calle, colonia, color de la casa" />
                </label>
              </div>
            )}
          </fieldset>

          <section className="panel grid gap-4">
            <label className="field">Tu nombre
              <input ref={campoNombre} value={name} autoComplete="given-name" onChange={(e) => { setName(e.target.value); localStorage.setItem('basa-name', e.target.value); }} />
            </label>
            <label className="field">Notas (alergias, cambios)
              <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </label>
            <CuponPedido cupon={cupon} onCupon={setCupon} nombre={name} cantidadSix={cantidadSix} saboresExtra={saboresExtra} onSabores={setSaboresExtra} />
          </section>
        </div>

        <aside className="h-fit rounded-3xl bg-toast p-6 text-white lg:sticky lg:top-24">
          <dl className="space-y-2 text-white/80">
            <div className="flex justify-between"><dt>Productos</dt><dd>${total}</dd></div>
            <div className="flex justify-between"><dt>Envío</dt><dd>{method === 'domicilio' ? (quote === null ? 'Por cotizar' : `Aprox. $${quote}`) : fee ? `$${fee}` : 'Sin costo'}</dd></div>
          </dl>
          <div className="mt-3 flex items-baseline justify-between border-t border-white/20 pt-3"><span>Total</span><span className="display text-4xl font-semibold">${total + fee}</span></div>
          {!day ? (
            <button disabled className="btn mt-5 w-full bg-white/15 text-white">Cargando horarios</button>
          ) : missing ? (
            <button onClick={irAlFaltante} className="btn mt-5 w-full bg-white text-toast">{missing}</button>
          ) : (
            <a href={waLink(message())} data-cuenta="pedido" className="btn btn-wa mt-5 w-full">{method === 'domicilio' ? 'Solicitar envío por WhatsApp' : 'Enviar pedido por WhatsApp'}</a>
          )}
          <p className="mt-3 text-center text-sm text-white/70">{method === 'domicilio' ? 'Es una solicitud: el envío queda en firme cuando te confirmemos hora y costo.' : 'Te confirmamos disponibilidad y pago en el chat.'}</p>
          <div className="mt-4 flex justify-between text-sm text-white/80"><Link href="/menu" className="py-2 underline">Seguir comprando</Link><button onClick={() => ventana.current?.showModal()} className="py-2 underline">Vaciar</button></div>
        </aside>
      </div>
      <dialog ref={ventana} className="sheet" aria-labelledby="vaciar-pregunta">
        <div className="grid gap-3 p-5 text-center">
          <p id="vaciar-pregunta" className="display text-2xl font-semibold">¿Borrar todo tu pedido?</p>
          <button onClick={clear} className="btn btn-toast w-full text-lg">Sí, borrar</button>
          <button onClick={() => ventana.current?.close()} className="btn btn-ghost w-full text-lg">No, regresar</button>
        </div>
      </dialog>
    </main>
  );
}
