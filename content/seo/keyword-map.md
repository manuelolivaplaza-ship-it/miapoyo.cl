# Mapa palabra clave a URL

Regla: **una URL de MiApoyo por intención de búsqueda**. Antes de crear una guía o página, busca aquí si la intención ya tiene dueña. Si dos páginas compiten por la misma consulta, se fusionan o se redirige una (301) a la otra.

Estado: `rev` = escrita, en revisión editorial (noindex, fuera del sitemap); `pub` = publicada con autor real; `borr` = borrador con brief en `content/guias/borradores.ts`; `P3` = página de datos del Prompt 3.

## Guías (15 iniciales)

| Intención / palabra clave | URL | Clúster | Estado | Nota |
|---|---|---|---|---|
| como hacer un curriculum, curriculum, cv, formato curriculum chile | `/guias/como-hacer-un-curriculum` | Currículum (pilar) | rev | Cabeza difícil; apuntar primero a la cola larga |
| curriculum ats, cv ats, que es un ats | `/guias/curriculum-ats` | Currículum | rev | En alza en Trends |
| curriculum sin experiencia, cv sin experiencia | `/guias/curriculum-sin-experiencia` | Currículum | rev | Documento (no confundir con búsqueda de trabajo) |
| carta de presentacion, carta de presentacion ejemplo | `/guias/carta-de-presentacion` | Carta y postulación (pilar) | rev | |
| entrevista de trabajo, como prepararse para una entrevista | `/guias/entrevista-de-trabajo` | Entrevista (pilar) | rev | |
| preguntas entrevista de trabajo, preguntas frecuentes con respuestas | `/guias/preguntas-entrevista-de-trabajo` | Entrevista | rev | Intención distinta del pilar: banco de preguntas |
| trabajo sin experiencia, primer trabajo sin experiencia | `/guias/trabajo-sin-experiencia` | Primer empleo | rev | Búsqueda (no documento) |
| practica profesional | `/guias/practica-profesional` | Primer empleo | rev | |
| primer empleo, como conseguir el primer trabajo | `/guias/primer-empleo` | Primer empleo (pilar) | rev | |
| trabajo remoto, trabajo remoto chile | `/guias/trabajo-remoto` | Trabajo remoto (pilar) | rev | |
| finiquito, que incluye el finiquito | `/guias/finiquito` | Término de contrato (pilar) | rev | Informativo; enlaza a la guía «finiquito en Excel» de ProgramBI |
| seguro de cesantia como cobrar, requisitos | `/guias/seguro-de-cesantia` | Término de contrato | rev | Fuente AFC |
| cursos gratis, cursos gratis con certificado | `/guias/cursos-gratis` | Formación (pilar) | rev | Revisión mensual de vigencia |
| cursos sence, como postular a cursos sence | `/guias/cursos-sence` | Formación | rev | Revisión mensual de vigencia |
| que estudiar | `/guias/que-estudiar` | Formación | rev | Orienta con datos de cargo; test vocacional se queda en programbi.com |

## Guías en borrador (con brief)

| Intención / palabra clave | URL futura | Clúster |
|---|---|---|
| formato curriculum chile | `/guias/formato-de-curriculum-en-chile-2026` | Currículum |
| curriculum para practica profesional | `/guias/curriculum-para-practica-profesional` | Currículum |
| errores en el curriculum | `/guias/errores-comunes-en-el-curriculum` | Currículum |
| curriculum administrativo | `/guias/curriculum-administrativo` | Currículum |
| curriculum ventas | `/guias/curriculum-ventas` | Currículum |
| curriculum contador / finanzas | `/guias/curriculum-contable-finanzas` | Currículum |
| curriculum bodeguero / logistica | `/guias/curriculum-logistica` | Currículum |
| curriculum analista de datos | `/guias/curriculum-analista-de-datos` | Currículum |
| carta de presentacion sin experiencia | `/guias/carta-de-presentacion-sin-experiencia` | Carta |
| carta para practica profesional | `/guias/carta-de-presentacion-para-practica` | Carta |
| pretension de renta | `/guias/pretension-de-renta` | Carta (enlaza a `/sueldos`) |
| seguimiento postulacion | `/guias/seguimiento-despues-de-postular` | Carta |
| entrevista por videollamada | `/guias/entrevista-de-trabajo-por-videollamada` | Entrevista |
| prueba psicolaboral | `/guias/prueba-psicolaboral` | Entrevista |
| preguntas para hacer al entrevistador | `/guias/preguntas-para-hacerle-al-entrevistador` | Entrevista |
| trabajo part time estudiantes | `/guias/trabajo-part-time-para-estudiantes` | Primer empleo |
| como armar un portafolio | `/guias/como-armar-un-portafolio` | Primer empleo |
| trabajo remoto donde buscar | `/guias/donde-buscar-trabajo-remoto` | Trabajo remoto |
| habilidades trabajo remoto | `/guias/habilidades-para-trabajo-remoto` | Trabajo remoto |
| ley teletrabajo chile | `/guias/ley-de-teletrabajo` | Trabajo remoto |
| becas programas publicos | `/guias/becas-y-programas-publicos` | Formación |
| cursos de ia gratis con certificado | `/guias/cursos-de-ia-gratis-con-certificado` | Formación |
| como elegir un curso | `/guias/como-elegir-un-curso` | Formación |

## Páginas de datos y herramientas

| Intención / palabra clave | URL | Estado | Nota |
|---|---|---|---|
| cuanto gana un {cargo}, sueldo {cargo} | `/sueldos/[cargo]` | P3 | Las guías enlazan; no se crean guías de sueldo. Noindex mientras compartan dato de gran grupo (ver `docs/decisiones.md`) |
| sueldo {cargo} en {región} | `/sueldos/[cargo]/[region]` y `/sueldos/region/[region]` | P3 | |
| sueldos en Chile | `/sueldos` | P3 | |
| trabajar de {carrera}, en que trabaja un {titulado} | `/carreras/[slug]` | P3 | Ángulo cargos × región |
| carreras | `/carreras` | P3 | |
| desempleo por region, donde hay trabajo | `/datos/desempleo` | P3 | Ángulo región × ocupación |
| descargar datos abiertos | `/datos/descargas` | P3 | CC BY-SA 4.0 |
| metodología y fuentes | `/metodologia`, `/fuentes` | P2 | |
| que piden para {cargo}, como ser {cargo} | `/habilidades/[cargo]` | Pendiente | No se genera sin datos SABE |
| analizar curriculum | `/curriculum` | P5 | Herramienta |
| alertas de empleo | `/alertas` | P6 | Herramienta |
| política editorial | `/politica-editorial` | P4 | Indexable |

## Reglas de mantenimiento

1. Una intención, una URL. Cabeza difícil (curriculum, cv) en el pilar; cola larga en satélites.
2. Una guía solo se indexa si está «publicada» y su `authorSlug` existe en `content/autores.ts`.
3. Title ≤ 50 caracteres antes de « · MiApoyo»; meta ≤ 155; H1 único.
4. El slug antiguo `adaptar-cv-al-cargo` se redirige con 301 (manejado fuera de este archivo) a `/guias/como-hacer-un-curriculum`.
5. Al agregar una guía: registrarla en `content/guias/index.ts`, quitarla de `borradores.ts` y agregarla a este mapa.
