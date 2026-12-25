'use client';
import { useEffect, useState } from 'react';
import { Smartphone } from 'lucide-react';

type AppId = 'sitio' | 'envio';
type Prompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }>; manifest?: string };
declare global { interface Window { __instalar?: Prompt } }

const APPS = [
  { id: 'sitio' as const, name: 'Club BASA', detail: 'Todo el sitio', href: '/', icon: '/icons/club-192.png', manifest: '/site.webmanifest' },
  { id: 'envio' as const, name: 'Cotizar envío', detail: 'Abre directo la cotización', href: '/envio', icon: '/icons/envio-192.png', manifest: '/envio.webmanifest' },
];

/** Accesos para la pantalla de inicio. El teléfono solo deja instalar el de la página abierta. */
export function InstallButtons({ current }: { current: AppId }) {
  const [help, setHelp] = useState('');
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    setHidden(window.matchMedia('(display-mode: standalone)').matches);
  }, []);

  const install = async (manifest: string) => {
    const p = window.__instalar;
    if (p?.manifest?.endsWith(manifest)) {
      window.__instalar = undefined;
      await p.prompt();
      return;
    }
    setHelp(/iPad|iPhone|iPod/.test(navigator.userAgent)
      ? 'En Safari toca Compartir (el cuadro con la flecha) y luego «Agregar a inicio».'
      : 'En Chrome toca el menú ⋮ (arriba a la derecha) y luego «Agregar a pantalla principal».');
  };

  if (hidden) return null;
  return (
    <section id="instalar" className="panel scroll-mt-20">
      <h2 className="display text-2xl font-semibold">Tenlo en la pantalla de tu celular</h2>
      <p className="mt-1 text-sm text-ink/70">Toca el que quieras. Si se abre su página, tócalo otra vez para agregarlo.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {APPS.map((a) => {
          const body = (
            <>
              <img src={a.icon} alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-xl" />
              <span className="flex-1"><b className="block">{a.name}</b><span className="block text-sm text-ink/70">{a.detail}</span></span>
              <Smartphone size={20} aria-hidden className="shrink-0 text-toast" />
            </>
          );
          const cls = 'flex w-full items-center gap-3 rounded-2xl border-2 border-toast/10 p-3 text-left';
          // El otro acceso: se carga su página completa para que el teléfono tome su icono.
          return a.id === current
            ? <button key={a.id} type="button" onClick={() => install(a.manifest)} className={cls}>{body}</button>
            : <a key={a.id} href={`${a.href}#instalar`} className={cls}>{body}</a>;
        })}
      </div>
      <p role="status" className="mt-3 text-sm font-bold text-toast">{help}</p>
    </section>
  );
}
