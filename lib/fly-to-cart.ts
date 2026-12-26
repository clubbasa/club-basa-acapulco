// Efecto "panquecito vuela al carrito" (restaurado a petición de Luigi, 26 dic 2026,
// a partir del video de la versión anterior de menu.club-basa.com).
//
// Al agregar un producto, un clon circular de su foto (o un 🧁 si no hay foto)
// vuela en arco desde el botón tocado hasta la barra inferior del carrito,
// encogiéndose, y la barra rebota al recibirlo. Es solo decoración: no toca
// precios, cantidades ni la lógica del carrito, y se omite por completo si el
// usuario prefiere movimiento reducido.

export const FLY_TO_CART_MS = 800;

type FlyOptions = {
  /** Botón tocado: de su centro sale el vuelo. */
  source: HTMLElement;
  /** Foto real del producto, si existe. */
  imageSrc?: string;
};

/**
 * Lanza el vuelo y devuelve su duración en ms (0 si no se animó, p. ej. por
 * prefers-reduced-motion), para que quien llama pueda esperar ese tiempo
 * antes de abrir el diálogo "Tu pedido" y no tapar la animación.
 */
export function flyToCart({ source, imageSrc }: FlyOptions): number {
  if (typeof window === 'undefined') return 0;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 0;

  const from = source.getBoundingClientRect();
  const size = 72;
  const startX = from.left + from.width / 2 - size / 2;
  const startY = from.top + from.height / 2 - size / 2;

  const clone = document.createElement('div');
  clone.className = 'flyToCartClone';
  clone.setAttribute('aria-hidden', 'true');
  clone.style.left = `${startX}px`;
  clone.style.top = `${startY}px`;
  clone.style.width = `${size}px`;
  clone.style.height = `${size}px`;
  // Sin fondo negro (Luigi, 26 dic 2026): crema explícito mientras la foto
  // carga, para que nunca se vea un círculo oscuro. — Lolo (Muse)
  clone.style.background = '#fff7ec';
  clone.textContent = '🧁';
  if (imageSrc) {
    const img = document.createElement('img');
    img.alt = '';
    img.draggable = false;
    img.style.position = 'absolute';
    img.style.inset = '0';
    img.style.opacity = '0';
    img.onload = () => { img.style.opacity = '1'; };
    img.onerror = () => { img.remove(); };
    img.src = imageSrc;
    clone.appendChild(img);
  }
  document.body.appendChild(clone);

  // Destino: el ícono Pedido de la barra inferior en móvil o la barra del
  // carrito en escritorio; ambos llevan data-cart-target y solo uno está
  // visible según el ancho. Esperamos dos frames para que React pinte la
  // barra del carrito si es el primer producto; si aun así no hay destino
  // visible, volamos abajo al centro.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const candidates = Array.from(document.querySelectorAll<HTMLElement>('[data-cart-target]'));
    const target = candidates.find((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(el).display !== 'none';
    });
    const rect = target?.getBoundingClientRect();
    const endX = rect ? rect.left + Math.min(56, rect.width / 2) - size / 2 : window.innerWidth / 2 - size / 2;
    const endY = rect ? rect.top + rect.height / 2 - size / 2 : window.innerHeight - 64 - size / 2;
    const dx = endX - startX;
    const dy = endY - startY;
    // Punto alto del arco: sube por encima de la línea recta entre origen y destino.
    const arcY = Math.min(dy, 0) - Math.max(70, Math.abs(dx) * 0.35);

    const animation = clone.animate(
      [
        { transform: 'translate(0, 0) scale(1) rotate(0deg)', opacity: 1, offset: 0 },
        { transform: `translate(${dx * 0.45}px, ${arcY}px) scale(0.82) rotate(14deg)`, opacity: 1, offset: 0.45 },
        { transform: `translate(${dx}px, ${dy}px) scale(0.28) rotate(28deg)`, opacity: 0.9, offset: 1 },
      ],
      { duration: FLY_TO_CART_MS, easing: 'cubic-bezier(.22,.61,.36,1)', fill: 'forwards' },
    );

    animation.finished
      .catch(() => undefined)
      .finally(() => {
        clone.remove();
        if (target) {
          target.classList.remove('cartBounce');
          // Reinicia la animación de rebote aunque se agregue seguido.
          void target.offsetWidth;
          target.classList.add('cartBounce');
          window.setTimeout(() => target.classList.remove('cartBounce'), 450);
        }
      });
  }));

  return FLY_TO_CART_MS;
}
