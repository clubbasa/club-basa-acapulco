export type Flavor = { id: string; label: string };

const panquecitoFlavors: Flavor[] = [
  { id: 'natural', label: 'Natural' },
  { id: 'arandano', label: 'Arándano' },
  { id: 'platano', label: 'Plátano' },
  { id: 'girasol', label: 'Semillas de girasol' },
  { id: 'philadelphia', label: 'Queso Philadelphia' },
  { id: 'nuez', label: 'Nuez' },
  { id: 'elote', label: 'Elote' },
];

// 'single' es el panquecito individual en Firestore; 'panquecitos' es el del catálogo de respaldo.
const flavorsByProduct: Record<string, Flavor[]> = {
  single: panquecitoFlavors,
  panquecitos: panquecitoFlavors,
};

export const getFlavors = (productId: string): Flavor[] => flavorsByProduct[productId] ?? [];
