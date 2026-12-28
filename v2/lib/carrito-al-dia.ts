// El carrito se guarda en el celular: antes de pedir se pone con los precios y productos de hoy.
import type { CartItem } from '../components/cart-provider';

export type Catalogo = {
  productos: { id: string; price?: number; active?: boolean }[];
  sabores: { id: string; precio?: number; oculto?: boolean }[];
};

/** Precio de hoy de una línea; null si ya no se vende. */
function precioDeHoy(i: CartItem, { productos, sabores }: Catalogo): number | null {
  const producto = (id: string) => productos.find((p) => p.id === id);
  const corte = i.id.indexOf(':');
  const base = corte < 0 ? i.id : i.id.slice(0, corte);
  const resto = corte < 0 ? '' : i.id.slice(corte + 1);
  if (base.startsWith('custom-')) return i.price;
  if (base === 'six') {
    const oculto = sabores.some((s) => s.oculto && new RegExp(`(^|-)${s.id}[1-6](-|$)`).test(resto));
    return oculto ? null : producto('six')?.price || 150;
  }
  if (base === 'single') {
    const s = sabores.find((x) => x.id === resto);
    return s?.oculto ? null : s?.precio || producto('single')?.price || 25;
  }
  const p = producto(base);
  return p && p.active !== false && p.price && p.price > 0 ? p.price : null;
}

export function ponerAlDia(items: CartItem[], catalogo: Catalogo) {
  const quitados: string[] = [];
  let precios = false;
  const nuevos = items.flatMap((i) => {
    const price = precioDeHoy(i, catalogo);
    if (price === null) { quitados.push(i.name); return []; }
    if (price !== i.price) { precios = true; return [{ ...i, price }]; }
    return [i];
  });
  const nota = [
    precios && 'Actualizamos los precios de tu pedido.',
    quitados.length && `Quitamos lo que ya no está disponible: ${quitados.join(', ')}.`,
  ].filter(Boolean).join(' ');
  return { items: nuevos, cambio: precios || quitados.length > 0, nota };
}
