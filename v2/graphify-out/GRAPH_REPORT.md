# Graph Report - v2  (2026-12-28)

## Corpus Check
- 123 files · ~42,840 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 2, .webmanifest 2, .example 1)

## Summary
- 730 nodes · 1602 edges · 29 communities (22 shown, 7 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS · INFERRED: 1 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `56399777`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- club.ts
- tracking/route.ts
- rastreo/page.tsx
- react
- app/layout.tsx
- fichas.tsx
- package.json
- admin/sellos/page.tsx
- menu.tsx
- rules.test.mjs
- compilerOptions
- functions/package.json
- stats.ts
- Club BASA Acapulco V2
- Zonas sensibles
- spot.ts
- compilerOptions
- contador/page.tsx
- navidad/route.ts
- Rastreo GPS en vivo — menu.club-basa.com
- RepartidorPage
- Cuenta
- seguridad/README.md

## God Nodes (most connected - your core abstractions)
1. `react` - 48 edges
2. `next` - 36 edges
3. `AdminRastreoPage()` - 26 edges
4. `adminDb()` - 21 edges
5. `deliveryCard()` - 19 edges
6. `CartPage()` - 18 edges
7. `requireAdmin()` - 18 edges
8. `lucide-react` - 18 edges
9. `compilerOptions` - 17 edges
10. `isAuthError()` - 16 edges

## Surprising Connections (you probably didn't know these)
- `AdminLayout()` --calls--> `LogoutButton()`  [EXTRACTED]
  app/admin/layout.tsx → components/logout-button.tsx
- `Admin()` --calls--> `LogoutButton()`  [EXTRACTED]
  app/admin/page.tsx → components/logout-button.tsx
- `loadContact()` --calls--> `extractMxPhone10()`  [EXTRACTED]
  app/admin/rastreo/page.tsx → lib/delivery-tracking.ts
- `pasteNumber()` --calls--> `extractMxPhone10()`  [EXTRACTED]
  app/admin/rastreo/page.tsx → lib/delivery-tracking.ts
- `guardWhatsApp()` --calls--> `isMxPhone10OrEmpty()`  [EXTRACTED]
  app/admin/rastreo/page.tsx → lib/delivery-tracking.ts

## Import Cycles
- 2-file cycle: `lib/club.ts -> lib/envios.ts -> lib/club.ts`

## Communities (29 total, 7 thin omitted)

### Community 0 - "club.ts"
Cohesion: 0.05
Nodes (73): Cotizar(), mover(), CartPage(), message(), ICONS, Cotiza(), images, metadata (+65 more)

### Community 1 - "tracking/route.ts"
Cohesion: 0.06
Nodes (71): GET(), POST(), runtime, POST(), runtime, cleanDetails(), CoordinationDetails, dynamic (+63 more)

### Community 2 - "rastreo/page.tsx"
Cohesion: 0.06
Nodes (72): AdminRastreoPage(), applyMapsText(), changeStatus(), confirmCourier(), confirmDelivered(), copyLink(), create(), deliveryCard() (+64 more)

### Community 3 - "react"
Cohesion: 0.06
Nodes (39): Administracion(), Cupon, Cupones(), AdminLayout(), MiCuenta(), Admin(), Pendientes(), load() (+31 more)

### Community 4 - "app/layout.tsx"
Cohesion: 0.05
Nodes (41): aloe, Builder(), milk, tea, display, metadata, RootLayout(), sans (+33 more)

### Community 5 - "fichas.tsx"
Cohesion: 0.08
Nodes (35): Panel(), PESTANAS, Archivo(), elegir(), AVISO_SIN_ARCHIVO, CAJA, Campo(), mensajeError() (+27 more)

### Community 6 - "package.json"
Cohesion: 0.06
Nodes (43): POST(), runtime, r2Bucket(), r2Client(), r2PublicUrl(), dependencies, @aws-sdk/client-s3@^3.1116.0, @aws-sdk/s3-request-presigner@^3.1116.0 (+35 more)

### Community 7 - "admin/sellos/page.tsx"
Cohesion: 0.09
Nodes (28): Cliente, limpio(), MOTIVOS, Pendiente, PonerSellos(), cerrar(), registrar(), unidades() (+20 more)

### Community 8 - "menu.tsx"
Cohesion: 0.11
Nodes (20): Page(), CatalogGrid(), Skeletons(), FlavorPicker(), Props, Ficha(), Menu(), slug() (+12 more)

### Community 9 - "rules.test.mjs"
Cohesion: 0.10
Nodes (12): @firebase/rules-unit-testing, firebase-tools, devDependencies, firebase@^12.0.0, @firebase/rules-unit-testing@^5.0.0, firebase-tools@^14.0.0, firebase, name (+4 more)

### Community 10 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowImportingTsExtensions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib (+11 more)

### Community 11 - "functions/package.json"
Cohesion: 0.14
Nodes (16): dependencies, firebase-admin@^13.4.0, firebase-functions@^6.4.0, devDependencies, typescript@^5.0.0, engines, node, firebase-admin (+8 more)

### Community 12 - "stats.ts"
Cohesion: 0.28
Nodes (9): POST(), runtime, POST(), runtime, dias(), hoy(), PAGINAS, Tipo (+1 more)

### Community 13 - "Club BASA Acapulco V2"
Cohesion: 0.18
Nodes (10): Cloudflare R2, Club BASA Acapulco V2, Desarrollo, Estructura, Firebase, Nota de alcance, Primer admin, Stack (+2 more)

### Community 14 - "Zonas sensibles"
Cohesion: 0.20
Nodes (9): Admin inicial, Auditoría técnica · Club BASA V2, Autenticación, Carrito, Orden recomendado, R2, Revisión de producción, Roles (+1 more)

### Community 15 - "spot.ts"
Cohesion: 0.44
Nodes (7): fail(), fromPlace(), POST(), inMexico(), match(), NUM, parseSpot()

### Community 16 - "compilerOptions"
Cohesion: 0.22
Nodes (8): compilerOptions, esModuleInterop, module, outDir, skipLibCheck, strict, target, include

### Community 17 - "contador/page.tsx"
Cohesion: 0.25
Nodes (5): CAMPOS, ContadorPrivado(), Datos, Dia, NOMBRES

### Community 18 - "navidad/route.ts"
Cohesion: 0.25
Nodes (5): arbol(), COLORES, dynamic, FIN, nieve

### Community 19 - "Rastreo GPS en vivo — menu.club-basa.com"
Cohesion: 0.33
Nodes (5): Archivos (aditivos, nada existente se modifica), Cómo se usa (3 pasos), Pendiente antes de producción, Rastreo GPS en vivo — menu.club-basa.com, Seguridad y privacidad

### Community 20 - "RepartidorPage"
Cohesion: 0.80
Nodes (5): RepartidorPage(), delivered(), post(), start(), stop()

### Community 21 - "Cuenta"
Cohesion: 0.67
Nodes (3): Cuenta(), completar(), submit()

## Knowledge Gaps
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `club.ts`, `rastreo/page.tsx`, `app/layout.tsx`, `fichas.tsx`, `package.json`, `admin/sellos/page.tsx`, `menu.tsx`, `contador/page.tsx`?**
  _High betweenness centrality (0.249) - this node is a cross-community bridge._
- **Should `club.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05170441546556852 - nodes in this community are weakly interconnected._
- **Why does `next` connect `react` to `club.ts`, `tracking/route.ts`, `rastreo/page.tsx`, `app/layout.tsx`, `fichas.tsx`, `package.json`, `admin/sellos/page.tsx`, `menu.tsx`, `spot.ts`?**
  _High betweenness centrality (0.228) - this node is a cross-community bridge._
- **Should `tracking/route.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05822267620020429 - nodes in this community are weakly interconnected._
- **Why does `firebase-functions` connect `functions/package.json` to `admin/sellos/page.tsx`?**
  _High betweenness centrality (0.038) - this node is a cross-community bridge._
- **Should `rastreo/page.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.05642080517190714 - nodes in this community are weakly interconnected._
- **Should `react` be split into smaller, more focused modules?**
  _Cohesion score 0.06430745814307458 - nodes in this community are weakly interconnected._