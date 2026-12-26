// Sellos en el emulador local. Usa firebase-admin de v2 (antes: npm install en v2/).
import assert from 'node:assert/strict';
import { test, before } from 'node:test';
import { createRequire } from 'node:module';
import { registrar, META_SELLOS } from '../v2/lib/lealtad.ts';

const require = createRequire(new URL('../v2/package.json', import.meta.url));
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

test('un sello por six, sin duplicar, y canje solo con la meta completa', async () => {
  assert.equal((await registrar(db, 'jefe', compra('folio-010', 2))).sellos, 2);
  assert.deepEqual(await registrar(db, 'jefe', compra('folio-010', 2)), { sellos: 2, repetido: true });
  await assert.rejects(registrar(db, 'jefe', { uid: 'ana', tipo: 'canje', folio: 'canje-001' }), { status: 409 });
  await registrar(db, 'jefe', compra('folio-011', META_SELLOS - 2));
  assert.equal((await registrar(db, 'jefe', { uid: 'ana', tipo: 'canje', folio: 'canje-002' })).sellos, 0);
});
