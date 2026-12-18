# Solicitudes de permiso de reutilización de datos

MiApoyo no usa datos sin licencia o permiso explícito. SENCE SABE no publica una licencia de reutilización, así que sus secciones muestran «sin dato» hasta tener respuesta. Respecto de mifuturo.cl (SIES, Mineduc), por decisión de Manu del 2026-12-17 se autorizó la reutilización de sus planillas públicas oficiales citando fuente y edición. Abajo quedan los borradores y el registro de estado.

## 1. SENCE, sistema SABE

**Para:** [correo de contacto de SENCE, Unidad de Estudios u Observatorio Laboral]
**Asunto:** Solicitud de autorización para reutilizar datos de SABE en MiApoyo.cl

Estimados:

Escribo desde MiApoyo.cl, una plataforma gratuita de orientación laboral impulsada por ProgramBI. Queremos mostrar, para cada ocupación, las habilidades y requisitos que más aparecen en los avisos laborales según el sistema SABE, citando siempre a SENCE como fuente, con el periodo y un enlace a la publicación original.

Les pedimos:

1. Autorización para reutilizar los resultados publicados de SABE (informes trimestrales y anuales) en nuestro sitio, y bajo qué licencia o condiciones.
2. Si existe, acceso a los datos agregados en un formato reutilizable (por ejemplo, CSV o planilla) con ocupaciones CIUO-08.CL y habilidades o requisitos por periodo y región.
3. Indicaciones sobre cómo prefieren ser citados.

No publicaríamos datos de avisos individuales ni de empleadores, solo agregados.

Saludos,
[Nombre, cargo]
[ProgramBI / MiApoyo.cl, teléfono]

## 2. Mineduc, SIES (mifuturo.cl) — Resuelto (2026-12-17)

**Estado:** Reutilización aprobada por decisión de Manu el 2026-12-17 (`status: "activa"`, `reuseAllowed: true` en `data/official/fuentes.json`).
**Criterio:** Los buscadores de empleabilidad, ingresos, estadísticas de carreras, instituciones y carreras de `mifuturo.cl` son datos públicos oficiales descargables directamente sin registro. Se reutilizan citando explícitamente al SIES (Subsecretaría de Educación Superior, Mineduc), el archivo oficial y la edición correspondiente (`2026-2027` para empleabilidad, ingresos, estadísticas e instituciones; `2025-2026` para arancel anual 2026).

Borrador histórico conservado como referencia en caso de requerirse aclaración formal:

**Para:** [correo de contacto del SIES o de mifuturo.cl]
**Asunto:** Solicitud de autorización para reutilizar datos del Buscador de Empleabilidad e Ingresos

Estimados:

Escribo desde MiApoyo.cl, una plataforma gratuita de orientación laboral impulsada por ProgramBI. Queremos incluir en nuestras fichas de carreras los indicadores de empleabilidad al primer año e ingreso al cuarto año por carrera genérica, citando a SIES y mifuturo.cl con la edición y el periodo de cada dato.

Les pedimos:

1. Autorización para reutilizar esos indicadores en nuestro sitio y en archivos de datos abiertos derivados, y bajo qué licencia o condiciones.
2. Si existe, la base de datos de la edición 2026-2027 en un formato descargable sin registro, o el procedimiento formal para solicitarla.
3. Indicaciones sobre cómo prefieren ser citados.

Saludos,
[Nombre, cargo]
[ProgramBI / MiApoyo.cl, teléfono]

## 3. INE, datos a más de 1 dígito CIUO (Ley 20.285 de Transparencia)

La base pública de la ESI trae la ocupación solo a 1 dígito (gran grupo). Para publicar sueldos por ocupación específica, MiApoyo requiere tabulados especiales por CIUO-08.CL a 2, 3 o 4 dígitos solicitados vía Portal de Transparencia del INE (Ley 20.285).

**Organismo:** Instituto Nacional de Estadísticas (INE)
**Vía:** Solicitud de acceso a la información pública, Ley N.º 20.285 (portal.ine.cl / Consejo para la Transparencia)
**Asunto:** Solicitud de tabulado especial de ingresos por ocupación CIUO-08.CL (2 y 4 dígitos), Encuesta Suplementaria de Ingresos (ESI)

Señores Instituto Nacional de Estadísticas:

En virtud de la Ley N.º 20.285 sobre Acceso a la Información Pública, solicito la entrega en formato abierto (CSV o planilla electrónica) de un tabulado especial construido a partir de la Encuesta Suplementaria de Ingresos (ESI) más reciente disponible, con las siguientes especificaciones:

1. **Variable medida:** Ingreso líquido mensual de la ocupación principal (`ing_t_p`), expresado en pesos nominales del periodo de referencia.
2. **Desagregación ocupacional:** Clasificador CIUO-08.CL a 4 dígitos (grupos primarios) y, como respaldo cuando la muestra no sea publicable a 4 dígitos, a 2 dígitos (subgrupos principales), priorizando las ocupaciones listadas en `data/official/cargos.json`.
3. **Desagregación geográfica:** Total nacional y desagregado por las 16 regiones de Chile.
4. **Estadísticos solicitados por celda:** Percentiles 10, 25, 50 (mediana), 75 y 90, promedio, número de registros sin expandir (`n`), grados de libertad (`gdl`), error estándar y coeficiente de variación (`CV`), aplicando la evaluación de calidad según el Estándar para la evaluación de la calidad de las estimaciones en encuestas de hogares (INE, 2020) y suprimiendo o marcando las celdas no fiables conforme al secreto estadístico de la Ley 17.374.

La información se utilizará exclusivamente con fines de orientación laboral gratuita y transparencia estadística en MiApoyo.cl (ProgramBI), citando al INE, la serie exacta, el periodo y las notas de calidad muestral en cada cifra publicada.

Atentamente,
[Nombre completo y RUT]
[Correo electrónico de notificación]
ProgramBI / MiApoyo.cl

## 4. BNE y Empleos Públicos

Usar este borrador en un contacto separado con cada institución. Sustituir el nombre de la fuente y la firma antes de enviarlo. La BNE publica una [Mesa de Ayuda](https://ms.bne.cl/contacto). Empleos Públicos deriva las solicitudes al [canal ciudadano del Servicio Civil](https://www.serviciocivil.cl/contacto/).

**Asunto** Solicitud de acceso autorizado al catálogo público de [fuente]

Hola:

Desde MiApoyo.cl, plataforma gratuita de orientación laboral impulsada por ProgramBI, queremos ayudar a quienes buscan trabajo en Chile a encontrar sus avisos vigentes. Cada publicación identificaría la fuente y llevaría a su página original para postular.

¿Tienen una API o feed de avisos públicos que podamos integrar? Les pedimos indicar si autorizan mostrar los avisos, filtrarlos y ordenarlos según las preferencias de la persona, generar alertas dentro de MiApoyo y usar el texto público para que la persona adapte su CV. Nos sirve confirmar además si podemos publicar cifras agregadas por cargo y región, qué campos podemos mostrar y cada cuánto debemos actualizar o retirar un aviso cerrado.

Para la integración bastan el ID de la oferta, cargo, empleador cuando corresponda, región o comuna, jornada, fechas, sueldo si se declara y enlace original. También nos serviría conocer las condiciones de atribución y el canal para gestionar retiros o cambios.

Gracias,

[Nombre y cargo]
ProgramBI / MiApoyo.cl

### Anexo concreto para Empleos Públicos (Servicio Civil)

**Canal:** [Contacto ciudadano del Servicio Civil](https://www.serviciocivil.cl/contacto/) o Portal de Transparencia (Ley N.º 20.285)
**Asunto:** Solicitud de feed abierto (RSS o JSON) de convocatorias vigentes de Empleos Públicos para MiApoyo.cl

Estimados:

En complemento a la solicitud anterior, les consultamos si el Servicio Civil dispone o puede habilitar un feed público de datos abiertos en formato RSS o JSON con las convocatorias vigentes de `empleospublicos.cl`, que incluya al menos los siguientes campos por aviso:

1. Título del cargo o convocatoria.
2. Institución o servicio público convocante.
3. Región (y comuna, cuando aplique).
4. Renta bruta o grado de referencia declarado.
5. Fecha de cierre de postulación.
6. URL canónica oficial de la convocatoria en `empleospublicos.cl`.

Cada aviso en MiApoyo.cl mostraría únicamente esos datos de referencia con atribución explícita a Empleos Públicos y enlace directo al portal oficial para postular, retirando automáticamente las convocatorias cerradas.

Gracias,
[Nombre y cargo]
ProgramBI / MiApoyo.cl

## 5. Empleadores con feed propio

**Asunto** Invitación a publicar sus vacantes en MiApoyo.cl

Hola:

Queremos incorporar sus vacantes vigentes en MiApoyo.cl, una plataforma gratuita de orientación laboral en Chile. Cada aviso mostraría el nombre del empleador y enlazaría directamente a su publicación para que la persona postule allí.

¿Podemos probar con un feed JSON, RSS o una API que ustedes autoricen? Buscamos permiso para mostrar los avisos, recomendar coincidencias según el perfil, generar avisos dentro de MiApoyo y usar el texto autorizado cuando la persona quiera adaptar su CV. Si también autorizan cifras agregadas por cargo y región, por favor indíquenlo por separado.

¿Qué campos, frecuencia de consulta y plazo de retiro prefieren? Coordinamos una prueba con sus reglas de atribución y actualización.

Gracias,

[Nombre y cargo]
ProgramBI / MiApoyo.cl
