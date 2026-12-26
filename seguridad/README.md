# Seguridad de cuentas y lealtad

`firestore.rules` (raíz) es el único archivo de reglas. Parte de las reglas de `main`.

- Probar: `npm install` en `v2/` y en `seguridad/`, luego `npm test` en `seguridad/` (emulador local, necesita Java).
- Publicar, solo con el visto bueno del dueño: desde la raíz, `firebase deploy --only firestore:rules --project club-basa-acapulco`.
- Antes de publicar, comparar con las reglas vigentes en la consola de Firebase y guardar una copia.

Los puntos se guardan en `loyalty/{uid}` y `loyalty/{uid}/movements`; solo el servidor los escribe.

Sellos: uno por six. Con 10, un six gratis al comprar otro six. Meta y premio en `v2/lib/lealtad.ts`; los registra un administrador con `POST /api/admin/sellos` (aún sin pantalla).
