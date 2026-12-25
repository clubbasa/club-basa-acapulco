import { FieldValue } from 'firebase-admin/firestore';
import { PAGINAS, TIPOS, dias, hoy } from '@/lib/stats';

export const runtime = 'nodejs';
const BOTS = /bot|crawl|spider|preview|facebookexternalhit|headless|lighthouse/i;

// Suma uno al día de hoy. No guarda IP, ubicación ni datos de la persona.
export async function POST(request: Request) {
  const done = new Response(null, { status: 204 });
  if (BOTS.test(request.headers.get('user-agent') ?? '')) return done;
  const origin = request.headers.get('origin');
  if (!origin || new URL(origin).host !== request.headers.get('host')) return done;
  const body = await request.json().catch(() => null);
  const tipo = TIPOS.find((t) => t === body?.tipo);
  if (!tipo) return done;
  const pagina = PAGINAS.find((p) => p === body?.pagina) ?? 'otra';
  try {
    const uno = FieldValue.increment(1);
    await dias().doc(hoy()).set({ [tipo]: uno, ...(tipo === 'visita' ? { paginas: { [pagina]: uno } } : {}) }, { merge: true });
  } catch (e) {
    console.error('contar', e);
    return new Response(null, { status: 500 });
  }
  return done;
}
