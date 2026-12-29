# Seguridad de cuentas y lealtad

`v2/firestore.rules` es el archivo de reglas. Incluye lo que hoy está publicado, más estos cambios.

- Probar: `npm install` en `v2/` y en `v2/seguridad/`, luego `npm test` en `v2/seguridad/` (emulador local, necesita Java).
- Publicar, solo con el visto bueno del dueño: desde `v2/`, `firebase deploy --only firestore:rules --project club-basa-acapulco`.
- Antes de publicar, comparar con las reglas vigentes en la consola de Firebase y guardar una copia.

Sellos en `loyalty/{uid}` y `loyalty/{uid}/movements`; solo el servidor los escribe.
Uno por six; con 10, un six gratis al comprar otro six (`v2/lib/sellos-config.ts`).

Cupones (`v2/lib/cupones.ts`, premios en `v2/lib/cupones-config.ts`): colecciones `codigos`, `invitadores` y
`canjes`, que solo toca el servidor (las reglas niegan todo lo que no nombran). Fuera de producción llevan
el sufijo `_preview` y no se ponen sellos. En la primera compra, cada six da 1 panquecito extra al amigo y 1 sello a quien invita, hasta 2; los sellos se registran al confirmar el pago.
El registro solo está abierto hasta el 26 de febrero de 2027; cada canje guarda `vence` como la fecha de registro más 30 días, incluida. Los canjes antiguos derivan `vence` desde `createdAt` y la expiración se calcula al consultar, sin cron.
