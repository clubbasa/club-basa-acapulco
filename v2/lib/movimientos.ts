export type Movimiento = { id: string; tipo: 'compra' | 'canje' | 'correccion' | 'ajuste'; anula?: string; nota?: string; six: number; cambio: number; corregido?: boolean; motivo?: 'invitacion'; createdAt?: { toDate(): Date } };

export const fechaMovimiento = (m: Movimiento, conHora = false) => m.createdAt?.toDate().toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short', ...(conHora ? { hour: 'numeric', minute: '2-digit' } : {}) }) ?? '';
export const textoMovimiento = (m: Movimiento) => (m.tipo === 'canje' ? 'Six gratis' : m.tipo === 'correccion' ? 'Corrección' : m.tipo === 'ajuste' ? 'Ajuste' : m.motivo === 'invitacion' ? 'Invitaste a un amigo' : `${m.six} six`);
/** En el panel se habla del cliente en tercera persona. */
export const textoAdmin = (m: Movimiento) => (m.motivo === 'invitacion' && m.tipo === 'compra' ? 'Invitó a un amigo' : m.tipo === 'compra' ? `Compra de ${m.six} six` : textoMovimiento(m));
/** Con los movimientos del más nuevo al más viejo, cuántos sellos quedaron después de cada uno. */
export function conSaldo(movimientos: Movimiento[], actual: number) {
  let saldo = actual;
  return movimientos.map((m) => { const fila = { ...m, saldo }; saldo -= m.cambio; return fila; });
}
