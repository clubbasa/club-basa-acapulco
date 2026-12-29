// Cupones en el emulador local. Usa firebase-admin de v2 (antes: npm install en v2/).
import assert from 'node:assert/strict';
import { test, before } from 'node:test';
import { createRequire } from 'node:module';
import { canjear, cuponVigente, limpiarCodigo, limpiarWhatsapp, listar, miCodigo, misInvitados, resolver } from '../lib/cupones.ts';

const require = createRequire(new URL('../package.json', import.meta.url));
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const db = getFirestore(initializeApp({ projectId: 'demo-cupones' }, 'cupones'));
const real = { prueba: false };
const enero = new Date('2027-01-10T18:00:00Z');
let codigo;
const amigo = (whatsapp, extra = {}) => ({ codigo, nombre: 'Luz Mar', whatsapp, ...extra });
const sellos = async () => (await db.doc('loyalty/ana').get()).data()?.sellos ?? 0;

before(async () => {
  await db.doc('admins/jefe').set({ enabled: true });
  await db.doc('users/ana').set({ name: 'Ana', whatsapp: '+52 744 111 1111' });
  codigo = await miCodigo(db, real, 'ana');
});

test('el código es fijo y se acepta escrito de varias formas', async () => {
  assert.match(codigo, /^BASA-[A-Z2-9]{6}$/);
  assert.equal(await miCodigo(db, real, 'ana'), codigo);
  assert.equal(limpiarCodigo(codigo.toLowerCase().replace('-', ' ')), codigo);
  assert.equal(limpiarCodigo(codigo.slice(5)), codigo);
  assert.equal(limpiarWhatsapp('+52 1 744 222 2222'), '7442222222');
  await assert.rejects(miCodigo(db, real, 'nadie'), { status: 404 });
});

test('solo clientes nuevos, con código real, vigente y sin duplicar', async () => {
  await assert.rejects(canjear(db, real, amigo('744 222 2222', { codigo: 'BASA-ZZZZZZ' }), enero), { status: 404 });
  await assert.rejects(canjear(db, real, amigo('7441111111'), enero), { status: 409 });
  await assert.rejects(canjear(db, real, amigo('7442222222'), new Date('2027-02-27T18:00:00Z')), { status: 410 });
  await canjear(db, real, amigo('7442222222'), enero);
  await canjear(db, real, amigo('+52 744 222 2222'), enero);
  assert.deepEqual(await misInvitados(db, real, 'ana'), [{ nombre: 'Luz', estado: 'pendiente', vence: '2027-02-09' }]);
});

test('máximo cinco al mes; solo cuentan los pagos confirmados', async () => {
  for (const n of [3, 4, 5, 6]) await canjear(db, real, amigo(`744000000${n}`), enero);
  await canjear(db, real, amigo('7440000007'), enero);
  for (const n of [3, 4, 5, 6]) await resolver(db, real, 'jefe', `744000000${n}`, 'pagado', 1);
  await resolver(db, real, 'jefe', '7440000007', 'cancelado');
  await canjear(db, real, amigo('7440000007'), enero);
  await resolver(db, real, 'jefe', '7440000007', 'pagado', 1);
  await assert.rejects(canjear(db, real, amigo('7440000008'), enero), { status: 409 });
  assert.equal((await listar(db, real)).length, 7);
});

test('los sellos se ponen al pagar, una sola vez, y solo los confirma un administrador', async () => {
  await assert.rejects(resolver(db, real, 'ana', '7442222222', 'pagado'), { status: 403 });
  await resolver(db, real, 'jefe', '7442222222', 'pagado', 1);
  await resolver(db, real, 'jefe', '7442222222', 'pagado', 2);
  assert.equal(await sellos(), 1);
  assert.equal((await listar(db, real)).find((c) => c.id === '7442222222').sixPagados, 1);
  await assert.rejects(resolver(db, real, 'jefe', '7442222222', 'cancelado'), { status: 409 });
  await assert.rejects(canjear(db, real, amigo('7442222222'), enero), { status: 409 });
});

test('la cantidad de six limita los sellos, rechaza inválidos y conserva el dato al reintentar', async () => {
  await db.doc('users/dani').set({ name: 'Dani', whatsapp: '7449990000' });
  const suyo = await miCodigo(db, real, 'dani');
  await canjear(db, real, { codigo: suyo, nombre: 'Uno', whatsapp: '7449000001' }, enero);
  await canjear(db, real, { codigo: suyo, nombre: 'Dos', whatsapp: '7449000002' }, enero);
  await canjear(db, real, { codigo: suyo, nombre: 'Tres', whatsapp: '7449000003' }, enero);
  await canjear(db, real, { codigo: suyo, nombre: 'Invalido', whatsapp: '7449000004' }, enero);
  await assert.rejects(resolver(db, real, 'jefe', '7449000004', 'pagado', 0), { status: 400 });
  await resolver(db, real, 'jefe', '7449000001', 'pagado', 1);
  await resolver(db, real, 'jefe', '7449000002', 'pagado', 2);
  await resolver(db, real, 'jefe', '7449000003', 'pagado', 3);
  await resolver(db, real, 'jefe', '7449000001', 'pagado', 2);
  assert.equal((await db.doc('loyalty/dani').get()).data().sellos, 5);
  const cupones = await listar(db, real);
  assert.equal(cupones.find((c) => c.id === '7449000001').sixPagados, 1);
  assert.equal(cupones.find((c) => c.id === '7449000002').sixPagados, 2);
  assert.equal(cupones.find((c) => c.id === '7449000003').sixPagados, 2);
});

test('en vista de prueba no se tocan datos reales', async () => {
  const prueba = { prueba: true };
  const c = await miCodigo(db, prueba, 'ana');
  await canjear(db, prueba, amigo('7443333333', { codigo: c }), enero);
  await resolver(db, prueba, 'jefe', '7443333333', 'pagado', 2);
  assert.equal(await sellos(), 1);
  assert.equal((await db.doc('canjes/7443333333').get()).exists, false);
});

test('un cupón guardado deja de servir al pagarse, cancelarse o vencer', async () => {
  await db.doc('users/beto').set({ name: 'Beto', whatsapp: '7445550000' });
  const otro = await miCodigo(db, real, 'beto');
  const datos = { codigo: otro, whatsapp: '7446660000' };
  assert.equal(await cuponVigente(db, real, datos, enero), false);
  await canjear(db, real, { ...datos, nombre: 'Iris' }, enero);
  assert.equal(await cuponVigente(db, real, datos, enero), true);
  assert.equal(await cuponVigente(db, real, datos, new Date('2027-02-27T18:00:00Z')), false);
  await resolver(db, { prueba: false }, 'jefe', '7446660000', 'pagado', 1);
  assert.equal(await cuponVigente(db, real, datos, enero), false);
});

test('cada cupón tiene 30 días propios, vence inclusive y permite pago anterior', async () => {
  await db.doc('users/eva').set({ name: 'Eva', whatsapp: '7441230000' });
  const suyo = await miCodigo(db, real, 'eva');
  await db.doc('users/fran').set({ name: 'Fran', whatsapp: '7441230003' });
  const otroCodigo = await miCodigo(db, real, 'fran');
  const datos = { codigo: suyo, nombre: 'Paz', whatsapp: '7441230001' };
  const registro = await canjear(db, real, datos, new Date('2027-02-20T18:00:00Z'));
  assert.equal(registro.vence, '2027-03-22');
  assert.equal(await cuponVigente(db, real, datos, new Date('2027-03-22T18:00:00Z')), true);
  assert.equal(await cuponVigente(db, real, datos, new Date('2027-03-23T18:00:00Z')), false);
  assert.equal((await listar(db, real)).find((c) => c.id === datos.whatsapp).vence, '2027-03-22');
  assert.equal((await listar(db, real)).find((c) => c.id === datos.whatsapp).estado, 'vencido');
  await assert.rejects(canjear(db, real, { ...datos, codigo: otroCodigo }, new Date('2027-03-23T18:00:00Z')), /tu cupón venció/i);
  await assert.rejects(resolver(db, real, 'jefe', datos.whatsapp, 'pagado', 1, false, new Date('2027-03-23T18:00:00Z')), /venció/i);
  await resolver(db, real, 'jefe', datos.whatsapp, 'pagado', 1, true, new Date('2027-03-23T18:00:00Z'));
});

test('los canjes antiguos derivan su vencimiento desde createdAt', async () => {
  await db.doc('canjes/7441230002').set({ codigo, invitaUid: 'ana', nombre: 'Antiguo', whatsapp: '7441230002', estado: 'pendiente', createdAt: new Date('2027-02-20T18:00:00Z') });
  const datos = { codigo, whatsapp: '7441230002' };
  assert.equal(await cuponVigente(db, real, datos, new Date('2027-03-22T18:00:00Z')), true);
  assert.equal(await cuponVigente(db, real, datos, new Date('2027-03-23T18:00:00Z')), false);
});

test('un cupón pagado sin sellos se marca y se puede reintentar una sola vez', async () => {
  await db.doc('users/caro').set({ name: 'Caro', whatsapp: '7447770000' });
  const suyo = await miCodigo(db, real, 'caro');
  await canjear(db, real, { codigo: suyo, nombre: 'Noe', whatsapp: '7448880000' }, enero);
  // Así queda si falla el registro de sellos después de cerrar el cupón.
  await db.doc('canjes/7448880000').update({ estado: 'pagado' });
  const busca = async () => (await listar(db, real)).find((c) => c.id === '7448880000');
  assert.equal((await busca()).faltanSellos, true);
  await resolver(db, real, 'jefe', '7448880000', 'pagado');
  await resolver(db, real, 'jefe', '7448880000', 'pagado');
  assert.equal((await busca()).faltanSellos, false);
  assert.equal((await db.doc('loyalty/caro').get()).data().sellos, 2);
});
