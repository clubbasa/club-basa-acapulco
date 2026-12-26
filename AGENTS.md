# Reglas para cualquier agente (Claude, Lolo/Muse u otro) y para personas

1. **menu.club-basa.com se publica solo desde la rama `v2`** (la aplicación está en `v2/`). Los empujes a `main` no se publican.
2. Trabaja en tu propia rama (por ejemplo `muse/…` o `claude/…`). La vista previa de Vercel es para que Luigi la revise; pasa a `v2` solo con su visto bueno.
3. No entres a `main` directo: abre un pull request. No reescribas la historia (`push --force`) ni borres ramas de otros.
4. **Huella:** cada commit termina con una línea `Agente: <tu nombre>` (por ejemplo `Agente: Claude` o `Agente: Lolo (Muse)`). Si eres una persona: `Agente: ninguno (tu nombre)`.
5. El registro de cambios se genera solo en la rama `registro`, archivo `REGISTRO.md`.
