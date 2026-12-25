// Felicitación navideña de Club BASA. Vive del 24 al 26 de diciembre de 2026 (hora de Acapulco);
// después, esta dirección lleva sola al inicio. Es una página suelta, sin el encabezado del sitio.
export const dynamic = 'force-dynamic';

const FIN = Date.parse('2026-12-27T00:00:00-06:00');
const SITIO = 'https://menu.club-basa.com';
const TITULO = 'Feliz Navidad | Club BASA Acapulco';
const TEXTO = 'Gracias por acompañarnos este año. Que disfrutes estas fiestas con los tuyos.';
const WHATSAPP = 'https://wa.me/527445887237?text=' + encodeURIComponent('¡Feliz Navidad, Club BASA! Vi su felicitación.');

const COLORES = ['#ffd98a', '#fff3d6', '#a8e0cf', '#ff9a7a'];

function arbol() {
  // Tres pisos de ramas, de abajo hacia arriba para que cada uno tape al anterior.
  const pisos: [number, number, number, string][] = [
    [250, 440, 170, '#3f7565'], [165, 340, 138, '#57907e'], [90, 235, 104, '#78a89a'],
  ];
  const ramas = pisos.map(([punta, base, medio, color]) => {
    let borde = `M200 ${punta}Q${200 + medio * .45} ${base - 45} ${200 + medio} ${base}`;
    for (let i = 1; i <= 5; i++) {
      const x = 200 + medio - (i * medio * 2) / 5;
      borde += `Q${x + medio / 5} ${base + 20} ${x} ${base}`;
    }
    return `<path d="${borde}Q${200 - medio * .45} ${base - 45} 200 ${punta}Z" fill="${color}"/>`;
  }).join('');

  // Guirnaldas de luces: cada fila es una curva colgante sobre el árbol.
  const filas: [number, number, number, number][] = [
    [160, 205, 43, 5], [235, 290, 62, 6], [320, 362, 100, 8], [385, 432, 135, 10],
  ];
  const grupos = ['', '', ''];
  let cables = '';
  let n = 0;
  for (const [y1, y2, medio, cuantas] of filas) {
    const x0 = 200 - medio, x2 = 200 + medio, cy = y2 + 18;
    cables += `<path d="M${x0} ${y1}Q200 ${cy} ${x2} ${y2 - 12}" fill="none" stroke="#f1d9a8" stroke-width="1" opacity=".45"/>`;
    for (let i = 0; i < cuantas; i++, n++) {
      const t = (i + .5) / cuantas, u = 1 - t;
      const x = (u * u * x0 + 2 * u * t * 200 + t * t * x2).toFixed(1);
      const y = (u * u * y1 + 2 * u * t * cy + t * t * (y2 - 12)).toFixed(1);
      const c = COLORES[n % COLORES.length];
      grupos[n % 3] += `<circle cx="${x}" cy="${y}" r="11" fill="${c}" opacity=".24"/><circle cx="${x}" cy="${y}" r="4.6" fill="${c}"/>`;
    }
  }

  const panque = (x: number, y: number, s: number) =>
    `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-22 0H22L16 30H-16Z" fill="#8a5a41"/><path d="M-12 2L-9 29M0 2V29M12 2L9 29" stroke="#f5ebdd" stroke-width="2" opacity=".45"/><path d="M-26 3C-30-12-17-17-13-15C-12-28 12-28 13-15C18-18 30-12 26 3Z" fill="#d9a050"/><circle cx="-9" cy="-10" r="3" fill="#4a3a6b"/><circle cx="8" cy="-14" r="3" fill="#4a3a6b"/><circle cx="14" cy="-4" r="2.6" fill="#6b4634"/></g>`;

  return `<svg class="arbol" viewBox="0 0 400 510" role="img" aria-label="Árbol de Navidad con luces, una estrella y panquecitos al pie">
<ellipse cx="200" cy="490" rx="178" ry="14" fill="#000" opacity=".25"/>
<path d="M184 440h32v48h-32z" fill="#6b4634"/>${ramas}${cables}
${grupos.map((g, i) => `<g class="luz l${i}">${g}</g>`).join('')}
<circle class="halo" cx="200" cy="80" r="44" fill="url(#brillo)"/>
<defs><radialGradient id="brillo"><stop offset="0" stop-color="#ffe3a3" stop-opacity=".9"/><stop offset="1" stop-color="#ffe3a3" stop-opacity="0"/></radialGradient></defs>
<path d="M200 50l8.2 19.700 21.300 1.700-16.200 13.900 4.900 20.800-18.200-11.100-18.200 11.100 4.900-20.800-16.200-13.900 21.300-1.700z" fill="#ffd26a"/>
${panque(92, 458, 1)}${panque(146, 466, .78)}${panque(262, 464, .86)}${panque(318, 458, 1)}
</svg>`;
}

const nieve = Array.from({ length: 34 }, (_, i) =>
  `<circle cx="${(i * 137.5) % 100}%" cy="${(i * 61.8) % 100}%" r="${1 + (i % 3) * .5}" class="luz l${i % 3}"/>`).join('');

const pagina = `<!doctype html>
<html lang="es-MX"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${TITULO}</title>
<meta name="description" content="${TEXTO}">
<meta name="theme-color" content="#2b1b13">
<link rel="canonical" href="${SITIO}/navidad">
<meta property="og:type" content="website"><meta property="og:locale" content="es_MX"><meta property="og:site_name" content="Club BASA Acapulco">
<meta property="og:title" content="${TITULO}"><meta property="og:description" content="${TEXTO}"><meta property="og:url" content="${SITIO}/navidad">
<meta property="og:image" content="${SITIO}/navidad/og.jpg"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Feliz Navidad de Club BASA Acapulco">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${SITIO}/navidad/og.jpg">
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;min-height:100svh;display:flex;flex-direction:column;background:radial-gradient(120% 80% at 50% 60%,#5a3a2a,#2b1b13 70%);color:#fffdf9;font-family:Arial,sans-serif;text-align:center}
.nieve{position:fixed;inset:0;width:100%;height:100%;fill:#fff8ea;opacity:.55;pointer-events:none}
header{padding:18px 16px 0;font:700 24px/1.2 Georgia,serif;position:relative}
header a{color:#fffdf9;text-decoration:none}header span{color:#9fcabd}
main{flex:1;display:grid;grid-template-columns:minmax(0,1fr);align-content:center;justify-items:center;padding:8px 16px 24px;position:relative}
h1{margin:6px 0 0;font:700 clamp(42px,11vw,76px)/1.05 Georgia,serif;color:#ffe3a3}
p{margin:10px auto 0;max-width:30ch;font-size:18px;line-height:1.5;color:#f5ebdd}
.arbol{display:block;width:min(100%,420px);height:min(42svh,520px);margin:4px 0}
.acciones{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}
.btn{display:inline-flex;align-items:center;gap:8px;min-height:48px;padding:12px 22px;border:2px solid #e2b15c;border-radius:999px;background:#e2b15c;color:#2b1b13;font:700 16px/1.2 Arial,sans-serif;text-decoration:none;cursor:pointer}
.btn.linea{background:transparent;color:#fffdf9;border-color:#9fcabd}
#sonido{margin-top:12px;border:0;min-height:44px;background:rgba(255,253,249,.12);color:#fffdf9;font-weight:400;font-size:15px}
#sonido[hidden]{display:none}#sonido[data-on=true] .no,#sonido[data-on=false] .si{display:none}
a:focus-visible,button:focus-visible{outline:3px solid #fff;outline-offset:3px}
.luz{animation:titila 2.4s ease-in-out infinite}.l1{animation-delay:-.8s}.l2{animation-delay:-1.6s}
.halo{animation:titila 3s ease-in-out infinite}
@keyframes titila{0%,100%{opacity:1}50%{opacity:.3}}
@media(prefers-reduced-motion:reduce){.luz,.halo{animation:none}}
@media(min-width:900px) and (orientation:landscape){
main{grid-template-columns:auto auto;justify-content:center;column-gap:64px;text-align:left}
.texto{grid-column:1;align-self:end}.pie{grid-column:1;align-self:start;margin-top:26px}
.arbol{grid-column:2;grid-row:1/3;width:auto;height:min(80svh,640px)}
p{margin-left:0}.texto,.pie{justify-self:start}.acciones{justify-content:flex-start}}
</style></head><body>
<svg class="nieve" aria-hidden="true">${nieve}</svg>
<header><a href="/">Club BASA <span>Acapulco</span></a></header>
<main>
<div class="texto"><h1>Feliz Navidad</h1><p>${TEXTO}</p></div>
${arbol()}
<div class="pie"><div class="acciones"><a class="btn" href="/">Ir a Club BASA</a><a class="btn linea" href="${WHATSAPP}">Saludar por WhatsApp</a></div>
<button id="sonido" class="btn" type="button" hidden><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path class="si" d="M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/><path class="no" d="M16 9.500l5 5m0-5l-5 5"/></svg><span>Activar sonido</span></button></div>
</main>
<script>if(Date.now()>=${FIN})location.replace('/')</script>
<script src="/navidad/campanitas.js" defer></script>
<script>(function(){function c(t){if(!navigator.webdriver&&localStorage.getItem('basa-nocontar')!=='1')navigator.sendBeacon('/api/contar',JSON.stringify({tipo:t,pagina:'navidad'}))}if(!sessionStorage.getItem('basa-visita')){sessionStorage.setItem('basa-visita','1');c('visita')}document.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('a[href^="https://wa.me/"]'))c('mensaje')},true)})()</script>
</body></html>`;

export function GET(request: Request) {
  if (Date.now() >= FIN) return Response.redirect(new URL('/', request.url), 307);
  return new Response(pagina, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}
