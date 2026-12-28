// Carrito guardado contra el catálogo de hoy.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ponerAlDia } from '../lib/carrito-al-dia.ts';

const catalogo = {
  productos: [{ id: 'six', price: 160 }, { id: 'single', price: 30 }, { id: 'malteada', price: 90 }, { id: 'viejo', price: 50, active: false }],
  sabores: [{ id: 'natural' }, { id: 'nuez', precio: 35 }, { id: 'elote', oculto: true }],
};
const linea = (id, price = 1) => ({ id, name: id, price, qty: 2 });

test('pone los precios de hoy y quita lo que ya no se vende', () => {
  const r = ponerAlDia(['six:natural3-nuez3', 'six:natural5-elote1', 'single:natural', 'single:nuez', 'single:elote', 'malteada:fresa', 'viejo', 'borrado', 'custom-a-b-c'].map((id) => linea(id, 80)), catalogo);
  assert.deepEqual(r.items.map((i) => [i.id, i.price]), [['six:natural3-nuez3', 160], ['single:natural', 30], ['single:nuez', 35], ['malteada:fresa', 90], ['custom-a-b-c', 80]]);
  assert.equal(r.cambio, true);
  assert.match(r.nota, /six:natural5-elote1, single:elote, viejo, borrado/);
  assert.equal(ponerAlDia(r.items, catalogo).cambio, false);
});
