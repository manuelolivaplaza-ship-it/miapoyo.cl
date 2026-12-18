# Criterios de mapeo entre carreras SIES y cargos MiApoyo

Este documento describe cómo MiApoyo.cl conecta las carreras genéricas oficiales del **SIES (Subsecretaría de Educación Superior, Mineduc / mifuturo.cl)** con la taxonomía de **44 cargos laborales** (`data/official/cargos.json`) basada en CIUO-08.CL.

No existe en Chile una tabla oficial que una cada carrera de educación superior con ocupaciones CIUO-08.CL. La correspondencia es editorial y propia de MiApoyo.

## 1. Regla de entidad única por carrera genérica SIES

- Cada carrera en `data/official/carreras.json` corresponde a **una sola URL y slug canónico** (`/carreras/{slug}`) alineado con una carrera genérica de `data/official/sies-carreras.json` (`siesSlug`).
- Cuando una misma carrera genérica se imparte en más de un tipo de institución (**Centros de Formación Técnica**, **Institutos Profesionales** o **Universidades**), todos esos estratos conviven dentro de un único objeto en `sies-carreras.json` (`byInstitutionType` e `institutions`), sin duplicar URLs por tipo de IES.
- Los análisis editoriales y resúmenes representativos usan promedio ponderado por titulados 2025 (`graduates2025.total`, con respaldo en matrícula total 2026 o peso 1), y conservan siempre el desglose completo por tipo de institución.

## 2. Criterios de mapeo y grados de confianza (`alta`, `media`, `baja`)

Cada carrera declarada en `data/official/carreras.json` incluye `mappingConfidence` y `mappingNote`:

- **`alta`**: La denominación de la carrera genérica SIES coincide de forma directa con la formación estándar requerida para los cargos asociados (por ejemplo, *Medicina* -> `medico`, *Derecho* -> `abogado` / `procurador-juridico`, *Técnico en Enfermería* -> `tecnico-en-enfermeria`, *Técnico en Contabilidad General* -> `asistente-contable` / `analista-contable`).
- **`media`**: La carrera es generalista o multidisciplinaria y cubre un abanico amplio de cargos afines, o bien el clasificador de 44 cargos no tiene un título específico de nicho y se enlaza al cargo funcional más cercano (por ejemplo, *Ingeniería Comercial* hacia finanzas, control de gestión, marketing, ventas y compras; *Ingeniería en Comercio Exterior* hacia compras y gestión comercial; *Ingeniería Eléctrica* hacia supervisión de operaciones, proyectos y mantenimiento).
- **`baja`**: Correspondencia indirecta o parcial (reservada para casos donde el vínculo depende fuertemente del rubro; actualmente no se fuerzan enlaces de confianza baja para ocupaciones que no exigen educación superior).

### Cargos excluidos intencionalmente del mapeo

De los 44 cargos de `data/official/cargos.json`, **41** quedan cubiertos por el catálogo ampliado de 35 carreras. Los **3** cargos restantes permanecen sin carreras asociadas (`relatedCareers: []`) de forma deliberada:

- `reponedor` (CIUO 9334)
- `conductor` (CIUO 8322)
- `auxiliar-de-aseo` (CIUO 9112)

En el mercado laboral chileno estas ocupaciones no tienen como requisito habitual una carrera de educación superior SIES; forzar un vínculo artificial degradaría la calidad de la orientación.

## 3. Reglas de indexación A4 (fichas `/carreras/{slug}` y hub `/carreras`)

Todos los umbrales viven en `data/config/indexacion.json` y `data/config/umbrales.json` (validados por Zod en `lib/data/schema.ts` y evaluados en `lib/data/carreras-sies.ts`):

### Requisitos obligatorios de entrada
1. **Coincidencia SIES con indicadores clave**: debe existir en `sies-carreras.json` con dato no nulo en `employability1y` y en `incomeAvgGrossMonthlyClp.year4` en al menos un tipo de IES.
2. **Al menos 1 cargo asociado**: `cargoSlugs.length >= 1`.
3. **Texto interpretativo original**: `analysisText` con al menos `minAnalysisWords` = **300 palabras**, sin plantillas repetitivas (similitud Jaccard de 5-shingles `<= 0.30` entre pares de fichas indexables) y sin guiones largos (`—`).
4. **Frescura SIES**: antigüedad de `downloadedAt` `<= siesMaxAgeDays` (**450 días**; advertencia en `siesWarnAgeDays` = **400 días**; falla de validación en `siesFailAgeDays` = **450 días**).

### Cinco bloques evaluados (a-e, mínimo `minBlocks` = 3)
- **(a) Detalle por institución SIES**: al menos `minInstitutionDetailForBlock` = **3** instituciones en `institutions`.
- **(b) Arancel anual 2026 y duración**: mediana de arancel anual 2026 (`tuition2026.medianClp`) y duración formal o real en semestres disponibles.
- **(c) Avisos laborales activos en Chile**: al menos `minActiveJobsForBlock` = **5** ofertas activas en `data/generated/jobs-snapshot.json` (excluyendo `availability === "closed"`, `sourceId === "jobicy"` y `isInternationalRemote === true`) que calcen con los `cargoSlugs` de la carrera.
- **(d) Ocupados INE ENE**: estimación nacional fiable en `data/official/ocupados.json` para los grandes grupos CIUO asociados a los cargos de la carrera.
- **(e) Cursos ProgramBI**: al menos 1 curso relacionado en `data/programbi/cursos.ts` vía los cargos asociados.

### Histéresis y hub
- **Histéresis de carreras (`careerHysteresisDays = 14`)**: si una carrera ya estaba `publicable: true` en `publicacion.json`, conserva los requisitos duros (SIES emp1y/inc4y, cargos, >= 300 palabras, frescura SIES) y cae temporalmente por debajo de 3 bloques (por ejemplo, variación semanal de avisos activos), mantiene indexación durante 14 días desde su última fecha `updatedAt` antes de pasar a `noindex`.
- **Hub `/carreras`**: es indexable cuando existen al menos `minIndexableCareersForHub` = **10** carreras indexables A4 y los datos SIES están vigentes.

## 4. Reglas de rankings A5 (`/carreras/rankings/{slug}`)

Se calculan estrictamente desde `sies-carreras.json`, `jobs-snapshot.json` y `carreras.json`, con mínimo `minCareersForRanking` = **10** carreras para ser indexables:

1. **`mejor-pagadas`**: todas las carreras del catálogo con `ingreso bruto 4.º año` en SIES, ordenadas descendentemente.
2. **`mayor-empleabilidad`**: todas las carreras con `empleabilidad 1.er año` en SIES, ordenadas descendentemente.
3. **`tecnicas-mejor-pagadas`**: exclusivamente carreras con filas `ip` y/o `cft` en `byInstitutionType`, usando **solo** el ingreso al 4.º año de IP/CFT.
4. **`mejor-pagadas-alta-empleabilidad`**: umbral explícito `highEmployabilityMinPct` = **75 %** de empleabilidad al 1.er año (3 de cada 4 titulados con empleo), ordenadas por ingreso bruto al 4.º año. Con 75 % califican más de 20 carreras del catálogo (muy por encima del mínimo de 10).
5. **`mas-avisos-activos`**: calculado exclusivamente con ofertas activas en Chile del snapshot de MiApoyo (`> 0` avisos), ordenadas descendentemente por avisos activos.

## 5. Catálogo actual (35 carreras mapeadas)

| Slug | Carrera SIES | Confianza | Cargos asociados | Estado esperado A4 |
| --- | --- | --- | --- | --- |
| `medicina` | Medicina | alta | `medico`, `jefe-de-servicio-clinico` | Indexable |
| `enfermeria` | Enfermería | alta | `enfermero`, `jefe-de-servicio-clinico` | Indexable |
| `psicologia` | Psicología | alta | `psicologo`, `analista-de-recursos-humanos` | Indexable |
| `derecho` | Derecho | alta | `abogado`, `procurador-juridico` | Indexable |
| `ingenieria-comercial` | Ingeniería Comercial | media | `analista-financiero`, `analista-de-control-de-gestion`, `ejecutivo-comercial`, `ejecutivo-de-ventas`, `jefe-de-ventas`, `analista-de-compras`, `analista-de-datos`, `especialista-de-marketing`, `analista-de-recursos-humanos`, `jefe-de-proyectos` | Indexable |
| `contador-auditor` | Contador Auditor | alta | `analista-contable`, `asistente-contable`, `analista-financiero` | Indexable |
| `ingenieria-civil-industrial` | Ingeniería Civil Industrial | alta | `analista-de-control-de-gestion`, `analista-de-datos`, `supervisor-de-operaciones`, `jefe-de-proyectos` | Indexable |
| `ingenieria-en-computacion-e-informatica` | Ingeniería en Computación e Informática | alta | `desarrollador-de-software`, `analista-de-datos`, `soporte-informatico` | Indexable |
| `tecnico-en-enfermeria` | Técnico en Enfermería | alta | `tecnico-en-enfermeria`, `asistente-de-cuidado-clinico` | Indexable |
| `ingenieria-civil-en-computacion-e-informatica` | Ingeniería Civil en Computación e Informática | alta | `desarrollador-de-software`, `analista-de-datos`, `jefe-de-proyectos` | Indexable |
| `administracion-de-empresas-e-ing-asociadas` | Administración de Empresas e Ing. Asociadas | media | `administrativo`, `ejecutivo-comercial`, `jefe-de-ventas`, `analista-de-compras`, `comprador`, `analista-de-control-de-gestion`, `supervisor-de-operaciones` | Indexable |
| `ingenieria-industrial` | Ingeniería Industrial | alta | `supervisor-de-operaciones`, `jefe-de-proyectos`, `analista-de-control-de-gestion`, `analista-de-datos` | Indexable |
| `ingenieria-en-control-de-gestion` | Ingeniería en Control de Gestión | alta | `analista-de-control-de-gestion`, `analista-de-datos`, `analista-financiero` | Indexable |
| `ingenieria-en-logistica` | Ingeniería en Logística | alta | `jefe-de-bodega`, `operador-logistico`, `analista-de-inventario`, `analista-de-compras`, `comprador`, `supervisor-de-operaciones` | Indexable |
| `ingenieria-en-recursos-humanos` | Ingeniería en Recursos Humanos | alta | `analista-de-recursos-humanos`, `analista-de-remuneraciones`, `asistente-de-recursos-humanos` | Indexable |
| `ingenieria-en-comercio-exterior` | Ingeniería en Comercio Exterior | media | `analista-de-compras`, `comprador`, `ejecutivo-comercial` | Indexable |
| `ingenieria-en-conectividad-y-redes` | Ingeniería en Conectividad y Redes | media | `soporte-informatico`, `desarrollador-de-software` | Indexable |
| `ingenieria-en-electricidad` | Ingeniería en Electricidad | media | `tecnico-de-mantenimiento`, `supervisor-de-operaciones`, `jefe-de-proyectos` | Indexable |
| `ingenieria-mecanica` | Ingeniería Mecánica | media | `tecnico-de-mantenimiento`, `supervisor-de-operaciones`, `jefe-de-proyectos` | Indexable |
| `ingenieria-civil-electrica` | Ingeniería Civil Eléctrica | media | `jefe-de-proyectos`, `supervisor-de-operaciones` | Indexable |
| `administracion-publica` | Administración Pública | media | `administrativo`, `analista-de-control-de-gestion`, `analista-de-recursos-humanos` | Indexable |
| `publicidad` | Publicidad | alta | `especialista-de-marketing`, `ejecutivo-comercial` | Indexable |
| `diseno-grafico` | Diseño Gráfico | alta | `disenador-ux-ui` | Indexable |
| `tecnico-en-administracion-de-empresas` | Técnico en Administración de Empresas | alta | `administrativo`, `asistente-administrativo`, `secretaria`, `asistente-contable`, `ejecutivo-de-ventas`, `vendedor` | Indexable |
| `tecnico-en-contabilidad-general` | Técnico en Contabilidad General | alta | `asistente-contable`, `analista-contable`, `analista-de-remuneraciones` | Indexable |
| `tecnico-en-computacion-e-informatica` | Técnico en Computación e Informática | alta | `soporte-informatico`, `desarrollador-de-software`, `digitador` | Indexable |
| `tecnico-en-logistica` | Técnico en Logística | alta | `operador-logistico`, `bodeguero`, `analista-de-inventario`, `jefe-de-bodega` | Indexable |
| `tecnico-en-administracion-de-recursos-humanos-y-personal` | Técnico en Administración de Recursos Humanos y Personal | alta | `asistente-de-recursos-humanos`, `analista-de-remuneraciones`, `administrativo` | Indexable |
| `tecnico-en-administracion-financiera-y-finanzas` | Técnico en Administración Financiera y Finanzas | media | `asistente-contable`, `analista-financiero`, `cajero` | Indexable |
| `tecnico-en-mantenimiento-industrial` | Técnico en Mantenimiento Industrial | alta | `tecnico-de-mantenimiento` | Indexable |
| `tecnico-en-administracion-en-marketing` | Técnico en Administración en Marketing | media | `especialista-de-marketing`, `vendedor` | Noindex (sin emp1y/ing4y SIES) |
| `tecnico-en-produccion-desarrollo-y-diseno-web` | Técnico en Producción, Desarrollo y Diseño Web | media | `desarrollador-de-software`, `disenador-ux-ui` | Noindex (sin emp1y/ing4y SIES) |
| `tecnico-en-refrigeracion-y-climatizacion` | Técnico en Refrigeración y Climatización | media | `tecnico-de-mantenimiento` | Noindex (< 3 bloques A4) |
| `tecnico-en-electronica-y-electronica-industrial` | Técnico en Electrónica y Electrónica Industrial | media | `tecnico-de-mantenimiento` | Noindex (< 3 bloques A4) |
| `secretariado-bilingue` | Secretariado Bilingüe | alta | `secretaria`, `asistente-administrativo`, `recepcionista` | Noindex (< 300 palabras y < 3 bloques) |
