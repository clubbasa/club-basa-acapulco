import { randomInt } from 'node:crypto';
import { FieldValue, type Firestore } from 'firebase-admin/firestore';

import { MAX_INVITADOS_AL_MES, MAX_SIX_PROMOCION, VENCE } from './cupones-config.ts';
import { registrar } from './lealtad.ts';

/** Fuera de producción se usan colecciones aparte y no se ponen sellos reales. */
export type Entorno = { prueba: boolean };
export const entorno = (): Entorno => ({ prueba: process.env.VERCEL_ENV !== 'production' });

export class CuponError extends Error {
  status: number;
  constructor(message: string, status = 400) { super(message); this.status = status; }
}

export type Estado = 'pendiente' | 'pagado' | 'cancelado';

const col = (db: Firestore, nombre: string, e: Entorno) => db.collection(e.prueba ? `${nombre}_preview` : nombre);
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sin 0, O, 1, I, L
const hoy = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Mexico_City' }).format(d);

/** «basa 7k4m2p», «BASA-7K4M2P» y «7k4m2p» son el mismo código. */
export function limpiarCodigo(texto: string) {
  const t = texto.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^BASA/, '');
  return t.length === 6 ? `BASA-${t}` : '';
}
/** Últimos 10 dígitos: con o sin +52 es el mismo WhatsApp. */
export function limpiarWhatsapp(texto: string) {
  const d = texto.replace(/\D/g, '');
  return d.length >= 10 && d.length <= 13 ? d.slice(-10) : '';
}

/** El código personal de un cliente con cuenta; se crea la primera vez. */
export async function miCodigo(db: Firestore, e: Entorno, uid: string) {
  const mio = col(db, 'invitadores', e).doc(uid);
  return db.runTransaction(async (t) => {
    const [previo, cliente] = await Promise.all([t.get(mio), t.get(db.doc(`users/${uid}`))]);
    if (previo.exists) return previo.data()!.codigo as string;
    if (!cliente.exists) throw new CuponError('Primero completa tu registro en Mi cuenta.', 404);
    const codigo = `BASA-${Array.from({ length: 6 }, () => LETRAS[randomInt(LETRAS.length)]).join('')}`;
    const creado = FieldValue.serverTimestamp();
    t.create(col(db, 'codigos', e).doc(codigo), { uid, createdAt: creado });
    t.create(mio, { codigo, createdAt: creado });
    return codigo;
  });
}

/** El amigo registra su cupón. Queda pendiente hasta que se confirme su pago. */
export async function canjear(db: Firestore, e: Entorno, datos: { codigo: string; nombre: string; whatsapp: string }, ahora = new Date()) {
  const codigo = limpiarCodigo(datos.codigo);
  const whatsapp = limpiarWhatsapp(datos.whatsapp);
  const nombre = datos.nombre.trim().slice(0, 60);
  if (!codigo) throw new CuponError('Revisa tu código. Se ve así: BASA-7K4M2P.');
  if (!nombre) throw new CuponError('Escribe tu nombre.');
  if (!whatsapp) throw new CuponError('Escribe tu WhatsApp a 10 dígitos.');
  if (hoy(ahora) > VENCE) throw new CuponError('Esta promoción ya terminó.', 410);

  const dueno = (await col(db, 'codigos', e).doc(codigo).get()).data();
  if (!dueno) throw new CuponError('Ese código no existe. Revísalo con quien te lo compartió.', 404);
  const soloNuevos = new CuponError('Este cupón es solo para clientes nuevos.', 409);
  // Los WhatsApp de las cuentas se guardaron como los escribió cada quien.
  const clientes = await db.collection('users').select('whatsapp').get();
  const cuenta = clientes.docs.find((d) => limpiarWhatsapp(String(d.data().whatsapp ?? '')) === whatsapp);

  const canje = col(db, 'canjes', e).doc(whatsapp);
  await db.runTransaction(async (t) => {
    const previo = (await t.get(canje)).data();
    if (previo && previo.estado !== 'cancelado') {
      if (previo.estado === 'pendiente' && previo.codigo === codigo) return; // lo mandó dos veces
      throw soloNuevos;
    }
    if (cuenta) throw soloNuevos;
    const suyos = await t.get(col(db, 'canjes', e).where('invitaUid', '==', dueno.uid));
    const mes = hoy(ahora).slice(0, 7);
    if (suyos.docs.filter((d) => d.data().mes === mes && d.data().estado !== 'cancelado').length >= MAX_INVITADOS_AL_MES) {
      throw new CuponError('Este código ya llegó a su límite de este mes.', 409);
    }
    t.set(canje, { codigo, invitaUid: dueno.uid, nombre, whatsapp, estado: 'pendiente', mes, createdAt: FieldValue.serverTimestamp() });
  });
  return { codigo };
}

/** ¿El cupón que un celular tiene guardado todavía se puede usar? */
export async function cuponVigente(db: Firestore, e: Entorno, datos: { codigo: string; whatsapp: string }, ahora = new Date()) {
  const codigo = limpiarCodigo(datos.codigo);
  const whatsapp = limpiarWhatsapp(datos.whatsapp);
  if (!codigo || !whatsapp || hoy(ahora) > VENCE) return false;
  const c = (await col(db, 'canjes', e).doc(whatsapp).get()).data();
  return c?.estado === 'pendiente' && c.codigo === codigo;
}

/** Lo que ve quien invita: solo el primer nombre y el estado. */
export async function misInvitados(db: Firestore, e: Entorno, uid: string) {
  const s = await col(db, 'canjes', e).where('invitaUid', '==', uid).get();
  return s.docs.map((d) => {
    const c = d.data();
    return { nombre: String(c.nombre).split(' ')[0], estado: c.estado as Estado, sixPagados: c.estado === 'pagado' ? (Number.isInteger(c.sixPagados) ? c.sixPagados as number : MAX_SIX_PROMOCION) : c.sixPagados as number | undefined };
  });
}

/** Panel: todos los cupones, los más nuevos primero. */
export async function listar(db: Firestore, e: Entorno) {
  const s = await col(db, 'canjes', e).orderBy('createdAt', 'desc').limit(100).get();
  const uids = [...new Set(s.docs.map((d) => d.data().invitaUid as string))];
  const invitan = uids.length ? await db.getAll(...uids.map((u) => db.doc(`users/${u}`))) : [];
  const nombres = new Map(invitan.map((d) => [d.id, (d.data()?.name as string) || 'Sin nombre']));
  // Un cupón pagado cuyo movimiento de sellos no existe se quedó a medias y se puede reintentar.
  const pagados = e.prueba ? [] : s.docs.filter((d) => d.data().estado === 'pagado');
  const movimientos = pagados.length ? await db.getAll(...pagados.map((d) => db.doc(`loyalty/${d.data().invitaUid}/movements/cupon-${d.id}`))) : [];
  const sinSellos = new Set(pagados.filter((_, i) => !movimientos[i].exists).map((d) => d.id));
  return s.docs.map((d) => {
    const c = d.data();
    return { id: d.id, nombre: c.nombre as string, whatsapp: c.whatsapp as string, codigo: c.codigo as string, estado: c.estado as Estado, invita: nombres.get(c.invitaUid) ?? 'Sin nombre', invitaId: c.invitaUid as string, faltanSellos: sinSellos.has(d.id), sixPagados: c.estado === 'pagado' ? (Number.isInteger(c.sixPagados) ? c.sixPagados as number : MAX_SIX_PROMOCION) : c.sixPagados as number | undefined };
  });
}

/** Solo administradores: «pagado» pone los sellos a quien invitó, una sola vez. */
export async function resolver(db: Firestore, e: Entorno, adminUid: string, id: string, accion: 'pagado' | 'cancelado', sixPagados?: unknown) {
  if ((await db.doc(`admins/${adminUid}`).get()).data()?.enabled !== true) throw new CuponError('No autorizado.', 403);
  if (!/^\d{10}$/.test(id) || (accion !== 'pagado' && accion !== 'cancelado')) throw new CuponError('Datos inválidos.');
  const canje = col(db, 'canjes', e).doc(id);
  // Primero se cierra el cupón, para que no pueda cancelarse a la vez que se paga.
  const resultado = await db.runTransaction(async (t) => {
    const c = (await t.get(canje)).data();
    if (!c) throw new CuponError('Ese cupón no existe.', 404);
    if (c.estado !== 'pendiente' && c.estado !== accion) throw new CuponError(`Ese cupón ya está ${c.estado}.`, 409);
    const cantidad = c.estado === 'pagado' ? (Number.isInteger(c.sixPagados) ? c.sixPagados : MAX_SIX_PROMOCION) : Math.min(Number(sixPagados), MAX_SIX_PROMOCION);
    if (accion === 'pagado' && c.estado === 'pendiente' && (!Number.isInteger(sixPagados) || Number(sixPagados) < 1)) throw new CuponError('Elige cuántos six pagó: 1 o más.');
    t.update(canje, { estado: accion, resueltoBy: adminUid, resueltoAt: FieldValue.serverTimestamp(), ...(accion === 'pagado' ? { sixPagados: cantidad } : {}) });
    return { invitaUid: c.invitaUid as string, sixPagados: cantidad };
  });
  if (accion === 'pagado' && !e.prueba) {
    // El folio es fijo: si falla y se vuelve a tocar, no se cuentan dos veces.
    await registrar(db, adminUid, { uid: resultado.invitaUid, tipo: 'compra', six: resultado.sixPagados, folio: `cupon-${id}`, motivo: 'invitacion' });
  }
}
