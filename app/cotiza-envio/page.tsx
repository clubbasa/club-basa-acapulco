import type { Metadata } from 'next';
import Link from 'next/link';
import { waLink } from '@/lib/whatsapp';

export const metadata: Metadata = {
  title: 'Cotiza tu envío | Club BASA Acapulco',
  description:
    'Envío a domicilio en Acapulco: zona cercana $60 aprox., zona ampliada $80 aprox. y fuera de zona cotización con tu ubicación por WhatsApp.',
};

export default function CotizaEnvio() {
  return (
    <main>
      <section>
        <div className="container">
          <p>
            <Link className="btn secondary" href="/">
              ← Volver al menú
            </Link>
          </p>

          <div className="sectionHead">
            <h2>Envío a domicilio en Acapulco</h2>
            <p>
              El reparto lo realiza un servicio externo a Club BASA. Para cotizar con
              precisión, necesitamos tu ubicación de Google Maps o WhatsApp.
            </p>
          </div>

          <div className="grid3">
            <div className="card">
              <h3>$60 aprox.</h3>
              <p>
                Zona cercana a La Garita, incluyendo referencias como VIPS de La Diana,
                Costera 125, Roble, Anclas y Laja.
              </p>
            </div>
            <div className="card">
              <h3>$80 aprox.</h3>
              <p>Progreso, zona Centro, Zócalo, Costa Azul y zonas dentro de ese rango.</p>
            </div>
            <div className="card">
              <h3>¿Fuera de zona?</h3>
              <p>
                Envíanos tu ubicación. El repartidor cotiza el costo antes de confirmar.
              </p>
            </div>
          </div>

          <div className="actions">
            <a
              className="btn primary"
              href={waLink(
                'Hola Club BASA, quiero cotizar mi envío. Les comparto mi ubicación.',
              )}
              target="_blank"
              rel="noreferrer"
            >
              Cotizar envío por WhatsApp · 744 588 7237
            </a>
            <Link className="btn secondary" href="/">
              Ver el menú
            </Link>
          </div>

          <p className="small">
            Los costos de zona son aproximados. El costo final de tu envío se confirma
            con tu ubicación antes de cerrar el pedido.
          </p>
        </div>
      </section>
    </main>
  );
}
