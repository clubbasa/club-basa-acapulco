// Pruebas de firestore.rules en el emulador local; no tocan datos reales.
import { readFileSync } from 'node:fs';
import { before, after, beforeEach, test } from 'node:test';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';

let env;
const ana = () => env.authenticatedContext('ana', { email: 'ana@example.com' }).firestore();
const beto = () => env.authenticatedContext('beto', { email: 'beto@example.com' }).firestore();
const admin = () => env.authenticatedContext('jefe', { email: 'jefe@example.com' }).firestore();
const nadie = () => env.unauthenticatedContext().firestore();
const perfil = (extra = {}) => ({ uid: 'ana', name: 'Ana', email: 'ana@example.com', whatsapp: '7440000000', enabled: false, createdAt: serverTimestamp(), ...extra });
const sembrar = (ruta, datos) => env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), ruta), datos));

before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-clubbasa', firestore: { rules: readFileSync('../firestore.rules', 'utf8') } });
});
after(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await sembrar('admins/jefe', { enabled: true });
});

test('un cliente crea su perfil (registro del sitio y distribuidor)', async () => {
  await assertSucceeds(setDoc(doc(ana(), 'users/ana'), perfil()));
  await env.clearFirestore();
  const { uid, ...sinUid } = perfil({ tag: 'Distribuidor' });
  await assertSucceeds(setDoc(doc(ana(), 'users/ana'), sinUid));
});

test('no puede darse permisos, puntos ni usar el correo de otro', async () => {
  for (const extra of [{ enabled: true }, { role: 'admin' }, { status: 'active' }, { status: 'rejected' }, { points: 1000 }, { tag: 'VIP' }, { email: 'beto@example.com' }, { uid: 'beto' }])
    await assertFails(setDoc(doc(ana(), 'users/ana'), perfil(extra)));
  await assertFails(setDoc(doc(beto(), 'users/ana'), perfil()));
});

test('el registro de /cuenta entra como cliente pendiente, y el panel de fichas sigue igual', async () => {
  await assertSucceeds(setDoc(doc(ana(), 'users/ana'), perfil({ role: 'customer', status: 'pending' })));
  await assertFails(updateDoc(doc(ana(), 'users/ana'), { status: 'active' }));
  await assertSucceeds(updateDoc(doc(admin(), 'users/ana'), { status: 'active' }));
  for (const ruta of ['settings/fichas', 'settings/general', 'products/six']) {
    await assertSucceeds(setDoc(doc(admin(), ruta), { ok: true }, { merge: true }));
    await assertSucceeds(getDoc(doc(nadie(), ruta)));
    await assertFails(setDoc(doc(ana(), ruta), { ok: false }));
  }
});

test('solo cambia su nombre y WhatsApp', async () => {
  await sembrar('users/ana', { name: 'Ana', whatsapp: '1', email: 'ana@example.com', enabled: false });
  await assertSucceeds(updateDoc(doc(ana(), 'users/ana'), { name: 'Ana M', whatsapp: '2' }));
  for (const cambio of [{ enabled: true }, { role: 'admin' }, { points: 5 }, { email: 'x@example.com' }, { tag: 'Distribuidor' }, { name: 'x'.repeat(101) }])
    await assertFails(updateDoc(doc(ana(), 'users/ana'), cambio));
  await assertFails(deleteDoc(doc(ana(), 'users/ana')));
  await assertSucceeds(updateDoc(doc(admin(), 'users/ana'), { enabled: true, tag: 'VIP' }));
});

test('los datos de un cliente no los ve otro', async () => {
  await sembrar('users/ana', { name: 'Ana' });
  await assertFails(getDoc(doc(beto(), 'users/ana')));
  await assertFails(getDoc(doc(nadie(), 'users/ana')));
  await assertSucceeds(getDoc(doc(admin(), 'users/ana')));
});

test('saldo y movimientos: se ven, pero nadie los escribe desde el navegador', async () => {
  for (const ruta of ['loyalty/ana', 'loyalty/ana/movements/m1']) {
    await sembrar(ruta, { points: 10 });
    await assertSucceeds(getDoc(doc(ana(), ruta)));
    await assertSucceeds(getDoc(doc(admin(), ruta)));
    await assertFails(getDoc(doc(beto(), ruta)));
    await assertFails(getDoc(doc(nadie(), ruta)));
    for (const quien of [ana, admin]) {
      await assertFails(setDoc(doc(quien(), ruta), { points: 999 }));
      await assertFails(deleteDoc(doc(quien(), ruta)));
    }
  }
});

test('nadie se hace administrador', async () => {
  await assertFails(setDoc(doc(ana(), 'admins/ana'), { enabled: true }));
});
