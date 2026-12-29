import type { CatalogProduct } from './catalog';

export type VariantOption = { id: string; label: string; priceDelta?: number };
export type VariantGroup = { productId: string; groupLabel: string; options: VariantOption[] };

// Sabores oficiales confirmados por Luigi el 26 dic 2026.
// — Lolo (Muse)
export const PANQUECITO_FLAVORS: VariantOption[] = [
  { id: 'natural', label: 'Natural' },
  { id: 'arandano', label: 'Arándano' },
  { id: 'platano', label: 'Plátano' },
  { id: 'girasol', label: 'Semillas de girasol' },
  { id: 'philadelphia', label: 'Queso Philadelphia' },
  { id: 'nuez', label: 'Nuez' },
  { id: 'elote', label: 'Elote' },
];

export const VARIANT_GROUPS: VariantGroup[] = [
  {
    productId: 'single',
    groupLabel: 'Selecciona sabor',
    options: PANQUECITO_FLAVORS,
  },
];

export function getVariantGroup(productId: string): VariantGroup | undefined {
  return VARIANT_GROUPS.find((group) => group.productId === productId);
}

export function resolveVariantPrice(product: CatalogProduct, option: VariantOption): number {
  return product.price + (option.priceDelta || 0);
}
