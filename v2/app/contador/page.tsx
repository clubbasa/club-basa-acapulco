'use client';
import { useCallback, useEffect, useState } from 'react';

type Dia = { fecha: string; visita?: number; pedido?: number; envio?: number; mensaje?: number; paginas?: Record<string, number> };
type Datos = { hoy: string; dias: Dia[] };

const CAMPOS = [['visita', 'Visitas'], ['pedido', 'Pedidos'], ['envio', 'Cotizaciones de envío'], ['mensaje', 'Otros mensajes']] as const;
const NOMBRES: Record<string, string> = { inicio: 'Inicio', menu: 'Menú', carrito: 'Pedido', envio: 'Calcular envío', 'cotiza-envio': 'Cotiza tu envío', navidad: 'Navidad', otra: 'Otras' };

export default function ContadorPrivado() {
  const [datos, setDatos] = useState<Datos | null>(null);
  const [estado, setEstado] = useState('Cargando…');
  const [noContar, setNoContar] = useState(true);

  const cargar = useCallback(async () => {
    const clave = localStorage.getItem('basa-clave');
    if (!clave) return setEstado('Esta página es privada. Ábrela con tu enlace completo.');
    setEstado('Cargando…');
    const res = await fetch('/api/contador', { method: 'POST', body: JSON.stringify({ clave }) }).catch(() => null);
    if (!res?.ok) return setEstado(res?.status === 401 ? 'El enlace no es correcto.' : 'No se pudieron leer los números. Intenta de nuevo.');
    setDatos(await res.json());
    setEstado('');
  }, []);

  useEffect(() => {
    const clave = location.hash.slice(1);
    if (clave) {
      // Al abrir el enlace privado, este equipo deja de contarse.
      localStorage.setItem('basa-clave', clave);
      localStorage.setItem('basa-nocontar', '1');
      history.replaceState(null, '', location.pathname);
    }
    setNoContar(localStorage.getItem('basa-nocontar') === '1');
    cargar();
  }, [cargar]);

  const desde = (n: number) => datos ? new Date(Date.parse(`${datos.hoy}T12:00:00Z`) - (n - 1) * 86400000).toISOString().slice(0, 10) : '';
  const suma = (lista: Dia[], campo: (typeof CAMPOS)[number][0]) => lista.reduce((n, d) => n + (d[campo] ?? 0), 0);
  const periodos = datos ? [
    { titulo: 'Hoy', lista: datos.dias.filter((d) => d.fecha === datos.hoy) },
    { titulo: 'Últimos 7 días', lista: datos.dias.filter((d) => d.fecha >= desde(7)) },
    { titulo: 'Últimos 30 días', lista: datos.dias.filter((d) => d.fecha >= desde(30)) },
    { titulo: 'Desde que se puso', lista: datos.dias },
  ] : [];
  const paginas: Record<string, number> = {};
  periodos[2]?.lista.forEach((d) => Object.entries(d.paginas ?? {}).forEach(([p, n]) => { paginas[p] = (paginas[p] ?? 0) + n; }));

  return (
    <main className="container max-w-xl py-8">
      <h1 className="display text-4xl font-semibold">Contador</h1>
      {estado && <p role="status" className="mt-4">{estado}</p>}
      {datos && (
        <>
          <div className="mt-6 space-y-4">
            {periodos.map((p) => (
              <section key={p.titulo} className="panel">
                <h2 className="font-bold">{p.titulo}</h2>
                <dl className="mt-2 grid grid-cols-2 gap-3">
                  {CAMPOS.map(([campo, nombre]) => <div key={campo}><dt className="text-sm text-ink/60">{nombre}</dt><dd className="display text-3xl font-semibold text-toast">{suma(p.lista, campo)}</dd></div>)}
                </dl>
              </section>
            ))}
            {Object.keys(paginas).length > 0 && (
              <section className="panel">
                <h2 className="font-bold">Por dónde entraron (30 días)</h2>
                <ul className="mt-2">{Object.entries(paginas).sort((a, b) => b[1] - a[1]).map(([p, n]) => <li key={p} className="flex justify-between py-1"><span>{NOMBRES[p] ?? p}</span><b>{n}</b></li>)}</ul>
              </section>
            )}
          </div>
          <p className="mt-4 text-sm text-ink/70">Pedidos y cotizaciones son las veces que alguien tocó el botón de WhatsApp. No confirman que el mensaje se haya enviado.</p>
          <button type="button" onClick={cargar} className="btn btn-toast mt-4 w-full">Actualizar</button>
        </>
      )}
      <label className="mt-6 flex items-center gap-3">
        <input type="checkbox" className="h-5 w-5" checked={noContar} onChange={(e) => { setNoContar(e.target.checked); localStorage.setItem('basa-nocontar', e.target.checked ? '1' : '0'); }} />
        No contar las visitas de este equipo
      </label>
    </main>
  );
}
