// Al agregar al pedido: el producto vuela a «Pedido» y suena un «pop» corto, como en el video de intro.
let toque: { x: number; y: number } | null = null;
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', (e) => { toque = { x: e.clientX, y: e.clientY }; }, true);
  // Con teclado no hay toque: se parte del botón enfocado.
  window.addEventListener('keydown', () => { toque = null; }, true);
}

let audio: AudioContext | undefined;

/** Sonido generado en el momento (sin archivos): sube mientras vuela y hace «pop» al llegar. */
function sonar(llega: number) {
  try {
    audio ??= new AudioContext();
    void audio.resume();
    const ctx = audio, ahora = ctx.currentTime;
    const nota = (desde: number, hasta: number, inicio: number, dura: number, volumen: number) => {
      const osc = ctx.createOscillator(), gana = ctx.createGain(), t = ahora + inicio;
      osc.frequency.setValueAtTime(desde, t);
      osc.frequency.exponentialRampToValueAtTime(hasta, t + dura);
      gana.gain.setValueAtTime(0.0001, t);
      gana.gain.exponentialRampToValueAtTime(volumen, t + 0.008);
      gana.gain.exponentialRampToValueAtTime(0.0001, t + dura);
      osc.connect(gana).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dura);
    };
    if (llega > 0) nota(350, 1300, 0, llega, 0.05);
    nota(500, 1500, llega, 0.12, 0.16);
    nota(1568, 1568, llega + 0.05, 0.3, 0.07);
  } catch {}
}

const visible = (selector: string) => Array.from(document.querySelectorAll<HTMLElement>(selector)).find((el) => el.getBoundingClientRect().width > 0);

/** `hacia` cambia el destino: así las piezas del six caen en su hueco de la caja. */
export function efectoAgregar(imagen?: string, hacia?: HTMLElement | null) {
  const destino = hacia ?? visible('.tabbar a[href="/carrito"], header nav a[href="/carrito"]');
  const vuela = !!destino && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  sonar(vuela ? 0.6 : 0);
  if (!destino || !vuela) return;

  const foco = document.activeElement?.getBoundingClientRect();
  const origen = toque ?? (foco && foco.width ? { x: foco.x + foco.width / 2, y: foco.y + foco.height / 2 } : { x: innerWidth / 2, y: innerHeight / 2 });
  const caja = destino.getBoundingClientRect();
  const dx = caja.x + caja.width / 2 - origen.x, dy = caja.y + caja.height / 2 - origen.y;

  // Hacia un hueco de la caja la pieza es chica y llega casi de su tamaño.
  const lado = hacia ? 56 : 72, final = hacia ? Math.min(1, caja.width / lado) : 0.3;
  const foto = document.createElement('img');
  foto.src = imagen || '/icons/club-192.png';
  foto.alt = '';
  foto.dataset.vuela = '';
  foto.style.cssText = `position:fixed;left:${origen.x - lado / 2}px;top:${origen.y - lado / 2}px;width:${lado}px;height:${lado}px;object-fit:cover;border-radius:50%;border:3px solid #FFFAF0;box-shadow:0 12px 28px rgba(43,27,20,.35);z-index:90;pointer-events:none`;
  document.body.appendChild(foto);

  // Arco: sube un poco antes de caer en «Pedido».
  const cima = Math.min(0, dy) - 110;
  const vuelo = foto.animate(
    [
      { transform: 'translate(0,0) scale(1) rotate(0deg)' },
      { transform: `translate(${dx * 0.4}px,${cima}px) scale(1.1) rotate(150deg)`, offset: 0.4, easing: 'cubic-bezier(.5,0,.9,.6)' },
      { transform: `translate(${dx}px,${dy}px) scale(${final}) rotate(360deg)` },
    ],
    { duration: 600, easing: 'cubic-bezier(.3,.6,.6,1)', fill: 'forwards' },
  );
  const quitar = () => foto.remove();
  vuelo.onfinish = () => {
    quitar();
    destino.animate([{ transform: 'none' }, { transform: 'translateY(-8px) scale(1.18)' }, { transform: 'none' }], { duration: 320, easing: 'ease-out' });
  };
  vuelo.oncancel = quitar;
}
