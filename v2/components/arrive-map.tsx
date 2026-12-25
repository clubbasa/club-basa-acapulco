'use client';
import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Navigation, RotateCcw } from 'lucide-react';
import { ADDRESS, MAPS_URL, REFERENCE, WAZE_URL } from '@/lib/club';

/** Croquis animado de La Garita: se dibuja el camino, cae el pin y aparecen las referencias. */
export function ArriveMap() {
  const box = useRef<HTMLDivElement>(null);
  const [run, setRun] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setRun(1); io.disconnect(); } }, { threshold: 0.35 });
    if (box.current) io.observe(box.current);
    return () => io.disconnect();
  }, []);

  const copy = () => navigator.clipboard?.writeText(ADDRESS).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); });

  return (
    <div className="grid items-center gap-8 lg:grid-cols-[1.25fr_1fr]">
      <div ref={box} className="relative overflow-hidden rounded-3xl bg-[#FFF0D9] shadow-soft">
        <svg key={run} viewBox="0 0 600 420" className={`arrive w-full ${run ? 'go' : ''}`} role="img" aria-label="Croquis: Club BASA sobre Avenida Cuauhtémoc, a un lado del Oxxo y frente a la iglesia de La Garita">
          <g stroke="#fff" strokeWidth="12" fill="none" strokeLinecap="round">
            <path d="M40 40L250 150M150 0L190 110M330 0L350 90M480 0L430 130M0 330L150 420M380 420L470 300L600 280M90 420L170 300" />
          </g>
          <path d="M-20 350L620 40" stroke="#F4C873" strokeWidth="44" />
          <path d="M-20 350L620 40" stroke="#fff" strokeWidth="3" strokeDasharray="14 14" />
          <text transform="translate(40 310) rotate(-25.8)" className="maptext">Av. Cuauhtémoc</text>

          <g className="ref r1">
            <rect x="360" y="232" width="74" height="54" rx="8" fill="#F6DDB4" /><path d="M356 236L397 205l41 31z" fill="#9B2D1F" /><path d="M397 188v22M389 196h16" stroke="#9B2D1F" strokeWidth="4" />
            <text x="397" y="308" textAnchor="middle" className="maplabel">Iglesia de La Garita</text>
          </g>
          <g className="ref r2">
            <rect x="338" y="104" width="78" height="40" rx="8" fill="#C8102E" /><text x="377" y="131" textAnchor="middle" fill="#fff" fontWeight="800" fontSize="20">OXXO</text>
          </g>
          <g className="ref r3">
            <rect x="178" y="180" width="74" height="50" rx="6" fill="#3F8F5F" /><path d="M192 230v-38M208 230v-38M224 230v-38M240 230v-38" stroke="#FFF0D9" strokeWidth="3" />
            <text x="215" y="168" textAnchor="middle" className="maplabel">Fachada verde</text>
          </g>

          <path className="route" pathLength="1" d="M20 331L292 199" fill="none" stroke="#A64B00" strokeWidth="8" strokeLinecap="round" />

          <ellipse className="pulse" cx="300" cy="196" rx="30" ry="12" fill="none" stroke="#E5631B" strokeWidth="4" />
          <g className="pin">
            <path d="M300 196c-9-20-40-45-40-80a40 40 0 1 1 80 0c0 35-31 60-40 80z" fill="#E5631B" stroke="#fff" strokeWidth="4" />
            <circle cx="300" cy="116" r="24" fill="#fff" />
            <path d="M285 118h30l-5 18h-20z" fill="#8a5a41" /><path d="M282 119c-3-20 10-17 11-19 1-9 13-9 14 0 1 2 14-1 11 19z" fill="#d9a050" />
          </g>
          <text x="300" y="56" textAnchor="middle" className="maptitle">Club BASA</text>
        </svg>
        <button onClick={() => setRun((r) => r + 1)} aria-label="Repetir animación" className="absolute bottom-3 right-3 flex h-11 w-11 items-center justify-center rounded-full bg-white shadow"><RotateCcw size={18} aria-hidden /></button>
      </div>
      <div>
        <h2 className="display text-3xl font-semibold sm:text-4xl">Llega rápido al club</h2>
        <p className="mt-4 text-lg leading-8">{ADDRESS}</p>
        <p className="mt-1 text-ink/70">{REFERENCE}</p>
        <img src="/club/fachada.jpg" alt="Entrada de Club BASA: reja verde junto al Oxxo" width={911} height={512} loading="lazy" className="mt-4 w-full rounded-2xl" />
        <div className="mt-6 flex flex-wrap gap-3">
          <a href={MAPS_URL} target="_blank" rel="noreferrer" className="btn btn-toast"><Navigation size={18} aria-hidden /> Ir con Google Maps</a>
          <a href={WAZE_URL} target="_blank" rel="noreferrer" className="btn btn-ghost">Ir con Waze</a>
          <button onClick={copy} className="btn btn-ghost">{copied ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />} {copied ? 'Copiada' : 'Copiar dirección'}</button>
        </div>
      </div>
    </div>
  );
}
