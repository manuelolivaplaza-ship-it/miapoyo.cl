# Conectores de ofertas

Jobicy está habilitado para avisos remotos internacionales en inglés cuya cobertura declarada admite postulaciones desde Chile, Latinoamérica o todo el mundo. En `/empleos` aparece exclusivamente en la pestaña «Remoto internacional (inglés)» y no cuenta como empleos locales en Chile. Se usa su API pública, se atribuye cada aviso a Jobicy y «Postular» abre la publicación que devuelve el proveedor. BNE, Empleos Públicos y Get on Board siguen pendientes para este buscador hasta contar con permiso escrito. Las bolsas excluidas (Computrabajo, Laborum, Chiletrabajos, Trabajando.com, Indeed y LinkedIn) carecen de conectores. [Permiso de Jobicy](https://jobicy.com/jobs-rss-feed#fair-use)

La fuente «Publicación directa de empleadores» (`publicacion-directa`) permite que empleadores con RUT chileno (módulo 11) o dominio corporativo publiquen avisos directamente en `/empleos/publicar`, sujetos a moderación (`availability = pending` hasta revisión) y filtro automático anti-estafa.

## Añadir una fuente con autorización (JSON o ATS)

Habilita la ingestión cuando el responsable autorice expresamente su uso en el catálogo, el calce, los avisos y la adaptación de CV. Si la autorización también cubre publicar agregados, habilita ese alcance en el conector. Para un feed compatible, define un arreglo JSON en la variable de servidor `MIAPOYO_JOB_FEEDS`.

Adaptadores soportados en el campo opcional `adapter`: `json` (por defecto), `greenhouse`, `lever`, `ashby`, `workable`, `smartrecruiters`, `teamtailor`, `bamboohr`, `buk` y `getonboard` (solo con permiso escrito).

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

En la versión actual el perfil y las notificaciones se guardan en el navegador con la cuenta local de prueba. La bandeja se actualiza cuando se abre o mientras MiApoyo está abierto. Correo y push quedan pendientes.

## Activar avisos del lado del servidor

Requiere identidad verificada y una base persistente. El perfil se registra por el identificador de la sesión de servidor, con consentimiento para guardar la búsqueda y una preferencia de avisos por separado. La cuenta local de prueba solo identifica una sesión en el navegador. Las búsquedas de esa cuenta se pueden ofrecer para importar después de verificar la sesión y pedir consentimiento.

El proceso programado deberá consultar el catálogo autorizado una vez por ejecución y aplicar las reglas de discoverJobs para cada perfil consentido. La inserción de avisos requiere una clave única por usuario y oferta para que un reintento sea seguro. La bandeja, el badge y el borrado deberán usar esa misma base. Pueden seguir usando el estado local mientras el almacenamiento de servidor esté desactivado.

## Niveles de conectores (`publico` vs `autorizado`) e ingesta v5

En la arquitectura v5 existen dos niveles de conectores además de la publicación directa (`directo`):

1. **Nivel `publico` (endpoints públicos de ATS y API pública de Get on Board v1.3):**
   - Consulta únicamente endpoints JSON o RSS que la propia empresa publica para sus vacantes (Greenhouse, Lever, Ashby, Teamtailor RSS, Workable) o APIs públicas licenciadas como Get on Board (Términos v1.3, §7.1).
   - Almacena únicamente metadatos estructurados y un extracto limpio de hasta 280 caracteres (`excerpt`) con limpieza previa de datos personales (PII: correos, teléfonos, RUT y nombres de reclutadores).
   - No reexpone la descripción completa (`full_description_allowed = false`), marca la vista de detalle en `noindex` sin `JobPosting` y enlaza siempre al sitio oficial de la empresa o `public_url` original para postular.
   - En tarjetas provenientes de Get on Board no se muestran bloques comerciales ni cursos de ProgramBI.
2. **Nivel `autorizado` (acuerdos escritos y feeds configurados por el empleador):**
   - Requiere autorización expresa o conexión verificada en `/empresas/conectar` (incluye ATS privados o con `robots.txt` restrictivo como SmartRecruiters o Buk).
   - Puede habilitar descripción completa (`fullDescriptionAllowed: true`) y `JobPosting` en Chile cuando el empleador lo autoriza.

### Worker de ingesta fuera de Vercel (`workers/ingesta`)

La consulta a endpoints externos de ATS no se ejecuta dentro de `app/api/**` ni en funciones de Vercel. Toda la recolección se realiza fuera de Vercel mediante `workers/ingesta` (`npm run ingesta:run` y `npm run ingesta:dry-run`), configurado con `MIAPOYO_INGESTA`, `MIAPOYO_BOT_UA` (`MiApoyoBot/1.0 (+https://miapoyo.cl/bot)`), `INGESTA_MAX_HOSTS`, `INGESTA_MIN_DELAY_MS` y `REVALIDATE_SECRET`.

El worker verifica `robots.txt` y `Crawl-delay` antes de consultar un host, respeta los retiros inmediatos registrados en `/empresas/retirar` (`miapoyo_source_optouts`), deduplica por URL canónica y similitud de trigramas (`>= 0.8`) priorizando fuentes directas y autorizadas, y actualiza `miapoyo_jobs` en Supabase.

### Descubrimiento de fuentes (`npm run fuentes:descubrir`)

El comando `npm run fuentes:descubrir` (`workers/ingesta/discover.ts`) audita la lista semilla de empresas y tableros ATS en Chile (`data/config/fuentes-empresas.seed.json`), valida que el dominio no corresponda a bolsas excluidas, verifica `robots.txt`, mide cuántas vacantes corresponden a Chile o remoto con cobertura en Chile y clasifica cada fuente como `activa` o `bloqueada` (dejando constancia del motivo para invitarlas a `/empresas/conectar` si corresponde).
