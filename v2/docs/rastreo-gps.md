# Rastreo GPS en vivo — menu.club-basa.com

Vista tipo paquetería para entregas a domicilio: el repartidor comparte su
ubicación desde el celular y el cliente ve la moto avanzar, ETA aproximado,
estados (Preparando → En camino → Entregado) y línea de tiempo.

## Cómo se usa (3 pasos)

1. **Admin** abre `/admin/rastreo` con su sesión, escribe pedido y destino,
   toca **Crear enlaces de rastreo**.
2. **Cliente**: se le manda por WhatsApp su enlace `/rastreo/<token>`.
3. **Repartidor**: abre `/repartidor/<token>`, toca **Compartir mi
   ubicación**, mantiene la pantalla abierta y al llegar toca
   **Marcar entregado** (ahí se detiene el GPS).

Demo visual sin datos reales: `/rastreo/demo` (marcada PRUEBA).

## Seguridad y privacidad

- Tokens aleatorios de 32 bytes, distintos para cliente y repartidor;
  en Firestore solo se guarda el SHA-256.
- Sesión expira en 6 horas; al entregar deja de aceptar GPS.
- El cliente no ve nombre, teléfono ni dirección exacta: solo el destino
  visible que el admin escribió y la posición del repartidor.
- Todo pasa por API con Admin SDK (colección `deliveryTracking`, sin reglas
  de cliente). No se tocaron `firestore.rules`, precios ni pedidos.
- Sin GPS del repartidor la moto no aparece: nunca se inventa una posición.
- ETA aproximado por distancia recta a 22 km/h promedio urbano.

## Archivos (aditivos, nada existente se modifica)

- `lib/delivery-tracking.ts` — tipos, distancia y ETA.
- `lib/tracking-server.ts` — tokens, hashes, lectura pública segura.
- `components/DeliveryTrackingView.tsx` — vista mapa oscuro del cliente.
- `app/rastreo/[token]/page.tsx` — cliente, actualiza cada 5 s.
- `app/repartidor/[token]/page.tsx` — GPS con `watchPosition` cada 5 s.
- `app/admin/rastreo/page.tsx` — crear enlaces (sesión admin).
- `app/api/admin/tracking/route.ts` — crea sesión (solo admin).
- `app/api/tracking/courier/route.ts` — recibe GPS/estado del repartidor.
- `app/api/tracking/[token]/route.ts` — lectura del cliente.

## Pendiente antes de producción

- OK de Luigi para fusionar (nivel Amarillo: rama + PR + preview).
- Prueba real: crear enlaces en preview, compartir GPS desde un celular y
  ver la moto moverse en otro.
- Mejora futura opcional: mapa con calles reales y ruta vial (hoy es mapa
  esquemático con posición GPS real), y crear el rastreo automático al
  confirmar un pedido a domicilio.
