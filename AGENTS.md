# Reglas para cualquier agente (Claude, Lolo/Muse u otro) y para personas

**La única versión oficial de menu.club-basa.com es la rama `v2`, carpeta `v2/`.** La aplicación de la raíz del repositorio y la rama `main` son la versión anterior: no se publican y no se parte de ellas.

1. Antes de cambiar algo, parte de `v2` al día: `git fetch origin && git switch -c muse/<tema> origin/v2` (o `claude/<tema>`). Edita solo dentro de `v2/`.
2. Sube tu rama. Vercel crea una vista previa; dásela a Luigi junto con la lista de lo que cambia.
3. Nada sale en vivo sin el visto bueno de Luigi. Con su visto bueno, pasa a `v2` por pull request y se publica en Vercel.
4. No reescribas la historia (`push --force`) ni borres ramas o trabajo de otros. No rediseñes lo que no te pidieron.
5. **Huella:** cada commit termina con `Agente: <tu nombre>` (por ejemplo `Agente: Claude` o `Agente: Lolo (Muse)`). Si eres una persona: `Agente: ninguno (tu nombre)`.
6. El registro de cambios se genera solo: rama `registro`, archivo `REGISTRO.md`.

## Publicar en Vercel sin gastar el límite

Autorizado por Luigi el 27 de diciembre de 2026. Todos los proyectos de la cuenta Ventura Apps comparten un límite diario de publicaciones. Cada envío a GitHub puede gastar una, aunque sea vista previa.

- **Junta los cambios.** Trabaja y prueba en local, y sube una sola vez cuando la tarea esté completa.
- **Una rama y un pull request por tarea.** Si hay correcciones, júntalas todas y súbelas en un solo envío a la misma rama.
- **Antes de subir,** comprueba que el proyecto construye sin errores y revísalo en tamaño celular.
- **No subas commits vacíos** ni vuelvas a publicar solo para probar.
- **Nada sale en vivo sin el visto bueno de Luigi,** salvo lo que él ya te haya autorizado publicar directo.
- **Si Vercel responde "Deployment rate limited", detente.** No reintentes. Deja el pull request listo y avisa a Luigi qué quedó pendiente.
- **No borres ramas ni trabajo de otros agentes,** y no uses `push --force`.
- **Al terminar, reporta en tres líneas:** qué cambió, el enlace de la vista previa y si ya está publicado o falta autorización.

Urgente es solo: el sitio no abre, un precio u horario está mal, o falla un pago o un pedido. Eso sí se sube de inmediato, con autorización de Luigi.
