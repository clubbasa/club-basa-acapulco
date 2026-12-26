// Sonidos cortos estilo video (WebAudio, sin archivos). Solo tras interacción
// del usuario (se llaman desde toques/clics) y nunca con movimiento reducido.
let ctx: AudioContext | null = null;
function tone(freq: number, dur: number, type: OscillatorType, gainPeak: number, delay = 0) {
  if (typeof window === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator(); const gain = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(60, freq * 0.55), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(gainPeak, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ctx.destination); osc.start(t0); osc.stop(t0 + dur + 0.02);
  } catch { /* sin audio: la página sigue igual */ }
}
export const soundAdd = () => tone(620, 0.14, 'sine', 0.12);
export const soundArrive = () => { tone(880, 0.12, 'triangle', 0.10); tone(1174, 0.16, 'triangle', 0.09, 0.09); };
export const soundOpen = () => tone(440, 0.10, 'sine', 0.07);
