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
  if (imageSrc) {
    const img = document.createElement('img');
    img.src = imageSrc;
    img.alt = '';
    img.draggable = false;
    clone.appendChild(img);
  } else {
    clone.textContent = '🧁';
  }
  document.body.appendChild(clone);

  // La barra del carrito puede no existir todavía (primer producto): React la
  // pinta tras agregar, así que esperamos dos frames para medir su posición
  // real; si aun así no aparece, volamos a donde aparecerá, abajo al centro.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const target = document.querySelector<HTMLElement>('[data-cart-target]');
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
