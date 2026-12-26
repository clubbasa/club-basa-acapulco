# Reglas para cualquier agente (Claude, Lolo/Muse u otro) y para personas

**La única versión oficial de menu.club-basa.com es la rama `v2`, carpeta `v2/`.** La aplicación de la raíz del repositorio y la rama `main` son la versión anterior: no se publican y no se parte de ellas.

1. Antes de cambiar algo, parte de `v2` al día: `git fetch origin && git switch -c muse/<tema> origin/v2` (o `claude/<tema>`). Edita solo dentro de `v2/`.
2. Sube tu rama. Vercel crea una vista previa; dásela a Luigi junto con la lista de lo que cambia.
3. Nada sale en vivo sin el visto bueno de Luigi. Con su visto bueno, pasa a `v2` por pull request y se publica en Vercel.
4. No reescribas la historia (`push --force`) ni borres ramas o trabajo de otros. No rediseñes lo que no te pidieron.
5. **Huella:** cada commit termina con `Agente: <tu nombre>` (por ejemplo `Agente: Claude` o `Agente: Lolo (Muse)`). Si eres una persona: `Agente: ninguno (tu nombre)`.
6. El registro de cambios se genera solo: rama `registro`, archivo `REGISTRO.md`.
