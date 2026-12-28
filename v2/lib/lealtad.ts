import { FieldValue, type Firestore } from 'firebase-admin/firestore';

import { MAX_SIX_POR_REGISTRO, META_SELLOS, PREMIO } from './sellos-config.ts';
export { MAX_SIX_POR_REGISTRO, META_SELLOS, PREMIO };

export class LealtadError extends Error {
  status: number;
  constructor(message: string, status = 400) { super(message); this.status = status; }
}

export type Registro = { uid: string; tipo: 'compra' | 'canje' | 'correccion'; six?: number; folio: string; anula?: string; motivo?: 'invitacion' };

/** Suma, canjea o corrige sellos. El mismo folio enviado dos veces cuenta una sola vez. */
export async function registrar(db: Firestore, adminUid: string, r: Registro) {
  const admin = await db.doc(`admins/${adminUid}`).get();
  if (admin.data()?.enabled !== true) throw new LealtadError('No autorizado.', 403);
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(r.uid) || !/^[A-Za-z0-9_-]{8,64}$/.test(r.folio)) throw new LealtadError('Datos inválidos.');
  if (r.tipo !== 'compra' && r.tipo !== 'canje' && r.tipo !== 'correccion') throw new LealtadError('Datos inválidos.');
  const six = r.six ?? 0;
  if (r.tipo === 'correccion' && !/^[A-Za-z0-9_-]{8,64}$/.test(r.anula ?? '')) throw new LealtadError('Datos inválidos.');
  // El canje también lleva compra: el premio sale junto con otro six pagado.
  if (r.tipo !== 'correccion' && (!Number.isInteger(six) || six < 1 || six > MAX_SIX_POR_REGISTRO)) throw new LealtadError('Cantidad de six inválida.');

  const saldo = db.doc(`loyalty/${r.uid}`);
  const movimiento = saldo.collection('movements').doc(r.folio);
  return db.runTransaction(async (t) => {
    const [cliente, actual, previo] = await Promise.all([t.get(db.doc(`users/${r.uid}`)), t.get(saldo), t.get(movimiento)]);
    if (!cliente.exists) throw new LealtadError('Ese cliente no existe.', 404);
    const sellos: number = actual.data()?.sellos ?? 0;
    if (previo.exists) return { sellos, repetido: true };
    const cuando = FieldValue.serverTimestamp();
    if (r.tipo === 'correccion') {
      // No se borra nada: se anota el movimiento contrario y se marca el original.
      const original = saldo.collection('movements').doc(r.anula!);
      const o = (await t.get(original)).data();
      if (!o) throw new LealtadError('Ese movimiento no existe.', 404);
      if (o.tipo === 'correccion' || o.corregido) throw new LealtadError('Ese movimiento ya no se puede corregir.', 409);
      const nuevo = sellos - o.cambio;
      if (nuevo < 0) throw new LealtadError('Esos sellos ya se canjearon. Corrige primero el canje.', 409);
      t.set(saldo, { sellos: nuevo, updatedAt: cuando }, { merge: true });
      t.create(movimiento, { tipo: 'correccion', six: o.six, cambio: -o.cambio, anula: r.anula, by: adminUid, createdAt: cuando });
      t.update(original, { corregido: true });
      return { sellos: nuevo, repetido: false };
    }
    // Los sellos deben estar completos antes de la compra que acompaña al premio.
    // Esa compra suma sus sellos; el six gratis no suma.
    if (r.tipo === 'canje' && sellos < META_SELLOS) throw new LealtadError('Todavía no junta los sellos del premio.', 409);
    const cambio = r.tipo === 'canje' ? six - META_SELLOS : six;
    t.set(saldo, { sellos: sellos + cambio, updatedAt: cuando }, { merge: true });
    t.create(movimiento, { tipo: r.tipo, six, cambio, ...(r.motivo ? { motivo: r.motivo } : {}), ...(r.tipo === 'canje' ? { premio: PREMIO } : {}), by: adminUid, createdAt: cuando });
    return { sellos: sellos + cambio, repetido: false };
  });
}
