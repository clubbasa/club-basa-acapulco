'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Crown, Zap } from 'lucide-react';
import { AvisoPrueba } from '@/components/aviso-prueba';
import { MAX_INVITADOS_AL_MES, PREMIO_EXPRESS, VENCE_TEXTO } from '@/lib/cupones-config';
import { waLink } from '@/lib/club';

export default function Cupon() {
  const [codigo, setCodigo] = useState('');
  const [nombre, setNombre] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [valido, setValido] = useState<{ codigo: string; prueba: boolean } | null>(null);

  useEffect(() => { setCodigo(new URLSearchParams(location.search).get('c') ?? ''); }, []);

  async function validar(ev: React.FormEvent) {
    ev.preventDefault();
    setEnviando(true); setError('');
    try {
      const res = await fetch('/api/cupones/canjear', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ codigo, nombre, whatsapp }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setValido(data);
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : 'No pudimos revisar tu cupón. Intenta de nuevo.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="container max-w-md space-y-4 py-8">
      <section className="rounded-3xl bg-toast p-6 text-white">
        <p className="flex items-center gap-2 font-bold"><Zap className="text-gold" aria-hidden /> Recompensas <span className="text-gold">Express</span></p>
        <h1 className="display mt-2 text-3xl font-bold">Te regalaron un panquecito</h1>
        <p className="mt-2 text-lg">{PREMIO_EXPRESS}, sin registrarte.</p>
      </section>
      {valido ? (
        <>
          {valido.prueba && <AvisoPrueba />}
          <section role="status" className="panel space-y-3 text-center">
            <p className="display text-2xl font-bold text-[#157a40]">✓ Cupón válido</p>
            <p className="text-lg">Ahora pide tu six por WhatsApp. El panquecito extra llega con tu pedido.</p>
            <a className="btn btn-wa w-full" target="_blank" rel="noopener noreferrer" href={waLink(`Hola Club BASA, soy ${nombre}. Registré el cupón ${valido.codigo} y quiero mi primer six.`)}>Pedir por WhatsApp</a>
            <Link href="/menu" className="btn btn-ghost w-full">Ver el menú</Link>
          </section>
        </>
      ) : (
        <form onSubmit={validar} className="panel space-y-4">
          <label className="field">Tu código
            <input required value={codigo} onChange={(e) => setCodigo(e.target.value)} placeholder="BASA-7K4M2P" autoCapitalize="characters" />
          </label>
          <label className="field">Tu nombre
            <input required value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="name" />
          </label>
          <label className="field">Tu WhatsApp (10 dígitos)
            <input required type="tel" inputMode="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} autoComplete="tel" />
          </label>
          <button disabled={enviando} className="btn btn-toast w-full">{enviando ? 'Revisando…' : 'Validar mi cupón'}</button>
          {error && <p role="alert" className="rounded-2xl bg-oat p-4 font-bold">{error}</p>}
          <p className="text-sm text-ink/70">Solo clientes nuevos, en su primer six. Entrega sujeta a disponibilidad. Válido hasta el {VENCE_TEXTO}. Cada código admite {MAX_INVITADOS_AL_MES} amigos al mes. Guardamos tu nombre y WhatsApp para aplicar tu premio (<Link href="/privacidad" className="underline">privacidad</Link>).</p>
        </form>
      )}
      <Link href="/cuenta/invitar" className="flex items-center gap-3 rounded-3xl border-4 border-gold bg-ink p-5 text-white">
        <Crown className="shrink-0 text-gold" aria-hidden />
        <span><strong className="block text-gold">Recompensas Club VIP</strong>Crea tu cuenta, invita amigos y junta sellos.</span>
      </Link>
    </main>
  );
}
