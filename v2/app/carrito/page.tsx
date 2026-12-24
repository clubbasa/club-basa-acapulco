'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Bike, LocateFixed, MapPin, Minus, Plus, Store, Trash2 } from 'lucide-react';
import { useCart } from '@/components/cart-provider';
import { ADDRESS, METHODS, ROUTE_FEE, ROUTE_STOPS, acapulcoNow, availableDays, clock, waLink, type Method, type Now } from '@/lib/club';

const ICONS = { recoger: Store, ruta: MapPin, domicilio: Bike };

export default function CartPage() {
  const { items, total, remove, setQty, clear } = useCart();
  const [now, setNow] = useState<Now | null>(null);
  const [method, setMethod] = useState<Method>('recoger');
  const [date, setDate] = useState('');
  const [time, setTime] = useState(0);
  const [stop, setStop] = useState('');
  const [name, setName] = useState('');
  const [place, setPlace] = useState('');
  const [location, setLocation] = useState('');
  const [locating, setLocating] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    setNow(acapulcoNow());
    setName(localStorage.getItem('basa-name') || '');
    const wanted = new URLSearchParams(window.location.search).get('envio');
    if (METHODS.some((m) => m.id === wanted)) setMethod(wanted as Method);
    const t = setInterval(() => setNow(acapulcoNow()), 60000);
    return () => clearInterval(t);
  }, []);

  const days = now ? availableDays(method, now) : [];
  const day = days.find((d) => d.date === date) ?? days[0];
  const slot = day?.times.includes(time) ? time : day?.times[0];
  const routeStop = ROUTE_STOPS.find((s) => s.id === stop && day?.stops.includes(s.id)) ?? ROUTE_STOPS.find((s) => day?.stops.includes(s.id));
  const fee = method === 'ruta' ? ROUTE_FEE : 0;
  const missing = !name.trim() ? 'Escribe tu nombre' : method === 'domicilio' && !location && !place.trim() ? 'Indica a dónde te lo llevamos' : '';

  const locate = () => {
    if (!navigator.geolocation) return setLocating('Tu navegador no comparte ubicación. Escribe la dirección.');
    setLocating('Buscando tu ubicación…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => { setLocation(`https://maps.google.com/?q=${coords.latitude.toFixed(6)},${coords.longitude.toFixed(6)}`); setLocating(''); },
      () => setLocating('No pudimos obtenerla. Escribe la dirección o compártela en el chat de WhatsApp.'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const message = () => {
    const m = METHODS.find((x) => x.id === method)!;
    return [
      `Hola Club BASA, soy ${name.trim()} y quiero pedir:`,
      ...items.map((i) => `• ${i.qty} x ${i.name} - $${i.qty * i.price}`),
      '',
      `Entrega: ${m.title}`,
      day && `Día: ${day.label} (${day.date})`,
      method === 'ruta' ? routeStop && `Punto: ${routeStop.name}, ${routeStop.time ?? 'hora por confirmar'}` : slot !== undefined && `Hora: ${clock(slot)}`,
      method === 'domicilio' && place.trim() && `Dirección: ${place.trim()}`,
      method === 'domicilio' && location && `Ubicación: ${location}`,
      notes.trim() && `Notas: ${notes.trim()}`,
      '',
      method === 'domicilio' ? `Productos: $${total} MXN (el envío se cotiza aparte)` : `Total: $${total + fee} MXN${fee ? ` (incluye $${fee} de envío)` : ''}`,
    ].filter((l) => l !== false && l !== undefined && l !== null).join('\n');
  };

  if (!items.length) {
    return (
      <main className="container py-20 text-center">
        <h1 className="display text-4xl font-semibold">Tu pedido está vacío</h1>
        <p className="mt-3 text-ink/70">Empieza por un six de panquecitos.</p>
        <Link href="/menu" className="btn btn-toast mt-6">Ver menú</Link>
      </main>
    );
  }

  return (
    <main className="container py-8 sm:py-12">
      <h1 className="display text-4xl font-semibold sm:text-5xl">Tu pedido</h1>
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
                <label className="field">Elige el punto
                  <select value={routeStop?.id ?? ''} onChange={(e) => setStop(e.target.value)}>{ROUTE_STOPS.filter((s) => day?.stops.includes(s.id)).map((s) => <option key={s.id} value={s.id}>{s.name} · {s.time ?? 'hora por confirmar'}</option>)}</select>
                </label>
              ) : (
                <label className="field">Hora
                  <select value={slot ?? ''} onChange={(e) => setTime(Number(e.target.value))}>{day?.times.map((t) => <option key={t} value={t}>{clock(t)}</option>)}</select>
                </label>
              )}
            </div>

            {method === 'domicilio' && (
              <div className="mt-4 space-y-3">
                <button type="button" onClick={locate} className={`btn w-full ${location ? 'btn-mint' : 'btn-ghost'}`}><LocateFixed size={18} aria-hidden /> {location ? 'Ubicación agregada' : 'Usar mi ubicación actual'}</button>
                {locating && <p role="status" className="text-sm text-ink/70">{locating}</p>}
                <label className="field">Dirección o referencias
                  <input value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Calle, colonia, color de la casa" />
                </label>
              </div>
            )}
          </fieldset>

          <section className="panel grid gap-4">
            <label className="field">Tu nombre
              <input value={name} autoComplete="given-name" onChange={(e) => { setName(e.target.value); localStorage.setItem('basa-name', e.target.value); }} />
            </label>
            <label className="field">Notas (sabores del six, alergias, cambios)
              <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </label>
          </section>
        </div>

        <aside className="h-fit rounded-3xl bg-toast p-6 text-white lg:sticky lg:top-24">
          <dl className="space-y-2 text-white/80">
            <div className="flex justify-between"><dt>Productos</dt><dd>${total}</dd></div>
            <div className="flex justify-between"><dt>Envío</dt><dd>{method === 'domicilio' ? 'Por cotizar' : fee ? `$${fee}` : 'Sin costo'}</dd></div>
          </dl>
          <div className="mt-3 flex items-baseline justify-between border-t border-white/20 pt-3"><span>Total</span><span className="display text-4xl font-semibold">${total + fee}</span></div>
          {missing || !day ? (
            <button disabled className="btn mt-5 w-full bg-white/15 text-white">{missing || 'Cargando horarios'}</button>
          ) : (
            <a href={waLink(message())} className="btn btn-wa mt-5 w-full">Enviar pedido por WhatsApp</a>
          )}
          <p className="mt-3 text-center text-sm text-white/70">Te confirmamos disponibilidad y pago en el chat.</p>
          <div className="mt-4 flex justify-between text-sm text-white/80"><Link href="/menu" className="py-2 underline">Seguir comprando</Link><button onClick={clear} className="py-2 underline">Vaciar</button></div>
        </aside>
      </div>
    </main>
  );
}
