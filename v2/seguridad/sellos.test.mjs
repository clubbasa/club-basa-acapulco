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
  await assert.rejects(corrige('corr-0003', 'corr-0001'), { status: 409 });
  await assert.rejects(corrige('corr-0004', 'no-existe-1'), { status: 404 });

  await registrar(db, 'jefe', compra('beto-diez', 10, 'beto'));
  await registrar(db, 'jefe', { uid: 'beto', tipo: 'canje', six: 1, folio: 'beto-canje' });
  await assert.rejects(corrige('corr-0005', 'beto-diez'), { status: 409 });
  assert.equal((await corrige('corr-0006', 'beto-canje')).sellos, 10);
});
