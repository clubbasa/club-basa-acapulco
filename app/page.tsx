// Página principal limpia para construir el menú nuevo por secciones.
// Respaldo previo: rama respaldo-menu-2026-12-26.
// — Lolo (Muse)

const WHATSAPP_URL = 'https://wa.me/527445887237';
const MAPS_URL = 'https://g.page/clubbasa';

export default function Home() {
  return (
    <main style={{ minHeight: '100vh', background: '#fff7ec', color: '#2b1a12', fontFamily: 'Arial, Helvetica, sans-serif' }}>
      <section style={{ width: 'min(1120px, calc(100% - 32px))', margin: '0 auto', padding: '56px 0 40px', textAlign: 'center' }}>
        <p style={{ display: 'inline-block', margin: 0, padding: '8px 14px', borderRadius: 999, background: '#ffe3c2', color: '#b42318', fontWeight: 800, fontSize: 14 }}>
          Acapulco · Colonia Garita
        </p>
        <h1 style={{ margin: '20px 0 12px', fontSize: 'clamp(42px, 8vw, 76px)', lineHeight: 1, letterSpacing: '-0.03em' }}>
          Club BASA <span style={{ color: '#d92d20' }}>Acapulco</span>
        </h1>
        <p style={{ maxWidth: 640, margin: '0 auto', fontSize: 18, lineHeight: 1.55, color: '#6b5546' }}>
          Estamos preparando el menú nuevo. Mientras tanto, pide o cotiza tu envío por WhatsApp.
        </p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center', marginTop: 28 }}>
          <a href={WHATSAPP_URL} style={{ padding: '14px 24px', borderRadius: 999, background: '#d92d20', color: '#fff', fontWeight: 800, textDecoration: 'none' }}>
            WhatsApp 744 588 7237
          </a>
          <a href="/cotiza-envio" style={{ padding: '14px 24px', borderRadius: 999, background: '#fff', color: '#b42318', border: '1px solid #f2c9a4', fontWeight: 800, textDecoration: 'none' }}>
            Cotiza tu envío
          </a>
          <a href={MAPS_URL} style={{ padding: '14px 24px', borderRadius: 999, background: '#fff', color: '#2b1a12', border: '1px solid #f2c9a4', fontWeight: 800, textDecoration: 'none' }}>
            Cómo llegar
          </a>
        </div>
      </section>

      {/* Secciones del menú nuevo: construir aquí, una por una. */}
      <section aria-label="Menú nuevo en construcción" style={{ width: 'min(1120px, calc(100% - 32px))', margin: '0 auto', padding: '0 0 72px', display: 'grid', gap: 16 }}>
        {['Panquecitos', 'Desayunos', 'Bebidas'].map((section) => (
          <div key={section} style={{ background: '#fff', border: '1px dashed #e8b98a', borderRadius: 24, padding: 28 }}>
            <h2 style={{ margin: '0 0 8px', fontSize: 28 }}>{section}</h2>
            <p style={{ margin: 0, color: '#6b5546', lineHeight: 1.55 }}>Sección en construcción.</p>
          </div>
        ))}
      </section>
    </main>
  );
}
