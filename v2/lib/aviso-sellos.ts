import { META_SELLOS } from './sellos-config';

const PAGINA = 'https://menu.club-basa.com/cuenta/sellos';

/** Mensaje de WhatsApp para el cliente. El enlace solo sirve para ver la tarjeta. */
export function enlaceAviso(cliente: { name?: string; whatsapp?: string }, sellos: number) {
  const n = (cliente.whatsapp ?? '').replace(/\D/g, '');
  const numero = n.length === 10 ? `52${n}` : /^52\d{10}$|^521\d{10}$/.test(n) ? n : null;
  if (!numero) return null;
  const nombre = cliente.name?.trim().split(/\s+/)[0];
  const premio = sellos >= META_SELLOS ? ' Ya tienes tu six gratis: se entrega junto con la compra de otro six.' : '';
  return `https://wa.me/${numero}?text=${encodeURIComponent(`Hola${nombre ? ` ${nombre}` : ''}, llevas ${sellos} de ${META_SELLOS} sellos en Club BASA.${premio} Mira tu tarjeta: ${PAGINA}`)}`;
}
