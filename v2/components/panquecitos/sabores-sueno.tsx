'use client';
import { useState } from 'react';
import { MessageCircle, Sparkles } from 'lucide-react';
import { waLink } from '@/lib/club';
import type { Sabor } from './data';

/** Color de fondo por sabor oficial; el texto siempre va en crema sobre tono oscuro. */
const TONOS: Record<string, { fondo: string; acento: string }> = {
  natural: { fondo: '#4A2C17', acento: '#F2C879' },
  arandano: { fondo: '#2E2148', acento: '#B9A7F2' },
  platano: { fondo: '#5C4310', acento: '#F9DF9E' },
  girasol: { fondo: '#54400E', acento: '#F2A900' },
  philadelphia: { fondo: '#5A3049', acento: '#F4C6D8' },
  nuez: { fondo: '#3B2417', acento: '#D9A066' },
  elote: { fondo: '#4F4A10', acento: '#E8D44D' },
};
const DEFECTO = { fondo: '#3B2417', acento: '#F2C879' };

/**
 * Página sueño de sabores: el panquecito héroe sobre pedestal, el nombre del
 * sabor en letras gigantes detrás y tarjetas de color; al tocar una cambian
 * foto, fondo y titular. El precio nunca se esconde ni se anima.
 */
export function SaboresSueno({ sabores, six, single }: { sabores: Sabor[]; six: number; single: number }) {
  const [elegido, setElegido] = useState<Sabor | null>(null);
  const sabor = elegido && sabores.some((s) => s.id === elegido.id) ? elegido : sabores[0];
  if (!sabor) return null;
  const tono = TONOS[sabor.id] ?? DEFECTO;

  return (
    <section
      aria-labelledby="sabores-sueno-titulo"
      className="overflow-hidden text-[#FFF6E6] motion-safe:transition-colors motion-safe:duration-500"
      style={{ background: `radial-gradient(120% 90% at 50% 0%, ${tono.fondo}, #1D120C 78%)` }}
    >
      <div className="container py-10 md:py-14">
        <p className="flex items-center gap-2 font-bold" style={{ color: tono.acento }}>
          <Sparkles size={18} aria-hidden /> Sabores que te hacen feliz
        </p>
        <h2 id="sabores-sueno-titulo" className="display mt-2 max-w-xl text-3xl font-semibold leading-tight sm:text-5xl">
          Un antojo que se arma a tu gusto
        </h2>
        <p className="mt-3 max-w-md leading-7 text-[#FFF6E6]/85">
          Toca un sabor y míralo en grande. Después armas tu six con los que quieras.
        </p>

        <div className="relative mx-auto mt-6 max-w-2xl text-center">
          <span
            aria-hidden
            className="display pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 select-none whitespace-nowrap text-[19vw] font-bold uppercase leading-none opacity-25 sm:text-[7.5rem]"
            style={{ color: tono.acento }}
          >
            {sabor.corta}
          </span>
          <div className="relative mx-auto w-56 sm:w-72">
            <img
              key={sabor.id}
              src={sabor.img}
              alt={`Panquecito de ${sabor.label} de Club BASA`}
              width={640}
              height={640}
              className="aspect-square w-full rounded-full border-4 object-cover shadow-2xl motion-safe:animate-[pq-acercar_.5s_ease_both]"
              style={{ borderColor: tono.acento }}
            />
            <span aria-hidden className="absolute -left-3 top-8 h-4 w-4 rounded-full opacity-80" style={{ background: tono.acento }} />
            <span aria-hidden className="absolute -right-2 top-20 h-3 w-3 rounded-full opacity-60" style={{ background: tono.acento }} />
            <span aria-hidden className="absolute right-6 top-2 h-2.5 w-2.5 rounded-full opacity-70" style={{ background: tono.acento }} />
          </div>
          <div aria-hidden className="mx-auto -mt-3 h-6 w-64 max-w-full rounded-[50%] bg-black/45 blur-[2px] sm:w-80" />
          <p aria-live="polite" className="relative mt-3">
            <b className="display text-2xl">{sabor.label}</b>
            <span className="block text-[#FFF6E6]/80">{sabor.corto}. {sabor.nota}</span>
            {sabor.alergeno && <span className="block text-sm font-bold" style={{ color: tono.acento }}>{sabor.alergeno}</span>}
          </p>
        </div>

        <div className="mx-auto mt-7 grid max-w-3xl grid-cols-4 gap-2 sm:gap-3 lg:grid-cols-7" role="group" aria-label="Elige un sabor para verlo en grande">
          {sabores.map((s) => {
            const t = TONOS[s.id] ?? DEFECTO;
            const activo = s.id === sabor.id;
            return (
              <button
                key={s.id}
                onClick={() => setElegido(s)}
                aria-pressed={activo}
                className="min-h-24 rounded-3xl p-2 text-center font-bold leading-tight text-[#FFF6E6] motion-safe:transition-transform motion-safe:active:scale-95"
                style={{
                  background: `linear-gradient(165deg, ${t.fondo}, #1D120C)`,
                  boxShadow: activo ? `0 0 0 3px ${t.acento}, 0 14px 30px rgba(0,0,0,.35)` : '0 8px 20px rgba(0,0,0,.25)',
                }}
              >
                <img src={s.img} alt="" width={160} height={160} loading="lazy" className="mx-auto aspect-square w-12 rounded-full object-cover sm:w-14" />
                <span className="mt-1.5 block text-[13px] sm:text-sm">{s.corta}</span>
              </button>
            );
          })}
        </div>

        <div className="mx-auto mt-7 flex max-w-3xl flex-col items-center gap-3 rounded-3xl bg-[#FFF6E6] p-4 text-center text-ink sm:flex-row sm:justify-between sm:text-left">
          <p className="leading-tight">
            <b className="display block text-2xl">Six ${six}</b>
            <span className="font-semibold text-ink/70">Anticipo $75 · Individual ${single} · Previo pedido</span>
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <a href="#six" className="pq-oro">Armar mi six</a>
            <a
              href={waLink(`Hola Club BASA, quiero un six de panquecitos con ${sabor.label}.`)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-12 items-center gap-2 rounded-full bg-wa px-5 font-bold text-white"
            >
              <MessageCircle size={19} aria-hidden /> WhatsApp
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
