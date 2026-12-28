// Sellos en el emulador local. Usa firebase-admin de v2 (antes: npm install en v2/).
import assert from 'node:assert/strict';
import { test, before } from 'node:test';
import { createRequire } from 'node:module';
import { registrar, META_SELLOS } from '../lib/lealtad.ts';

const require = createRequire(new URL('../package.json', import.meta.url));
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const db = getFirestore(initializeApp({ projectId: 'demo-sellos' }));
const compra = (folio, six = 1, uid = 'ana') => ({ uid, tipo: 'compra', six, folio });

before(async () => {
  await db.doc('admins/jefe').set({ enabled: true });
  await db.doc('users/ana').set({ name: 'Ana' });
});

test('solo un administrador registra, a clientes que existen y con cantidades válidas', async () => {
  await assert.rejects(registrar(db, 'ana', compra('folio-001')), { status: 403 });
  await assert.rejects(registrar(db, 'jefe', compra('folio-002', 1, 'nadie')), { status: 404 });
  for (const six of [0, -1, 1.5, 11]) await assert.rejects(registrar(db, 'jefe', compra('folio-003', six)), { status: 400 });
});

test('un sello por six, sin duplicar, y canje solo con la meta completa y otro six', async () => {
  assert.equal((await registrar(db, 'jefe', compra('folio-010', 2))).sellos, 2);
  assert.deepEqual(await registrar(db, 'jefe', compra('folio-010', 2)), { sellos: 2, repetido: true });
  const canje = (folio, six) => ({ uid: 'ana', tipo: 'canje', six, folio });
  await assert.rejects(registrar(db, 'jefe', canje('canje-001', 1)), { status: 409 });
  await registrar(db, 'jefe', compra('folio-011', META_SELLOS - 2));
  await assert.rejects(registrar(db, 'jefe', canje('canje-002')), { status: 400 });
  assert.equal((await registrar(db, 'jefe', canje('canje-003', 1))).sellos, 1);
});

test('corregir anota lo contrario, una sola vez, sin dejar saldo negativo', async () => {
  await db.doc('users/beto').set({ name: 'Beto' });
  const corrige = (folio, anula) => registrar(db, 'jefe', { uid: 'beto', tipo: 'correccion', folio, anula });
  await registrar(db, 'jefe', compra('beto-compra', 3, 'beto'));
  assert.equal((await corrige('corr-0001', 'beto-compra')).sellos, 0);
  await assert.rejects(corrige('corr-0002', 'beto-compra'), { status: 409 });
  await assert.rejects(corrige('corr-0004', 'no-existe-1'), { status: 404 });

  await registrar(db, 'jefe', compra('beto-diez', 10, 'beto'));
  await registrar(db, 'jefe', { uid: 'beto', tipo: 'canje', six: 1, folio: 'beto-canje' });
  await assert.rejects(corrige('corr-0005', 'beto-diez'), { status: 409 });
  assert.equal((await corrige('corr-0006', 'beto-canje')).sellos, 10);
});

test('ajustar pide motivo, no baja de cero, y todo se puede deshacer una vez', async () => {
  await db.doc('users/caro').set({ name: 'Caro' });
  const hace = (folio, extra) => registrar(db, 'jefe', { uid: 'caro', folio, ...extra });
  const ajuste = (folio, cambio, nota = 'Cortesía') => hace(folio, { tipo: 'ajuste', cambio, nota });
  const deshace = (folio, anula) => hace(folio, { tipo: 'correccion', anula });
  for (const c of [0, 1.5, 21, -21]) await assert.rejects(ajuste('caro-mala1', c), { status: 400 });
  await assert.rejects(ajuste('caro-mala2', 2, '  '), { status: 400 });
  await assert.rejects(ajuste('caro-mala3', -1), { status: 409 });
  assert.equal((await ajuste('caro-mas-3', 3)).sellos, 3);
  assert.deepEqual(await ajuste('caro-mas-3', 3), { sellos: 3, repetido: true });
  assert.equal((await ajuste('caro-menos1', -1)).sellos, 2);
  assert.equal((await db.doc('loyalty/caro/movements/caro-menos1').get()).data().nota, 'Cortesía');
  assert.equal((await deshace('caro-desh-1', 'caro-menos1')).sellos, 3);
  assert.equal((await deshace('caro-reha-1', 'caro-desh-1')).sellos, 2);
  assert.equal((await db.doc('loyalty/caro/movements/caro-menos1').get()).data().corregido, false);
  await assert.rejects(deshace('caro-otra-1', 'caro-reha-1'), { status: 409 });
  await assert.rejects(deshace('caro-otra-2', 'caro-desh-1'), { status: 409 });
  assert.equal((await deshace('caro-desh-2', 'caro-menos1')).sellos, 3);
});
