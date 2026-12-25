import { adminDb } from '@/lib/firebase-admin';
import { acapulcoNow } from '@/lib/club';

export const TIPOS = ['visita', 'pedido', 'envio', 'mensaje'] as const;
export type Tipo = (typeof TIPOS)[number];
export const PAGINAS = ['inicio', 'menu', 'carrito', 'envio', 'cotiza-envio', 'navidad', 'otra'] as const;

// Las vistas previas cuentan aparte para no ensuciar los números reales.
export const dias = () => adminDb().collection(process.env.VERCEL_ENV === 'production' ? 'stats' : 'stats_preview');
export const hoy = () => acapulcoNow().date;
