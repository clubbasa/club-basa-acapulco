export type Movimiento = { id: string; tipo: 'compra' | 'canje' | 'correccion'; six: number; cambio: number; corregido?: boolean; motivo?: 'invitacion'; createdAt?: { toDate(): Date } };

export const fechaMovimiento = (m: Movimiento) => m.createdAt?.toDate().toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short' }) ?? '';
export const textoMovimiento = (m: Movimiento) => (m.tipo === 'canje' ? 'Six gratis' : m.tipo === 'correccion' ? 'Corrección' : m.motivo === 'invitacion' ? 'Invitaste a un amigo' : `${m.six} six`);
