# Conectores de ofertas

Jobicy está habilitado para avisos remotos internacionales en inglés cuya cobertura declarada admite postulaciones desde Chile, Latinoamérica o todo el mundo. En `/empleos` aparece exclusivamente en la pestaña «Remoto internacional (inglés)» y no cuenta como empleos locales en Chile. Se usa su API pública, se atribuye cada aviso a Jobicy y «Postular» abre la publicación que devuelve el proveedor. [Permiso de Jobicy](https://jobicy.com/jobs-rss-feed#fair-use)

Get on Board está activo en nivel `publico` mediante su API pública sin clave bajo Términos v1.3 (§7.1): se atribuye la empresa real que contrata y la fuente «Get on Board» con enlace directo al `public_url` original, se actualiza al menos cada 24 horas y el bloque de cursos de ProgramBI permanece **apagado** (`MIAPOYO_PROGRAMBI_GETONBOARD_COURSES=off`) hasta resolver la consulta legal pendiente sobre el alcance de «cobrar» y la exhibición de cursos junto a sus avisos. BNE y Empleos Públicos siguen en estado `pendiente` hasta contar con permiso escrito de reutilización. Las bolsas privadas excluidas (Computrabajo, Laborum, Chiletrabajos, Trabajando.com, Indeed y LinkedIn) carecen de conectores.

La fuente «Publicación directa de empleadores» (`publicacion-directa`) permite que empleadores con RUT chileno (módulo 11) o dominio corporativo publiquen avisos directamente en `/empleos/publicar`, sujetos a moderación (`availability = pending` hasta revisión) y filtro automático anti-estafa.

## Añadir una fuente con autorización (JSON o ATS)

Habilita la ingestión cuando el responsable autorice expresamente su uso en el catálogo, el calce, los avisos y la adaptación de CV. Si la autorización también cubre publicar agregados, habilita ese alcance en el conector. Para un feed compatible, define un arreglo JSON en la variable de servidor `MIAPOYO_JOB_FEEDS`.

Adaptadores soportados en el campo opcional `adapter`: `json` (por defecto), `greenhouse`, `lever`, `ashby`, `workable`, `smartrecruiters`, `teamtailor`, `bamboohr`, `buk` y `getonboard` (API pública v1.3 en nivel `publico`, o `autorizado` si existe acuerdo escrito adicional).

    [
      {
        "id": "empleador-ejemplo",
        "name": "Empleador de ejemplo",
        "adapter": "greenhouse",
        "companyName": "Empleador de ejemplo",
        "endpoint": "https://boards-api.greenhouse.io/v1/boards/ejemplo/jobs?content=true",
        "feedHost": "boards-api.greenhouse.io",
        "applyHosts": ["boards.greenhouse.io"],
        "terms": "https://empleador.example/permiso",
        "approvedAt": "2026-12-03",
        "permission": "catalogo-calce-alertas-cv",
        "aggregates": false,
        "fullDescriptionAllowed": false
      }
    ]

Para `adapter: "json"`, el feed responde un objeto con un arreglo `offers` siguiendo `offerSchema` en `lib/jobs/catalog-model.ts`. Usa URLs HTTPS directas al aviso, slugs regionales de MiApoyo y sueldo, moneda y periodo solo cuando los declare el empleador. Los feeds se consultan desde el servidor y comparten una caché por instancia de una hora. Los avisos con más de 30 días de antigüedad, vencidos, sin enlace autorizado o marcados con riesgo alto en `lib/jobs/scam-filter.ts` quedan fuera del catálogo activo. Los duplicados por empresa, título y comuna dentro de 14 días se fusionan conservando la fuente primaria y registrando `alsoPublishedOn`.

Si el feed declara requisitos y habilidades deseables por separado, usa requiredSkills y preferredSkills. El campo skills acepta habilidades mencionadas en el aviso. Para Jobicy se usan los encabezados que identifican requisitos y habilidades deseables. El calce alto requiere una coincidencia directa de cargo y evidencia de experiencia o habilidades pedidas. Los datos insuficientes producen un calce parcial y quedan fuera de las alertas.

Jobicy confirma la vigencia por lote. La consulta se guarda una hora por instancia y distingue entre aviso abierto, cerrado y estado desconocido. Si falla el servicio, el aviso reciente puede mostrarse con vigencia por confirmar. Un aviso abierto guardado conserva su enlace aunque salga de la ventana de siete días del feed. [Consulta de vigencia](https://jobicy.com/jobs-rss-feed#batch-status)

El sitemap solo publica combinaciones de cargo y región con al menos diez avisos vigentes con permiso para agregarlos. La mediana de sueldo requiere al menos cinco avisos comparables en CLP mensuales.

El perfil guardado, las postulaciones y las alertas por correo/push funcionan con cuenta verificada en Supabase Auth (`miapoyo_profiles`, `miapoyo_job_alerts`), mientras que la búsqueda, el calce y el asistente también operan en modo invitado sin cuenta.

### Worker de ingesta fuera de Vercel (`workers/ingesta`)

La consulta a endpoints externos de ATS no se ejecuta dentro de `app/api/**` ni en funciones de Vercel. Toda la recolección se realiza fuera de Vercel mediante `workers/ingesta` (`npm run ingesta:run` y `npm run ingesta:dry-run`), configurado con `MIAPOYO_INGESTA`, `MIAPOYO_BOT_UA` (`MiApoyoBot/1.0 (+https://miapoyo.cl/bot)`), `INGESTA_MAX_HOSTS` (por defecto `4`, máximo `8`), `INGESTA_MIN_DELAY_MS` (por defecto `1000`) y `REVALIDATE_SECRET`.

El worker verifica `robots.txt` y `Crawl-delay` antes de consultar un host, respeta los retiros inmediatos registrados en `/empresas/retirar` (`miapoyo_source_optouts`), deduplica por URL canónica y similitud de trigramas (`>= 0.8`) priorizando fuentes directas y autorizadas, aplica vigencia máxima de 30 días, mide métricas de ubicación y actualiza `data/generated/jobs-snapshot.json` + `miapoyo_jobs` en Supabase.

### Workflows de GitHub Actions

1. **Ingesta automática (`.github/workflows/ingesta.yml`)**:
   - **Frecuencia**: cada 6 horas (`0 */6 * * *` UTC) y manual (`workflow_dispatch`, con opción `dry_run: true|false`).
   - **Qué hace**: ejecuta `npm run ingesta:run`, escribe `data/generated/jobs-snapshot.json` solo si cambiaron los avisos (sin marcas de tiempo volátiles), y hace commit/push a `master` sin `[skip ci]` (con tope de 4 deploys cada 24 h) para disparar el despliegue en Vercel.
   - **Secretos y variables**: secretos `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `REVALIDATE_SECRET`; variables `MIAPOYO_INGESTA` (`off` para pausar), `MIAPOYO_BOT_UA`, `INGESTA_MAX_HOSTS` (`4`), `INGESTA_MIN_DELAY_MS` (`1000`), `NEXT_PUBLIC_SITE_URL`.
   - **Cómo pausar o lanzar**: en GitHub -> Settings -> Variables -> Actions fija `MIAPOYO_INGESTA=off` para pausar; o usa Actions -> «Ingesta de empleos» -> «Run workflow» para lanzar a mano.
2. **Parámetros laborales mensuales (`.github/workflows/parametros-mensuales.yml`)**:
   - **Frecuencia**: día 2 de cada mes a las 09:00 UTC (`0 9 2 * *`) y manual (`workflow_dispatch`).
   - **Qué hace**: ejecuta `npm run data:parametros` y `npm run data:validate`; si cambió `data/official/parametros-laborales.json`, abre un Pull Request (`chore/parametros-mensuales`) sin auto-merge para revisión humana.
   - **Secretos opcionales**: `BCCH_API_USER`, `BCCH_API_PASS`, `CMF_API_KEY`.

### Descubrimiento de fuentes (`npm run fuentes:descubrir`)

El comando `npm run fuentes:descubrir` (`workers/ingesta/discover.ts`) audita la lista semilla de empresas y tableros ATS en Chile (`data/config/fuentes-empresas.seed.json`), valida que el dominio no corresponda a bolsas excluidas, verifica `robots.txt`, mide cuántas vacantes corresponden a Chile o remoto con cobertura en Chile y clasifica cada fuente como `activa`, `pendiente` o `bloqueada` (dejando constancia del motivo para invitarlas a `/empresas/conectar` si corresponde).


## Conectores y formatos agregados en v7

- **SAP SuccessFactors CSB (`sap-csb`)**: únicamente en dominio propio de la empresa (por ejemplo `empleos.duoc.cl`, `empleos.codelco.cl`, `carrera.sonda.com`, `jobs.engie.com`). Lee `sitemap.xml` (`/job/`) con caché incremental por `lastmod`, tope de 300 páginas por corrida y parser de microdatos `schema.org/JobPosting`. Bloquea cualquier host `*.successfactors.com`.
- **Breezy HR (`breezy`)**: `https://{slug}.breezy.hr/json`.
- **Teamtailor NA (`teamtailor`)**: soporta tanto `*.teamtailor.com/jobs.rss` como `*.na.teamtailor.com/jobs.rss`.
- **Genoma (`genoma`)**: `jobs.genoma.work/sitemap.xml` filtrado por prefijo de empresa; queda en estado `pendiente` hasta aprobar términos en `/panel/fuentes`.
- **Gupy (`gupy`)**: `sitemap.xml` + JSON-LD `JobPosting`, filtrando estrictamente `addressCountry` Chile.
- **Crawler genérico (`crawler`)**: lee en orden sitemap de avisos, JSON-LD `JobPosting` y microdatos `JobPosting` (sin selectores HTML ad hoc), con tope de 300 páginas por corrida.
- **Himalayas (`himalayas`) y Remote OK (`remoteok`)**: solo pestaña remoto, sin `JobPosting` ni inclusión en sitemaps. Himalayas conserva `applicationLink` intacto y enlaza a «Fuente: Himalayas»; Remote OK incluye enlace dofollow «Fuente: Remote OK» sin logo.
- **OMIL (`omil`, detrás de `SOURCE_OMIL=on`)**: acepta archivo CSV o JSON (`OMIL_FEED_PATH`) con columnas/campos obligatorios `municipio`, `responsable`, `titulo`, `empresa`, `comuna`, `region`, `fecha_publicacion`, `vigencia_hasta`, `url_postulacion`.
