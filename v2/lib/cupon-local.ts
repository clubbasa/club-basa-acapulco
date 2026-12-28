// El cupón ya validado se recuerda en este celular para ponerlo en el pedido.
import { VENCE } from './cupones-config';
const LLAVE = 'basa-cupon';
const DIAS = 7;

type Guardado = { codigo: string; whatsapp?: string; cuando: number };

export function guardarCupon(codigo: string, whatsapp: string) {
  localStorage.setItem(LLAVE, JSON.stringify({ codigo, whatsapp, cuando: Date.now() }));
}
function guardado(): Guardado | null {
  try {
    const c = JSON.parse(localStorage.getItem(LLAVE) || 'null') as Guardado | null;
    const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(new Date());
    return c && Date.now() - c.cuando < DIAS * 86400000 && hoy <= VENCE ? c : null;
  } catch {
    return null;
  }
}
export const leerCupon = (): string => String(guardado()?.codigo ?? '');
export const quitarCupon = () => localStorage.removeItem(LLAVE);

/** Pregunta al servidor si el cupón guardado sigue pendiente. Sin conexión se conserva: lo revisa el panel. */
export async function cuponYaNoSirve(): Promise<boolean> {
  const c = guardado();
  if (!c?.whatsapp) return false;
  try {
    const res = await fetch('/api/cupones/estado', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ codigo: c.codigo, whatsapp: c.whatsapp }) });
    return res.ok && (await res.json()).vigente === false;
  } catch {
    return false;
  }
}
