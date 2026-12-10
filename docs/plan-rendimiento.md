# Diagnóstico y plan de rendimiento

## Resultados (9 dic 2026, después de aplicar el plan)

Mismo método que el diagnóstico: build de producción, `next start` y navegador de escritorio.

| Medición | Antes | Después |
|---|---|---|
| `computeRadar`, 4 perfiles + búsquedas (Node) | 15,0 s | 1,0 s, salida idéntica byte a byte |
| `/app/empleos`, hilo principal bloqueado | 24,6 s | 0,34 s |
| `/app/empleos`, contenido principal visible | 12,2 s | 1,9 s |
| Editor, bloqueo al abrir | 7,1 s | 0,7 s |
| Editor, el código empieza a bajar a los | 4,7 s | 0,26 s |
| Editor, bloqueo por cada cambio | ~4 s | 0 (el PDF se genera en un Web Worker) |
| Motor PDF (chunk) | 8,5 MB / 1,88 MB gzip | 2,7 MB / 854 KB gzip + íconos en JSON (187 KB gzip, una vez) |
| `/curriculum`, bloqueo / contenido principal visible | 594 ms / 0,93 s | 0 ms / 0,70 s |
| JS inicial `/terminos` · `/` · `/sueldos/[cargo]` | 229 · 303 · 245 KB | 171 · 249 · 190 KB |
| CSS global | 49 KB gzip | 40 KB gzip (el editor carga su hoja completa aparte) |

Qué se hizo:

- **Radar:** formateadores `Intl` reutilizados, `normalizeText` memoizada, `computeRadarCached` compartido por el shell, el resumen y Empleos, filtro de texto con `useDeferredValue`, y el catálogo conserva el mismo objeto si no cambió.
- **Editor:** precarga del código al abrir la ruta, sin catálogo de empleos en el editor, íconos del PDF solo en peso regular desde `public/vendor/pdf-icons/regular.json` (`scripts/reactive-resume/pdf-icons.mjs`) y PDF en un Web Worker, que vuelve al hilo principal si el worker falla. Además: debounce de 600 ms con solo el último cambio pendiente, una sola copia de pdf.js, `docx` y `fuse.js` cargados al usarlos, el selector de íconos reparado, y el CV en la nube ya no queda esperando para siempre si el efecto se desmonta.
- **Bundle compartido:**
  - zod fuera del layout: `lib/account/parse-profile.ts`, verificado contra `profileSchema` con 300.000 entradas aleatorias.
  - El popover de ubicación de Radix se carga en el primer clic.
  - `motion` pasó a `LazyMotion`.
  - El CSS se dividió en `app/tailwind-core.css` (tema y base; editar ahí), `app/globals.css` (excluye vendor) y `app/app/cv/editor/editor.css`.
- **Red:** `/api/app/estado` se pide en paralelo con `/api/cuenta`, y su respuesta solo se usa si su `ownerId` coincide con la cuenta. Sus dos consultas a Supabase también van en paralelo. La campana de alertas pide el catálogo cuando el navegador queda libre.

Lo que no se hizo, y por qué:

- **`getClaims()` en lugar de `getUser()`:** no entrega `created_at` (que se muestra en el perfil), no detecta cuentas borradas o bloqueadas hasta que vence el token y solo acelera con claves JWT asimétricas.
- **Catálogo sin campos:** los campos más pesados (descripción y fuente) se usan en el cliente, y la parte repetida ya se comprime bien con gzip. Recortarlo cambiaba funciones y ahorraba poco.
- Ninguna ruta baja todavía de 150 KB. Lo que queda es sobre todo react-dom y el runtime de Next (~128 KB). En la plataforma, zod sigue cargándose por otros módulos de `/app`.

Fecha de medición: 9 dic 2026. Build de producción del mismo día (commit `22d8ca3`) servido con `next start` en local y medido en el navegador integrado (escritorio, sin limitar CPU ni red). En un teléfono de gama media hay que multiplicar los tiempos de CPU por 3 o 4.

## Resumen

La sensación de lentitud es real, y no la causa el sitio público: viene de dos puntos de la plataforma.

1. **Radar de empleos (`/app`, `/app/empleos` y la campana del header).** `computeRadar` tarda **4–5 s por llamada** con las 1.228 ofertas actuales y se ejecuta sin memoizar, varias veces por render. En `/app/empleos` medimos **24,6 s de hilo principal bloqueado** y el contenido principal apareció a los **12,2 s**. Escribir en el buscador del radar vuelve a disparar el cálculo.
2. **Editor de CV.** Descarga **3,6 MB comprimidos** (15,5 MB de JS sin comprimir) y **cada cambio en el formulario congela la página ~4 s** mientras se regenera el PDF en el hilo principal.

Las páginas públicas (SEO) andan bien: en `/curriculum` el contenido principal aparece a los 0,9 s y el CLS es 0,001. Aun así, todas cargan unos 229 KB gzip de JS compartido, frente a un presupuesto de 150 KB.

## Mediciones

### Radar de empleos

| Medición | Valor |
|---|---|
| `computeRadar` (Node, 1.228 ofertas) | 4.143–5.226 ms por llamada |
| Igual, pero con los formateadores `Intl` cacheados | 747–830 ms (**≈6× más rápido**) |
| Tareas largas en `/app/empleos` | 9,9 s + 9,9 s + 4,8 s |
| Contenido principal en `/app/empleos` | 12,2 s |
| Catálogo `/api/empleos/catalogo` | 1,28 MB sin comprimir / 180 KB gzip, `cache: "no-store"` |

Causas (perfil de CPU):

- `lib/jobs/search-ranking.ts:50` y `lib/jobs/match.ts:157` crean un `Intl.ListFormat` nuevo **por oferta**, y `lib/jobs/freshness.ts:17` un `Intl.DateTimeFormat` nuevo por llamada. Crear un formateador `Intl` cuesta milisegundos; reutilizarlo es casi gratis.
- `normalizeText` (`lib/jobs/match.ts:75`) se aplica miles de veces sobre los mismos títulos y habilidades. Después de cachear `Intl`, esta función se lleva el 70 % del tiempo restante.
- `computeRadar` se llama sin `useMemo` en `app-shell.tsx:282`, `command-center.tsx:90` y `jobs-workspace.tsx:203`, y vuelve a correr en `jobs-workspace.tsx:1229` (vista previa de preferencias). El shell y la página repiten el mismo cálculo.
- `JobBell` (`components/jobs/job-notifications.tsx`), que se monta en el header de **todas las páginas** para usuarios con alertas, descarga el catálogo completo y ejecuta `rankJobs` también allí.
- El cron `app/api/cron/alertas` usa el mismo `rankJobs` por usuario: hoy gasta segundos de CPU de servidor por cada usuario.

### Editor de CV (`/app/cv/editor`)

| Medición | Valor |
|---|---|
| Transferido al abrir | 3,6 MB gzip (15,5 MB sin comprimir) |
| Chunk del motor PDF (`@react-pdf` + íconos) | **8,5 MB sin comprimir / 1,88 MB gzip** |
| Tareas largas al abrir | 7,1 s en total (la mayor: 3,8 s) |
| Al escribir en un campo | **~4,0 s de bloqueo** por cada actualización de la vista previa |
| El editor empieza a descargarse a los | 4,65 s (espera a `/api/cuenta` → `/api/app/cv`) |

Causas:

- **Íconos del PDF.** `vendor/reactive-resume/packages/pdf/src/templates/shared/primitives.tsx:5` importa `phosphor-icons-react-pdf/dynamic`, que trae **los 1.512 íconos en sus 6 pesos** (10.592 trazados SVG). Las plantillas solo usan el peso `regular`, y un CV usa como mucho una decena de íconos.
- **El PDF se genera en el hilo principal.** `preview.browser.tsx:110` llama a `pdf(doc).toBlob()` 100 ms después de cada pausa (`UPDATE_DEBOUNCE_MS = 100`). Esa generación no se puede cancelar: si escribes mientras se genera, los renders se encadenan.
- **Cascada de red.** `ResumeBuilder` espera la sesión (`/api/cuenta`, 1,5–2 s) y luego el CV en la nube (`/api/app/cv`) antes de montar el editor, y recién entonces pide el chunk del editor. Además `AppShell` descarga el catálogo de empleos (180 KB) aunque el editor no lo use.
- **Hay dos copias de pdf.js:** `pdfjs-dist` en el editor y `unpdf/pdfjs` en las vistas previas de `components/resume/*`.
- El chunk principal del editor (445 KB gzip) incluye `mammoth` (importar Word) y `fuse.js`, que solo se necesitan cuando el usuario importa un archivo o busca un ícono.

### JS y CSS compartidos (todas las páginas)

| Pieza | gzip | Comentario |
|---|---|---|
| react-dom + runtime de Next | ~128 KB | Base inevitable |
| **zod** | **31 KB** | Llega por `lib/account/session.ts` → `profileSchema`, que usa el header de todas las páginas |
| Radix Popper/Popover | 11 KB | `search-dock-location.tsx` lo importa aunque el popover esté cerrado |
| Radix Sheet/FocusScope/Presence | ~23 KB | Componentes que solo se abren al interactuar |
| `motion` | 44 KB | Home, `/curriculum`, `/ingresar` y `/registro` (vitrinas animadas) |
| CSS global | **50 KB gzip (338 KB sin comprimir)** | Bloquea el render; ~9,5 KB gzip son clases del editor de CV (`@source "../vendor/reactive-resume"`) |

Rutas sobre el presupuesto de 150 KB: **94 de 94** (`npm run perf:budget`). La más liviana, `/terminos`, carga 229 KB.

Lo que **no** es problema: el índice de búsqueda que el layout raíz pasa al cliente pesa solo 2,6 KB gzip, el logo PNG pesa 28 KB y las imágenes usan `next/image`.

## Plan de mejora

Todos los cambios se hacen en el cliente o en la lógica de cálculo. No cambian URLs, metadatos, contenido renderizado en el servidor, datos estructurados ni sitemaps, así que el **SEO no se toca**. Cada fase se verifica con las mismas mediciones de arriba.

### Fase 1: impacto alto, riesgo bajo (1–2 días)

1. **Cachear los formateadores `Intl`.** En `search-ranking.ts:50`, `match.ts:157` y `freshness.ts:17`, crear el formateador una sola vez a nivel de módulo. La salida es idéntica. *Efecto medido: radar de 4,7 s a 0,8 s.*
2. **Memoizar `normalizeText`** con un `Map` acotado (es una función pura). *Efecto estimado: radar a ~0,1–0,2 s.*
3. **Calcular el radar una sola vez por render**: `useMemo` en el shell y pasar el resultado por `PlatformRadarContext`, que ya existe. `command-center` y `jobs-workspace` leen del contexto en vez de recalcular. Usar `useDeferredValue` en el buscador del radar.
4. **Precargar el editor en paralelo**: lanzar `import("./reactive-editor")` al montar `ResumeBuilder`, sin esperar a la sesión ni al CV en la nube. *Ahorra ~4 s de cascada.*
5. **No descargar el catálogo en el editor**: `useCatalog(!pathname.startsWith("/app/cv/editor"))` en `AppShell`.
6. **Subir el debounce de la vista previa** de 100 ms a ~600 ms y no lanzar un render nuevo mientras otro está en curso: guardar solo el último pendiente.

### Fase 2: el editor de CV (3–5 días)

7. **Íconos del PDF solo en peso `regular` y bajo demanda.** Reemplazar el `Icon` de `primitives.tsx` por uno que lea los trazados de un JSON generado en el build (`public/vendor/pdf-icons/regular.json`, unos 150 KB gzip), cargado solo si el CV muestra íconos. *Efecto esperado: el chunk de 1,88 MB gzip baja a ~0,3 MB.* El resultado visual del PDF es el mismo.
8. **Generar el PDF en un Web Worker.** `@react-pdf/renderer` funciona dentro de un worker. El hilo principal le envía los datos del CV y recibe el blob. Escribir deja de congelar la página, aunque el PDF tarde lo mismo.
9. **Una sola copia de pdf.js**: unificar `unpdf/pdfjs` y `pdfjs-dist` en `pdfjs-dist` con su worker en `/vendor/pdfjs`.
10. **Carga diferida de `mammoth`, `docx` y `fuse.js`** con `import()` dentro de los manejadores de importar, exportar Word y buscar íconos.
11. **Reparar el selector de íconos**: usa las clases `ph ph-*` de `@phosphor-icons/web`, pero esa hoja de estilos no se carga en MiApoyo, así que hoy las celdas del selector salen vacías. Cargarla solo cuando se abre el popover.

### Fase 3: JS y CSS compartidos (2–3 días)

12. **Sacar zod del bundle global**: validar la cuenta guardada en `localStorage` (`lib/account/session.ts`) con un chequeo liviano escrito a mano, o con `zod/mini`. *−31 KB gzip en todas las páginas.*
13. **Cargar Radix solo al abrir**: el popover de ubicación del buscador y el Sheet se importan dinámicamente en el primer clic. *−15 a −30 KB.*
14. **`motion` → `LazyMotion` + `m`**, o animaciones CSS en las vitrinas de la home y de auth. *Unos −30 KB en `/`, `/curriculum`, `/ingresar` y `/registro`.*
15. **Separar el CSS del editor**: excluir `vendor/` del CSS global (`@source not`) y generar una hoja aparte que solo importe la ruta del editor. *−9,5 KB gzip de CSS que bloquea el render en todas las páginas.*
16. Revisar las clases con valores arbitrarios (146 KB del CSS sin comprimir) y, donde se repitan, convertirlas en tokens del tema.

### Fase 4: red y servidor (1–2 días)

17. **Sesión sin ida y vuelta a Supabase Auth**: usar `supabase.auth.getClaims()` (verifica el JWT localmente si el proyecto usa claves asimétricas) en lugar de `getUser()` en `lib/account/server.ts:104`. *`/api/cuenta`, `/api/app/estado` y `/api/app/cv` se aceleran.*
18. **Un solo endpoint de arranque** para la plataforma (cuenta + estado + resumen del CV), o al menos lanzar esas llamadas en paralelo.
19. **Catálogo más liviano para el radar**: mandar a la lista solo los campos que se muestran, sin descripción, y la descripción al abrir una oferta. Quitar `cache: "no-store"` del cliente para aprovechar el `s-maxage` que ya existe. *Sería mejor aún calcular el radar en el servidor o en un worker.*
20. **`JobBell` solo con el catálogo en caché**: que no descargue ni rankee el catálogo en páginas públicas. El servidor ya calcula notificaciones (`/api/app/notificaciones`).

### Cómo verificar cada fase

- `npm run build && npm run perf:budget` para el JS por ruta.
- Las mediciones de este documento en `next start`: tareas largas en `/app/empleos` y en el editor al escribir, y transferencia del editor.
- `npm run seo:audit` y `npm run test` para confirmar que el SEO y la lógica no cambian. Para los cambios del radar, comparar la salida de `computeRadar` antes y después con el catálogo actual: tiene que ser idéntica.

### Resultado esperado

| Pantalla | Hoy | Tras las fases 1 y 2 |
|---|---|---|
| `/app/empleos`, hilo bloqueado | ~25 s | < 0,5 s |
| Editor, bloqueo al escribir | ~4 s por cambio | ~0 (el PDF se genera en un worker) |
| Editor, descarga | 3,6 MB gzip | ~1,5 MB gzip |
| Editor, inicio de descarga | 4,7 s | < 1 s |
| JS compartido (fase 3) | 229 KB | ~160–170 KB |
