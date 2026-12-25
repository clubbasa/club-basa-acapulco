import Link from 'next/link';
import { Bike, MapPin, Star, Store } from 'lucide-react';
import { HeroVideo } from '@/components/hero-video';
import { CatalogGrid } from '@/components/catalog-grid';
import { OpenBadge } from '@/components/open-badge';
import { InstallButtons } from '@/components/install-buttons';
import { ArriveMap } from '@/components/arrive-map';
import { METHODS, REVIEW_URL, ROUTE_STOPS, waLink } from '@/lib/club';

const ICONS = { recoger: Store, ruta: MapPin, domicilio: Bike };

export default function Home() {
  return (
    <main>
      <section className="bg-gradient-to-b from-oat to-cream">
        <div className="container grid items-center gap-8 py-8 md:grid-cols-2 md:py-16">
          <div>
            <OpenBadge />
            <h1 className="display mt-5 text-[2.6rem] font-semibold leading-[1.05] sm:text-6xl">Panquecitos con proteína, <em className="text-mintdark">recién pedidos.</em></h1>
            <p className="mt-4 max-w-md text-lg leading-8 text-ink/75">Avena y proteína, sin harina, aceite ni azúcar refinada. $25 la pieza, $150 el six.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/menu" className="btn btn-toast">Hacer mi pedido</Link>
              <a href="#llegar" className="btn btn-ghost"><MapPin size={18} aria-hidden /> Cómo llegar</a>
            </div>
          </div>
          <div className="overflow-hidden rounded-[2rem] bg-white shadow-soft"><HeroVideo /></div>
        </div>
      </section>

      <section className="container py-12">
        <div className="flex items-end justify-between gap-4">
          <h2 className="display text-3xl font-semibold sm:text-4xl">Favoritos</h2>
          <Link href="/menu" className="py-2 font-bold text-toast underline">Ver menú completo</Link>
        </div>
        <div className="mt-6"><CatalogGrid /></div>
      </section>

      <section id="envios" className="scroll-mt-20 bg-oat/70 py-14">
        <div className="container">
          <h2 className="display text-3xl font-semibold sm:text-4xl">Recíbelo como te acomode</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {METHODS.map((m) => {
              const Icon = ICONS[m.id];
              return (
                <article key={m.id} className="panel flex flex-col">
                  <Icon size={28} aria-hidden className="text-mintdark" />
                  <h3 className="display mt-3 text-2xl font-semibold">{m.title}</h3>
                  <p className="font-bold text-toast">{m.price}</p>
                  <p className="mt-2 text-sm leading-6 text-ink/70">{m.detail}</p>
                  {m.id === 'ruta' && (
                    <ol className="mt-4 border-l-2 border-mint/50 pl-4 text-sm">
                      {ROUTE_STOPS.map((s) => <li key={s.id} className="py-1.5"><b className="block">{s.name}</b><span className="text-ink/60">{s.time}</span></li>)}
                    </ol>
                  )}
                  <Link href={`/carrito?envio=${m.id}`} className="btn btn-ghost mt-auto">Pedir así</Link>
                </article>
              );
            })}
          </div>
          <Link href="/envio" className="btn btn-toast mt-4 w-full md:w-auto">Calcular mi envío</Link>
          <details className="panel mt-4">
            <summary className="cursor-pointer font-bold">¿Cómo te mando mi ubicación por WhatsApp?</summary>
            <ol className="mt-3 list-decimal space-y-1 pl-5 text-ink/75">
              <li>Abre el chat de Club BASA y toca el clip o el signo «+».</li>
              <li>Elige «Ubicación».</li>
              <li>Toca «Enviar tu ubicación actual» y con eso cotizamos el envío.</li>
            </ol>
          </details>
        </div>
      </section>

      <section id="llegar" className="container scroll-mt-20 py-14"><ArriveMap /></section>

      <div className="container pb-8"><InstallButtons current="sitio" /></div>

      <section className="container pb-8">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="panel">
            <h2 className="display text-2xl font-semibold">Horario del club</h2>
            <dl className="mt-3 space-y-2">
              <div className="flex justify-between gap-4"><dt>Lunes a sábado</dt><dd className="text-right font-bold">7:00 a.m. a 1:00 p.m.<br />7:00 a 9:00 p.m.</dd></div>
              <div className="flex justify-between gap-4"><dt>Domingo</dt><dd className="font-bold">8:00 a.m. a 12:00 p.m.</dd></div>
            </dl>
            <p className="mt-3 text-sm text-ink/60">En días festivos puede cambiar.</p>
          </div>
          <div className="rounded-3xl bg-toast p-6 text-white">
            <p className="flex gap-1 text-gold" aria-hidden>{[0, 1, 2, 3, 4].map((i) => <Star key={i} size={20} fill="currentColor" />)}</p>
            <h2 className="display mt-2 text-2xl font-semibold">5.0 en Google</h2>
            <p className="mt-2 text-white/80">¿Ya probaste las malteadas y los panquecitos? Tu reseña nos ayuda mucho.</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <a href={REVIEW_URL} target="_blank" rel="noreferrer" className="btn bg-white text-toast">Dejar reseña</a>
              <a href={waLink('Hola Club BASA, tengo una pregunta.')} className="btn btn-wa">WhatsApp</a>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
