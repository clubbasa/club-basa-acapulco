'use client';

// Menú premium de menu.club-basa.com (Luigi, 26 dic 2026): estilo video
// crema/rojo, impecable, imágenes de calidad, vuelo del panquecito al
// carrito y sonidos. Sabores oficiales confirmados por Luigi: Natural,
// Arándano, Plátano, Semillas de girasol, Queso Philadelphia, Nuez y Elote.
// Reutiliza carrito, CartDrawer, BottomNav, fly-to-cart y sounds existentes.
// — Lolo (Muse)

import Image from 'next/image';
import { useEffect, useMemo, useRef, useState } from 'react';
import BottomNav from './BottomNav';
import CartDrawer from './CartDrawer';
import IntroExperience from './IntroExperience';
import { useCart } from '@/hooks/useCart';
import { getCatalog, getFallbackProducts, type CatalogProduct } from '@/lib/catalog';
import type { CartLine } from '@/lib/cart';
import type { DeliveryMethod } from '@/lib/delivery';
import { flyToCart } from '@/lib/fly-to-cart';
import { createOrderRequest } from '@/lib/orders';
import { soundAdd, soundArrive, soundOpen } from '@/lib/sounds';
import { VARIANT_GROUPS } from '@/lib/variants';
import { buildOrder, waLink } from '@/lib/whatsapp';

const SIX_IMAGE =
  'https://res.cloudinary.com/m71breje/image/upload/w_1400,h_1050,c_fill,g_auto,q_auto,f_auto/v1786171381/panquecitos_sin_logo_i59l6l.jpg';
// Recorte circular para el vuelo al carrito: misma foto real del Six,
// centrada y cuadrada para que se vea el panquecito durante todo el vuelo.
// No hay foto específica de arándano en el repo (verificado 26 dic 2026).
// — Lolo (Muse)
const FLY_IMAGE =
  'https://res.cloudinary.com/m71breje/image/upload/w_300,h_300,c_fill,g_auto,q_auto,f_auto/v1786171381/panquecitos_sin_logo_i59l6l.jpg';
const FLAVORS = VARIANT_GROUPS.find((group) => group.productId === 'single')?.options ?? [];

// Precios confirmados por Luigi en memoria (26 dic 2026). Si el catálogo vivo
// de Firestore trae precio, manda el catálogo; esto solo rellena huecos.
const CONFIRMED_PRICES: Record<string, number> = {
  six: 150,
  single: 25,
  desayuno: 95,
  waffle: 90,
  crepa: 90,
  rolls: 90,
  'combo-waffle': 170,
  tea: 25,
  'mega-te': 150,
  mix: 110,
};

// Productos del menú confirmado que no están en el catálogo de respaldo.
const EXTRA_PRODUCTS: CatalogProduct[] = [
  { id: 'desayuno', name: 'Desayuno Club BASA', category: 'Desayunos', price: 95, description: 'El desayuno completo del club, preparado al momento.', active: true, sortOrder: 20 },
  { id: 'combo-waffle', name: 'Combo Waffle', category: 'Desayunos', price: 170, description: 'Waffle con bebida, para empezar el día completo.', active: true, sortOrder: 21 },
  { id: 'mega-te', name: 'MEGA Té', category: 'Bebidas', price: 150, description: 'Té grande de la casa, bien frío y rendidor.', active: true, sortOrder: 22 },
  { id: 'mix', name: 'MIX', category: 'Bebidas', price: 110, description: 'La mezcla favorita del club.', active: true, sortOrder: 23 },
];

type Tab = 'panquecitos' | 'desayunos' | 'bebidas';
const TABS: { id: Tab; label: string }[] = [
  { id: 'panquecitos', label: 'Panquecitos' },
  { id: 'desayunos', label: 'Desayunos' },
  { id: 'bebidas', label: 'Bebidas' },
];

function resolvePrice(product: CatalogProduct, live: boolean): number {
  if (live && product.price > 0) return product.price;
  return CONFIRMED_PRICES[product.id] ?? product.price;
}

export default function PremiumMenu() {
  const [products, setProducts] = useState<CatalogProduct[]>(() => {
    const base = getFallbackProducts().map((product) => ({ ...product, price: resolvePrice(product, false) }));
    return [...base, ...EXTRA_PRODUCTS];
  });
  const [tab, setTab] = useState<Tab>('panquecitos');
  const [cartOpen, setCartOpen] = useState(false);
  const [flavorMode, setFlavorMode] = useState<null | 'single' | 'six'>(null);
  const [flavorCounts, setFlavorCounts] = useState<Record<string, number>>({});
  const [singleQty, setSingleQty] = useState(1);
  const [editingLineId, setEditingLineId] = useState<string | null>(null);
  const [toast, setToast] = useState('');
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('club');
  const [deliveryDay, setDeliveryDay] = useState('');
  const [deliveryTime, setDeliveryTime] = useState('');
  const toastTimer = useRef<number | undefined>(undefined);
  const menuRef = useRef<HTMLElement>(null);
  const stepsRef = useRef<HTMLElement>(null);
  const deliveryRef = useRef<HTMLElement>(null);
  const [stepsHighlight, setStepsHighlight] = useState(false);
  const [deliveryHighlight, setDeliveryHighlight] = useState(false);

  const cart = useCart(products);

  // Catálogo vivo: fotos y precios reales del admin; si falla, queda el respaldo.
  useEffect(() => {
    let cancelled = false;
    getCatalog()
      .then(({ products: liveProducts }) => {
        if (cancelled || liveProducts.length === 0) return;
        setProducts((current) => {
          const merged = current.map((product) => {
            const live = liveProducts.find((item) => item.id === product.id);
            if (!live) return product;
            return { ...product, ...live, price: resolvePrice(live, true), image: live.image || product.image };
          });
          const known = new Set(merged.map((product) => product.id));
          const extras = liveProducts
            .filter((product) => !known.has(product.id) && ['Desayunos', 'Bebidas'].includes(product.category))
            .map((product) => ({ ...product, price: resolvePrice(product, true) }));
          return [...merged, ...extras];
        });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const byId = useMemo(() => new Map(products.map((product) => [product.id, product])), [products]);
  const six = byId.get('six');
  const single = byId.get('single');
  const sectionProducts = useMemo(() => {
    if (tab === 'panquecitos') return [];
    const category = tab === 'desayunos' ? 'Desayunos' : 'Bebidas';
    return products
      .filter((product) => product.category === category || (tab === 'desayunos' && product.category === 'Especialidades'))
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [products, tab]);

  const showToast = (message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 2400);
  };

  const celebrate = (source: HTMLElement, imageSrc?: string) => {
    soundAdd();
    const ms = flyToCart({ source, imageSrc });
    window.setTimeout(soundArrive, ms > 0 ? ms : 60);
  };

  const openFlavors = (mode: 'single' | 'six', line?: CartLine) => {
    setFlavorMode(mode);
    setEditingLineId(line?.lineId ?? null);
    if (line?.kind === 'variant') {
      setFlavorCounts({ [line.variantId]: 1 });
      setSingleQty(line.qty);
    } else if (line?.kind === 'configured') {
      const counts: Record<string, number> = {};
      line.configuration.forEach((group) =>
        group.selections.forEach((selection) => {
          counts[selection.optionId] = selection.quantity;
        }),
      );
      setFlavorCounts(counts);
      setSingleQty(line.qty);
    } else {
      setFlavorCounts(mode === 'single' ? { natural: 1 } : {});
      setSingleQty(1);
    }
    soundOpen();
  };

  const flavorTotal = Object.values(flavorCounts).reduce((sum, qty) => sum + qty, 0);
  const selectedFlavor = FLAVORS.find((flavor) => (flavorCounts[flavor.id] ?? 0) > 0);

  const confirmFlavors = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (flavorMode === 'single' && single && selectedFlavor) {
      const name = `${single.name} (${selectedFlavor.label})`;
      if (editingLineId) cart.replaceVariant(editingLineId, 'single', selectedFlavor.id, name, single.price, singleQty);
      else cart.addVariant('single', selectedFlavor.id, name, single.price, singleQty);
      celebrate(event.currentTarget, FLY_IMAGE);
      showToast(`Panquecito ${selectedFlavor.label} agregado`);
    }
    if (flavorMode === 'six' && six && flavorTotal === 6) {
      const configuration = [
        {
          groupId: 'sabores-six',
          groupLabel: 'Sabores del Six',
          selections: FLAVORS.filter((flavor) => (flavorCounts[flavor.id] ?? 0) > 0).map((flavor) => ({
            optionId: flavor.id,
            name: flavor.label,
            quantity: flavorCounts[flavor.id],
          })),
        },
      ];
      if (editingLineId) cart.replaceConfigured(editingLineId, 'six', six.name, six.price, configuration, six.sku, singleQty);
      else cart.addConfigured('six', six.name, six.price, configuration, six.sku, singleQty);
      celebrate(event.currentTarget, FLY_IMAGE);
      showToast('Six agregado a tu pedido');
    }
    setFlavorMode(null);
    setEditingLineId(null);
  };

  const addSimple = (product: CatalogProduct, event: React.MouseEvent<HTMLButtonElement>) => {
    cart.addSimple(product);
    celebrate(event.currentTarget, product.image || FLY_IMAGE);
    showToast(`${product.name} agregado`);
  };

  const checkout = async () => {
    const delivery = { method: deliveryMethod, day: deliveryDay || undefined, time: deliveryTime || undefined };
    const message = buildOrder(cart.lines, { customerName: guestName, delivery });
    // Registro en el sistema sin bloquear la venta: WhatsApp abre sí o sí.
    void createOrderRequest(cart.lines, { name: guestName || undefined, phone: guestPhone || undefined }, message, undefined, delivery);
    window.open(waLink(message), '_blank', 'noopener,noreferrer');
  };

  const scrollToMenu = () => menuRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  // Mini tutorial «Pide en 3 pasos» (Luigi, 26 dic 2026): scroll suave y
  // resaltado breve para que el cliente lo ubique. — Lolo (Muse)
  const scrollToSteps = () => {
    stepsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setStepsHighlight(true);
    window.setTimeout(() => setStepsHighlight(false), 1800);
    soundOpen();
  };

  // Categoría de envío «¿Cómo obtengo mi pedido?» (Luigi, 26 dic 2026):
  // Ruta $30 no es producto; al tocarla se muestran las tres formas de
  // obtener el pedido. La elección vive en deliveryMethod y se refleja en
  // Tu pedido y en el mensaje de WhatsApp. — Lolo (Muse)
  const scrollToDelivery = () => {
    deliveryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setDeliveryHighlight(true);
    window.setTimeout(() => setDeliveryHighlight(false), 1800);
    soundOpen();
  };

  const chooseDelivery = (method: DeliveryMethod, label: string) => {
    setDeliveryMethod(method);
    showToast(`${label} seleccionado`);
    soundOpen();
    if (cart.count > 0) window.setTimeout(() => setCartOpen(true), 650);
  };

  return (
    <main className="premiumTheme videoTheme" id="inicio">
      <IntroExperience />

      <header className="premiumTopbar">
        <a className="premiumLogo" href="#inicio">
          Club BASA <span>Acapulco</span>
        </a>
        <nav aria-label="Secciones">
          <button type="button" onClick={scrollToMenu}>Menú</button>
          <a href="/cotiza-envio">Cotiza tu envío</a>
          <a href="https://g.page/clubbasa" target="_blank" rel="noreferrer">Cómo llegar</a>
        </nav>
        <a className="premiumTopWa" href={waLink('Hola Club BASA 👋 Vengo desde el menú de Club BASA y quiero hacer un pedido.')} target="_blank" rel="noreferrer">
          WhatsApp 744 588 7237
        </a>
      </header>

      {/* Hero con la foto real del Six de fondo y velo oscuro cálido para
          que el encabezado se lea impecable (Luigi, 26 dic 2026).
          — Lolo (Muse) */}
      <section className="premiumHero container">
        <Image
          className="premiumHeroBg"
          src={six?.image || SIX_IMAGE}
          alt="Six de panquecitos Club BASA Acapulco"
          fill
          priority
          sizes="(max-width: 850px) 100vw, 1120px"
        />
        <div className="premiumHeroVeil" aria-hidden="true" />
        <span className="premiumHeroPrice">Six · $150</span>
        <div className="premiumHeroCopy">
          <span className="premiumBadge">Acapulco · Colonia Garita</span>
          <h1>
            Panquecitos que vuelan <em>directo a tu pedido</em>
          </h1>
          <p>
            Recién horneados, sin conservadores y con tus sabores favoritos. Arma tu Six, elige cómo lo recibes y
            envíalo por WhatsApp en menos de un minuto.
          </p>
          <div className="premiumHeroActions">
            <button type="button" className="btn primary premiumHeroCta" onClick={scrollToMenu}>
              Ver el menú
            </button>
            <a className="btn secondary" href="/cotiza-envio">
              Cotiza tu envío
            </a>
          </div>
          {/* Tarjetas del hero accionables (Luigi, 26 dic 2026): desde aquí
              empieza el pedido. — Lolo (Muse) */}
          <ul className="premiumTrust">
            <li>
              <button type="button" onClick={() => openFlavors('six')} aria-label="Agregar Six de panquecitos, 150 pesos">
                <strong>Six $150</strong><span>anticipo $75</span><em>+ Agregar pedido</em>
              </button>
            </li>
            <li>
              <button type="button" onClick={() => openFlavors('single')} aria-label="Agregar panquecito individual, 25 pesos">
                <strong>Individual $25</strong><span>7 sabores</span><em>+ Elegir sabor</em>
              </button>
            </li>
            <li>
              <button type="button" onClick={scrollToDelivery} aria-label="Ver cómo obtengo mi pedido: ruta en puntos, envío a domicilio o recoger en el club">
                <strong>Ruta $30</strong><span>puntos de entrega</span><em>¿Cómo obtengo mi pedido?</em>
              </button>
            </li>
          </ul>
          <button type="button" className="premiumHowTo" onClick={scrollToSteps}>
            ¿Cómo armo mi pedido? <span aria-hidden="true">↓</span>
          </button>
        </div>
      </section>

      <section className={`orderSteps container${stepsHighlight ? ' stepsHighlight' : ''}`} ref={stepsRef} id="como-pedir" aria-label="Pide en 3 pasos">
        <h2>Pide en 3 pasos</h2>
        <ol>
          <li><span>1</span><strong>Elige tu menú</strong><p>Panquecitos, desayunos y bebidas.</p></li>
          <li><span>2</span><strong>Personaliza tu pedido</strong><p>Sabores, entrega, día y hora.</p></li>
          <li><span>3</span><strong>Envíalo por WhatsApp</strong><p>Te confirmamos disponibilidad y total.</p></li>
        </ol>
      </section>

      <section className={`premiumDelivery container${deliveryHighlight ? ' stepsHighlight' : ''}`} ref={deliveryRef} id="como-obtengo" aria-label="Cómo obtengo mi pedido">
        <h2>¿Cómo obtengo mi pedido?</h2>
        <p>Elige una forma de entrega; queda guardada en Tu pedido y en tu mensaje de WhatsApp.</p>
        <div className="premiumDeliveryGrid">
          <button type="button" className={deliveryMethod === 'punto' ? 'active' : ''} aria-pressed={deliveryMethod === 'punto'} onClick={() => chooseDelivery('punto', 'Ruta en puntos de entrega $30')}>
            <strong>🛵 Ruta en puntos de entrega</strong><span>$30 · ruta fija</span><em>{deliveryMethod === 'punto' ? '✓ Seleccionada' : 'Elegir ruta'}</em>
          </button>
          <button type="button" className={deliveryMethod === 'domicilio' ? 'active' : ''} aria-pressed={deliveryMethod === 'domicilio'} onClick={() => chooseDelivery('domicilio', 'Envío a domicilio')}>
            <strong>🏠 Envío a domicilio</strong><span>Se cotiza por ubicación</span><em>{deliveryMethod === 'domicilio' ? '✓ Seleccionado' : 'Elegir domicilio'}</em>
          </button>
          <button type="button" className={deliveryMethod === 'club' ? 'active' : ''} aria-pressed={deliveryMethod === 'club'} onClick={() => chooseDelivery('club', 'Recoger en el club')}>
            <strong>📍 Recoger en el club</strong><span>Sin costo · Garita</span><em>{deliveryMethod === 'club' ? '✓ Seleccionado' : 'Elegir recoger'}</em>
          </button>
        </div>
        <a className="premiumHowTo" href="/cotiza-envio">Cotiza tu envío a domicilio →</a>
      </section>

      <section className="premiumMenu container" ref={menuRef} id="menu" aria-label="Menú Club BASA">
        <div className="premiumMenuHead">
          <h2>Arma tu menú</h2>
          <p>Todo se prepara al momento. Toca un sabor y mira cómo vuela a tu pedido.</p>
        </div>
        <div className="premiumTabs" role="tablist" aria-label="Categorías del menú">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className={tab === item.id ? 'active' : ''}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === 'panquecitos' ? (
          <div className="premiumGrid premiumGridHero">
            {six && (
              <article className="premiumCard premiumCardFeatured">
                <div className="premiumCardMedia">
                  <Image src={six.image || SIX_IMAGE} alt={six.name} fill sizes="(max-width: 850px) 100vw, 560px" />
                  <span className="premiumTag">El favorito</span>
                </div>
                <div className="premiumCardBody">
                  <h3>{six.name}</h3>
                  <p>{six.description} Elige tus 6 sabores: {FLAVORS.map((flavor) => flavor.label).join(', ')}.</p>
                  <div className="premiumCardFoot">
                    <strong className="premiumPrice">${six.price}</strong>
                    <button type="button" className="btn primary" onClick={() => openFlavors('six')}>
                      + Agregar
                    </button>
                  </div>
                </div>
              </article>
            )}
            {single && (
              <article className="premiumCard">
                <div className="premiumCardMedia">
                  <Image src={single.image || SIX_IMAGE} alt={single.name} fill sizes="(max-width: 850px) 100vw, 560px" />
                  <span className="premiumTag">7 sabores</span>
                </div>
                <div className="premiumCardBody">
                  <h3>{single.name}</h3>
                  <p>{single.description} {single.availability ? `Disponible ${single.availability}.` : ''}</p>
                  <div className="premiumCardFoot">
                    <strong className="premiumPrice">${single.price}</strong>
                    <button type="button" className="btn primary" onClick={() => openFlavors('single')}>
                      + Sabor
                    </button>
                  </div>
                </div>
              </article>
            )}
          </div>
        ) : (
          <div className="premiumGrid">
            {sectionProducts.map((product) => (
              <article className="premiumCard" key={product.id}>
                <div className="premiumCardMedia">
                  {product.image ? (
                    <Image src={product.image} alt={product.name} fill sizes="(max-width: 850px) 100vw, 380px" />
                  ) : (
                    <span className="premiumPhotoPending" aria-label={`Foto de ${product.name} pendiente`}>
                      <strong>{product.name.slice(0, 1)}</strong>
                      <small>Foto en camino</small>
                    </span>
                  )}
                </div>
                <div className="premiumCardBody">
                  <h3>{product.name}</h3>
                  <p>{product.description}</p>
                  <div className="premiumCardFoot">
                    <strong className="premiumPrice">{product.price > 0 ? `$${product.price}` : 'Consultar'}</strong>
                    <button type="button" className="btn primary" onClick={(event) => addSimple(product, event)}>
                      + Agregar
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="premiumClosing container">
        <h2>¿Lo quieres a domicilio?</h2>
        <p>Zona cercana $60 aprox. · zona ampliada $80 aprox. Cotiza con tu ubicación y te confirmamos el costo final.</p>
        <div className="premiumHeroActions">
          <a className="btn primary" href="/cotiza-envio">Cotiza tu envío</a>
          <a className="btn secondary" href="https://g.page/clubbasa" target="_blank" rel="noreferrer">Cómo llegar al club</a>
        </div>
        <p className="small">Club BASA · Av. Cuauhtémoc 322, Col. Garita, Acapulco · Solo WhatsApp 744 588 7237</p>
      </section>

      {flavorMode && (
        <div className="productModalBackdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setFlavorMode(null); }}>
          <section className="productModal premiumFlavorModal" role="dialog" aria-modal="true" aria-label="Elige sabores">
            <button type="button" className="productModalClose" aria-label="Cerrar sabores" onClick={() => setFlavorMode(null)}>×</button>
            <div className="productModalBody">
              <span className="premiumBadge">{flavorMode === 'six' ? 'Six de panquecitos · $150' : 'Panquecito individual · $25'}</span>
              <h2>{flavorMode === 'six' ? 'Elige tus 6 sabores' : 'Elige tu sabor'}</h2>
              <p className="productModalDescription">
                {flavorMode === 'six'
                  ? `Van ${flavorTotal} de 6. Puedes repetir sabor.`
                  : 'Toca un sabor y agrégalo a tu pedido.'}
              </p>
              {flavorMode === 'six' && (
                <button
                  type="button"
                  className="btn secondary premiumSurtido"
                  onClick={() => setFlavorCounts(Object.fromEntries(FLAVORS.slice(0, 6).map((flavor) => [flavor.id, 1])))}
                >
                  Surtido clásico: 1 de cada uno
                </button>
              )}
              <ul className="premiumFlavorList">
                {FLAVORS.map((flavor) => {
                  const qty = flavorCounts[flavor.id] ?? 0;
                  return (
                    <li key={flavor.id} className={qty > 0 ? 'active' : ''}>
                      <button
                        type="button"
                        className="premiumFlavorName"
                        aria-pressed={qty > 0}
                        onClick={() =>
                          setFlavorCounts(flavorMode === 'single' ? { [flavor.id]: 1 } : { ...flavorCounts, [flavor.id]: Math.min(6, qty + 1) })
                        }
                      >
                        {flavor.label}
                      </button>
                      {flavorMode === 'six' && (
                        <span className="premiumFlavorQty">
                          <button type="button" aria-label={`Quitar ${flavor.label}`} onClick={() => setFlavorCounts({ ...flavorCounts, [flavor.id]: Math.max(0, qty - 1) })}>−</button>
                          <strong>{qty}</strong>
                          <button
                            type="button"
                            aria-label={`Agregar ${flavor.label}`}
                            disabled={flavorTotal >= 6}
                            onClick={() => setFlavorCounts({ ...flavorCounts, [flavor.id]: qty + 1 })}
                          >
                            +
                          </button>
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
              <div className="premiumFlavorFoot">
                <span className="premiumFlavorQty premiumOrderQty" aria-label="Cantidad de pedidos">
                  <button type="button" aria-label="Quitar un pedido" onClick={() => setSingleQty(Math.max(1, singleQty - 1))}>−</button>
                  <strong>{singleQty}</strong>
                  <button type="button" aria-label="Agregar un pedido" onClick={() => setSingleQty(Math.min(20, singleQty + 1))}>+</button>
                </span>
                <button
                  type="button"
                  className="btn primary premiumFlavorAdd"
                  disabled={flavorMode === 'six' ? flavorTotal !== 6 : !selectedFlavor}
                  onClick={confirmFlavors}
                >
                  Agregar · ${flavorMode === 'six' ? (six?.price ?? 150) * singleQty : (single?.price ?? 25) * singleQty}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}

      {toast && <div className="premiumToast" role="status">{toast}</div>}

      <CartDrawer
        lines={cart.lines}
        subtotal={cart.subtotal}
        count={cart.count}
        open={cartOpen}
        onOpenChange={(open) => {
          setCartOpen(open);
          if (open) soundOpen();
        }}
        onIncrement={(lineId) => {
          const line = cart.lines.find((item) => item.lineId === lineId);
          if (line) cart.setQty(lineId, line.qty + 1);
        }}
        onDecrement={(lineId) => {
          const line = cart.lines.find((item) => item.lineId === lineId);
          if (line) cart.setQty(lineId, line.qty - 1);
        }}
        onRemove={cart.remove}
        onDuplicate={cart.duplicate}
        onEdit={(line) => {
          setCartOpen(false);
          if (line.kind === 'variant') openFlavors('single', line);
          else if (line.kind === 'configured') openFlavors('six', line);
        }}
        onClear={cart.clear}
        onCheckout={checkout}
        onViewMenu={scrollToMenu}
        showGuestFields
        guestName={guestName}
        guestPhone={guestPhone}
        onGuestNameChange={setGuestName}
        onGuestPhoneChange={setGuestPhone}
        deliveryMethod={deliveryMethod}
        onDeliveryMethodChange={setDeliveryMethod}
        deliveryDay={deliveryDay}
        deliveryTime={deliveryTime}
        onDeliveryDayChange={setDeliveryDay}
        onDeliveryTimeChange={setDeliveryTime}
      />
      <BottomNav
        count={cart.count}
        onOpenMenu={scrollToMenu}
        onOpenCart={() => {
          setCartOpen(true);
          soundOpen();
        }}
      />
    </main>
  );
}
