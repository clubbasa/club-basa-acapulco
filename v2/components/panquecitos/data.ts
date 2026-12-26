import { getFlavors } from '@/lib/flavors';

// Fotos reales recortadas de la foto del six; los sabores sin foto llevan una ilustración.
const EXTRA: Record<string, { img: string; foto?: boolean; corto: string; nota: string; alergeno?: string }> = {
  natural: { img: 'natural.jpg', foto: true, corto: 'El clásico, doradito', nota: 'El de la casa, sin nada encima. Dorado por fuera y el mejor para empezar.' },
  arandano: { img: 'arandano.jpg', foto: true, corto: 'Frutal y vistoso', nota: 'Coronado con arándanos: un toque agridulce en cada mordida.' },
  girasol: { img: 'girasol.jpg', foto: true, corto: 'Toque crujiente', nota: 'Cubierto de semillas de girasol, para quien disfruta morder algo crujiente.' },
  platano: { img: 'platano.svg', corto: 'Suave y dulce', nota: 'Con el sabor suave y dulce del plátano.' },
  philadelphia: { img: 'philadelphia.svg', corto: 'Cremoso', nota: 'Con queso Philadelphia, para un bocado más cremoso.', alergeno: 'Contiene lácteos.' },
  nuez: { img: 'nuez.svg', corto: 'Con carácter', nota: 'Con nuez, que le da textura y un sabor tostado.', alergeno: 'Contiene nuez.' },
  elote: { img: 'elote.svg', corto: 'Muy mexicano', nota: 'Con elote, un sabor casero y reconfortante.' },
};

export const SABORES = getFlavors('single').map((f) => ({ ...f, ...EXTRA[f.id], img: `/panquecitos/${EXTRA[f.id].img}` }));
export type Sabor = (typeof SABORES)[number];
