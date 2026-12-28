// El cupón ya validado se recuerda en este celular para ponerlo en el pedido.
const LLAVE = 'basa-cupon';
const DIAS = 7;

export function guardarCupon(codigo: string) {
  localStorage.setItem(LLAVE, JSON.stringify({ codigo, cuando: Date.now() }));
}
export function leerCupon(): string {
  try {
    const c = JSON.parse(localStorage.getItem(LLAVE) || 'null');
    return c && Date.now() - c.cuando < DIAS * 86400000 ? String(c.codigo) : '';
  } catch {
    return '';
  }
}
export const quitarCupon = () => localStorage.removeItem(LLAVE);
