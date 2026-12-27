import { getFlavors } from '@/lib/flavors';

// foto: recorte de la foto real del six. Los demás muestran el ingrediente (fotos libres de Pexels).
const EXTRA: Record<string, { img: string; foto?: boolean; corta: string; corto: string; nota: string; alergeno?: string }> = {
  natural: { corta: 'Natural', img: 'natural.jpg', foto: true, corto: 'El clásico, doradito', nota: 'El de la casa, sin nada encima. Dorado por fuera y el mejor para empezar.' },
  arandano: { corta: 'Arándano', img: 'arandano.jpg', foto: true, corto: 'Frutal y vistoso', nota: 'Coronado con arándanos: un toque agridulce en cada mordida.' },
  girasol: { corta: 'Girasol', img: 'girasol.jpg', foto: true, corto: 'Toque crujiente', nota: 'Cubierto de semillas de girasol, para quien disfruta morder algo crujiente.' },
  platano: { corta: 'Plátano', img: 'platano.jpg', corto: 'Suave y dulce', nota: 'Con el sabor suave y dulce del plátano.' },
  philadelphia: { corta: 'Philadelphia', img: 'philadelphia.jpg', corto: 'Cremoso', nota: 'Con queso Philadelphia, para un bocado más cremoso.', alergeno: 'Contiene lácteos.' },
  nuez: { corta: 'Nuez', img: 'nuez.jpg', corto: 'Con carácter', nota: 'Con nuez, que le da textura y un sabor tostado.', alergeno: 'Contiene nuez.' },
  elote: { corta: 'Elote', img: 'elote.jpg', corto: 'Muy mexicano', nota: 'Con elote, un sabor casero y reconfortante.' },
};

export type Sabor = {
  id: string; label: string; corta: string; corto: string; nota: string; img: string;
  foto?: boolean; alergeno?: string; video?: string; precio?: number; oculto?: boolean;
};

/** Valores de fábrica; lo que se guarda en el panel va encima (lib/use-sabores). */
export const SABORES: Sabor[] = getFlavors('single').map((f) => ({ ...f, ...EXTRA[f.id], img: `/panquecitos/${EXTRA[f.id].img}` }));
