# Decisiones tomadas sin consulta (modo autónomo)

Manu pidió avanzar sin preguntas y elegir la opción recomendada. Cada decisión queda aquí, con su razón, para revisarla después.

## Cuentas y conversaciones

La cuenta de prueba se reemplazó por Supabase Auth. El perfil, los chats guardados, las postulaciones y las alertas que cada persona decide guardar quedan en Supabase.

**Decisión confirmada por Manu (3 de diciembre de 2026):** la búsqueda, la barra inferior de búsqueda (`SearchDock`), el análisis/creación de CV y el chat laboral son siempre gratuitos y funcionan sin cuenta (modo invitado). La cuenta se usa únicamente para guardar elementos, activar alertas y mantener seguimiento en la nube. La configuración está en [Supabase en MiApoyo](supabase.md).

## Datos (Prompt 2)
| Decisión | Razón |
|---|---|
| CSV abiertos bajo **CC BY-SA 4.0**, no CC BY 4.0 | El INE publica bajo CC BY-SA 4.0 y CompartirIgual exige la misma licencia en los derivados. Aplica también al Índice y a los gráficos insertables (P7). |
| SENCE SABE y mifuturo/SIES quedan en **«sin dato»** | No publican licencia de reutilización y mifuturo pide registro. Borradores de solicitud en `docs/solicitudes-permiso-datos.md`. |
| IPC desde los boletines del INE (oct 2025 y oct 2026) | No requiere cuenta. Se deflacta con la razón del mes central del periodo de referencia de la ESI. |
| Solo se publica lo **«fiable»** del estándar INE | El INE exige n ≥ 60, gdl ≥ 9 y CV ≤ 15 %, más estricto que el n ≥ 30 del brief. |
| Analista de datos → CIUO 2511 | CIUO-08.CL no nombra el cargo; 2511 coincide con ESCO. |
| Empleos Públicos y BNE excluidas | No se pudieron leer términos que permitan reutilizar avisos. |

## Indexación de fichas (Prompt 3)
| Decisión | Razón |
|---|---|
| Las 35 fichas `/sueldos/[cargo]` existen con datos reales, pero quedan en **noindex** mientras compartan el dato de su gran grupo con otros cargos | La ESI pública trae la ocupación solo a 1 dígito. La regla anti-duplicado del P3 prohíbe páginas indexables separadas sin dato propio. Se indexan solas cuando llegue dato propio (CIUO a 4 dígitos del INE o SABE). |
| Excepción configurable: `data/config/indexacion.json` → `forceIndexCargos` | Si Manu acepta el riesgo de duplicado para analista de datos, médico/a, enfermero/a, psicólogo/a y abogado/a, basta con listarlos ahí. |
| Hubs regionales `/sueldos/region/[region]` indexables (si tienen ≥ 10 cargos publicables) | Cada región tiene cifras propias por grupo: contenido distinto de verdad. |
| `/habilidades/[cargo]` no se genera todavía | Sin datos SABE la página quedaría vacía. La ruta se activa cuando haya datos. |
| FAQ de fichas con los patrones de búsqueda citados en el brief («cuánto gana un…», «sueldo … en {región}») | Sin acceso a Search Console ni permiso para extraer «Otras preguntas» de Google. Se amplía con GSC después del lanzamiento. |

## Guías (Prompt 4)
| Decisión | Razón |
|---|---|
| Las 15 guías se escriben completas pero quedan en estado **«en revisión»** (noindex, fuera del sitemap) | El brief exige autor real y revisión humana. No hay autor entregado. Se publican al asignar autor en `content/autores.ts` y marcar la guía como publicada. |

## IA (Prompt 5)
| Decisión | Razón |
|---|---|
| Proveedor: Anthropic (Claude) vía API, clave en `ANTHROPIC_API_KEY` | Manu no definió proveedor. Sin clave, las herramientas muestran «no disponible» sin inventar resultados. |
| Guardar CV y chats: «Próximamente» | Falta base de datos y autenticación real (Manu define hosting). Por defecto no se guarda nada, que es lo que exige el brief. |
| Habilidades del CV contra SABE: «no se puede determinar» | Sin datos SABE. El análisis entrega sueldo de referencia real, revisión de legibilidad ATS y redacción. |

## Alertas (Prompt 6)
| Decisión | Razón |
|---|---|
| Centro de avisos en «Próximamente», cero ofertas | No hay ninguna fuente de ofertas con permiso escrito. Se eliminan las ofertas de ejemplo. |
| Preferencias de alertas guardadas en el navegador | No hay base de datos todavía. El modelo ya guarda canal y frecuencia para el servidor futuro. |
| Web push preparado y apagado (`NEXT_PUBLIC_PUSH_ENABLED`) | Lo pide el brief. |

## Lanzamiento (Prompt 7)
| Decisión | Razón |
|---|---|
| Interruptor global `MIAPOYO_INDEXING=on` | Sin la variable, todo el sitio va en noindex y `robots.txt` bloquea el rastreo. |
| Sin contacto de prensa ni equipo con nombre | No se entregaron datos reales. Quedan como pendientes de Manu. |

## Dirección visual: vidrio líquido (referencia pedida por Manu)
| Decisión | Razón |
|---|---|
| Vidrio líquido en navbar, buscador del hero, chips, paneles sobre fotos y CTA flotante | Lo pidió Manu tomando como referencia una página de reclutadores. Se supera a propósito el tope habitual de vidrio del sistema antislop (R-37) porque es una petición explícita del dueño. Solo se usa sobre fotos, video o fondos oscuros, donde el desenfoque se nota. |
| Paleta sigue en negro, grises y blanco | El color lo pondrán las fotos y videos que elija Manu. Así la interfaz no compite con ellos. |
| Titulares en Instrument Serif con cursiva de acento; texto en Geist | Contraste editorial como el de la referencia, con una serif distinta para no copiarla. Las tablas, barras y fichas siguen en Geist por sus números tabulares. |
| Espacios de medios rotulados en `content/media.ts`, sin archivos descargados | Manu buscará las imágenes y videos. Mientras falte un archivo se ve un marcador que dice qué va ahí. Guía en `docs/medios.md`. |
| Animaciones de scroll solo con CSS (`animation-timeline`) y respetando «reducir movimiento» | Sin JavaScript extra. En navegadores sin soporte el contenido aparece normal. El video de fondo trae botón de pausa y no arranca solo si la persona pidió menos movimiento. |

## Cuenta por niveles, barra inferior y sin modo oscuro (pedido de Manu)
| Decisión | Razón |
|---|---|
| Se elimina el modo oscuro (selector y `next-themes`) | Manu lo consideró innecesario. Las secciones oscuras (hero, cifras, cierre) siguen usando la clase `.dark` de forma local. |
| Navegación sin banda de fondo: logo, menú y botones en píldoras de vidrio separadas | Pedido de Manu. El vidrio de cada píldora mantiene la lectura sobre cualquier contenido. |
| Barra de búsqueda fija abajo en todo el sitio, salvo `/asistente`, `/curriculum`, `/ingresar`, `/registro` y `/embed` | Esas páginas tienen su propio campo abajo o son formularios. En el inicio se oculta mientras se ve el buscador del hero, para no mostrar dos. |
| Escribir en la barra inferior sin cuenta funciona directo; el buscador del hero también es libre | Decisión confirmada por Manu (3 dic 2026): búsqueda, barra inferior, CV/análisis y chat son siempre gratuitos sin cuenta. Las cuentas quedan solo para guardar, recibir alertas y seguimiento en la nube. |
| Registro en 3 niveles: 1) correo y contraseña; 2) nombre, celular y región; 3) cargo, experiencia, estudios y modalidad | Pedido de Manu: entrar con lo mínimo y completar después en el panel. Los niveles 2 y 3 son opcionales y en orden. Lo que harán esos datos se rotula «próximamente» porque aún no existe. |
| Cuenta de prueba en el navegador; la contraseña nunca se guarda | No hay base de datos ni autenticación real todavía. «Eliminar mis datos» ahora borra también la cuenta y el perfil. |

## Lanzamiento y reglas consolidadas (3 de diciembre de 2026)
| Decisión | Razón |
|---|---|
| Búsqueda, barra inferior (`SearchDock`), CV, análisis y chat siempre gratuitos sin cuenta | Decisión confirmada por Manu (3 dic 2026). Las cuentas quedan solo para guardar, recibir alertas y seguimiento en la nube. Turnstile protege opcionalmente los endpoints de IA para invitados. |
| 9 fichas canónicas `/sueldos/grupo/[ciuo1]` (`1` a `9`) con procedencia `nivel` (`grupo-ciuo1`, `ocupacion-ciuo4`, `cargo-aviso`) | Agrupa la información de gran grupo CIUO-08.CL en una URL canónica por grupo (`sitemap-sueldos-grupos.xml`). `audit.ts` falla si una página indexable solo tiene `data-salary-level="grupo-ciuo1"` y muestra un monto monetario en `<title>`. |
| Carreras (`/carreras` y `/carreras/[slug]`) en `noindex` y fuera de sitemaps | Sin datos propios de mifuturo/SIES quedarían duplicadas o incompletas. `sitemap-carreras.xml` devuelve vacío y `overlap.ts` omite `/carreras*` mientras sigan `noindex`. |
| Empleos: empleadores directos, conectores ATS y pestaña internacional Jobicy | `sitemap-empleos.xml` incluye `/empleos`, avisos activos `/empleos/aviso/[id]` con `fullDescriptionAllowed: true` y agregados regionales con >= 10 ofertas (`publishedJobAggregates`). `/alertas` pasa a `sitemap-hubs.xml`. |
| Autor real `Manuel Oliva Plaza` | Permite publicar guías editoriales con autor comprobable y activar `/autores` y `/autores/[slug]` en `sitemap-guias.xml` cuando `authors.length > 0`. |
| Calculadoras laborales (`/herramientas/calculadora-sueldo-liquido` y `/herramientas/calculadora-finiquito`) | Herramientas utilitarias indexables incluidas en `sitemap-hubs.xml`. |
| Enlaces a `https://www.programbi.com` sin `sponsored` ni `nofollow` | Referencia editorial normal con dominio canónico `www`. `overlap.ts` compara contra `https://www.programbi.com`. |
| Redirección `miapoyo-cl.vercel.app` -> `https://miapoyo.cl/:path*` (301) con `MIAPOYO_INDEXING=on`, y `allow: /` en `VERCEL_ENV=preview` | En producción evita duplicidad en el subdominio de Vercel; en preview permite que Google lea la directiva `noindex`. |
| Umbral de similitud en `similarity.ts` bajado de `0.6` a `0.3` (30 % Jaccard 5-gramas) | Control más estricto contra contenido duplicado antes y después del lanzamiento. |

## Arquitectura Prompt v2 (3 de diciembre de 2026)
| Decisión | Razón |
|---|---|
| Presupuesto diario de IA atómico en Supabase (`ai_budget_ledger` + RPC) | Evita condiciones de carrera y controla el gasto diario por invitado, por usuario autenticado y global, aplicando tarifa por millón de tokens y multiplicador horario (`AI_PEAK_WINDOWS_UTC`). |
| Multi-chat de invitados con cookie cifrada (`GUEST_IDENTITY_SECRET`) | Permite mantener varias conversaciones sin cuenta, con identidad firmada y cifrada en el navegador sin exponer datos en texto plano. |
| Verificación de correo corporativo y cola de moderación para empleadores | Las ofertas publicadas por empleadores pasan por verificación de dominio/correo y estado de moderación (`MIAPOYO_ADMIN_EMAILS`) antes de quedar visibles e indexables. |
| `JobPosting` JSON-LD exclusivo para ofertas en Chile | Restringe el marcado estructurado `JobPosting` a avisos con ubicación en Chile (`addressCountry: "CL"`), evitando inconsistencias con ofertas internacionales de Jobicy. |
| Parámetros laborales versionados en `data/official/parametros-laborales.json` | Centraliza IMM, UF, UTM, topes imponibles, AFP, AFC y tramo Ley 40 horas con fuente y fecha de vigencia, validados por `npm run data:check-params`. |
| Deduplicación del índice de búsqueda RSC | Evita serializar el índice completo en múltiples componentes cliente del layout, reduciendo el payload RSC por página. |

## Prompt v3: `/datos/desempleo` indexable (3 de diciembre de 2026)
| Decisión | Razón |
|---|---|
| Se permite la misma intención en MiApoyo y ProgramBI solo con enfoque y contenido claramente distintos | Decisión de Manu (3 dic 2026): `/datos/desempleo` permanece indexable (sin `noindex`), con canonical propio e incluido en `sitemap-hubs.xml`. |
| Enfoque para quien busca trabajo en `/datos/desempleo` | Incorpora tasa de desocupación por sexo y región (INE ENE), tiempo de búsqueda (`e6_mes`/`e6_ano`), guía práctica «qué hacer si quedas cesante» (AFC, finiquito, derechos) y enlace normal a la serie histórica en ProgramBI. |

## Prompt v4: Plataforma, calce unificado, calculadoras y gobernanza (4 de diciembre de 2026)
| Decisión | Razón |
|---|---|
| Regla de cambio de la Promesa Pública | Cambiar `/nuestra-promesa` exige actualizar la página con la fecha del cambio y su registro visible para mantener transparencia verificable frente a personas y empleadores. |
| Configuración unificada del calce en `data/config/calce.json` | Centraliza pesos, umbrales (`highMatchThreshold`, `partialCap`) y mínimos de comparabilidad (`minComparableOffers`, `minDirectApplicants`) junto a `data/config/habilidades-sinonimos.json` para que alerta, radar y fichas compartan una sola lógica auditable. |
| Histéresis de indexación de 14 días | Evita que fichas de cargos, empresas o avisos entren y salgan del índice por fluctuaciones diarias de datos; solo cambian de estado tras sostener el umbral durante 14 días. |
| Métricas de empresas solo medidas (sin reseñas ni calificaciones) | Las fichas de empresas muestran exclusivamente métricas verificables (ofertas publicadas, respuesta, sueldos declarados), sin reseñas abiertas ni puntajes subjetivos. |
| Lista blanca de CSP (`Content-Security-Policy`) | Restringe orígenes de scripts, estilos, fuentes y conexiones permitidas a dominios propios y proveedores declarados (Supabase, Turnstile, analítica). El PDF del editor de CV suma `'wasm-unsafe-eval'` (solo WebAssembly, no `eval()`), `connect-src data:` (yoga incrustado) y `https://fonts.gstatic.com` (tipografías de las plantillas). |
| Flujo mensual de PR para parámetros laborales | `scripts/data/parametros.ts` y `scripts/data/check-params.ts` actualizan IMM, UF, UTM, topes y tramos SII en `data/official/parametros-laborales.json` mediante PR mensual revisable. |

## Prompt v5: Ingesta pública ética, buscador tolerante a errores y modo oscuro (4 de diciembre de 2026)
| Decisión | Razón |
|---|---|
| Reemplazo de la regla «Sin scraping» por ingesta exclusiva de endpoints públicos de empresas, páginas públicas con `robots.txt` favorable y APIs con licencia | Permite ampliar la cobertura de vacantes reales en Chile sin extraer datos de bolsas privadas excluidas (Computrabajo, Laborum, Chiletrabajos, Trabajando.com, Indeed, LinkedIn). Toda la recolección corre fuera de Vercel en `workers/ingesta` con `MiApoyoBot/1.0`, respeto estricto de `robots.txt`/`Crawl-delay` y retiro inmediato en `/empresas/retirar`. |
| Dos niveles de conectores: `publico` vs `autorizado` | En nivel `publico` (ATS abiertos y APIs públicas) solo se guarda un extracto limpio de hasta 280 caracteres sin PII, con detalle en `noindex` y enlace directo al empleador; en nivel `autorizado` (permiso escrito o conexión verificada en `/empresas/conectar`) se habilita descripción completa y ficha indexable según acuerdo. |
| Activación de Get on Board API v1.3 sin bloque comercial de cursos ProgramBI en sus tarjetas | Los Términos v1.3 (§7.1) de Get on Board otorgan licencia pública de uso de su API con atribución directa al `public_url` y actualización cada 24 h; se suprime el bloque comercial/cursos de ProgramBI en sus tarjetas para cumplir estrictamente sus condiciones de uso. |
| Buscador híbrido con Postgres `tsvector` + `pg_trgm` y snapshot en navegador | Combina búsqueda full-text en español (`unaccent` + diccionario `spanish`), similitud de trigramas y sinónimos chilenos (`data/config/sinonimos-empleo.json`) en Supabase junto a un motor en memoria sobre snapshot para respuestas bajo 100 ms con tolerancia a errores tipográficos. |
| Reactivación del modo oscuro | Se vuelve a habilitar el selector de modo oscuro en el sitio respetando la paleta en negro, grises y blanco y las secciones `.dark` existentes. |

## Prompt v6: Seguridad IA en servidor, calidad de avisos y despliegue determinista (4 de diciembre de 2026)
| Decisión | Razón |
|---|---|
| Interruptor `MIAPOYO_PROGRAMBI_GETONBOARD_COURSES=off` (por defecto apagado) | Mantiene apagado el bloque de cursos de ProgramBI en avisos y recomendaciones provenientes de Get on Board mientras esté pendiente la consulta legal sobre sus términos v1.3. |
| Precios IA obligatorios en producción y estimación conservadora por caracteres | Si `AI_PRICE_INPUT_PER_MTOK_USD` o `AI_PRICE_OUTPUT_PER_MTOK_USD` faltan o valen `0`, en producción las rutas de IA para invitados fallan cerrado (`503`) y `GET /api/chat` responde `available: false`. Se elimina el costo fallback fijo de `$0.001`: si el proveedor omite `usage`, se estima conservadoramente por caracteres (`ceil(chars / 3)`) y se registra `cost_source = 'estimate'`. |
| Tope de turnos por conversación en el servidor (`miapoyo_ai_guest_conversations`) | Cada conversación de invitado usa un `conversationToken` firmado ligado a `guestId` y un contador atómico en Supabase; recortar el historial en el cliente no reinicia el límite ni permite superarlo. `GUEST_IDENTITY_SECRET` (o `SUPABASE_SERVICE_ROLE_KEY`) es obligatorio en producción. |
| Vigencia unificada a 30 días (explicación de la diferencia de 48 avisos) | En v5 el worker aceptaba avisos de hasta 90 días con `validThrough` sintético a 45 días, mientras `getSearchCatalog()` filtraba por `validThrough >= today` (descartando 47 avisos de 46 a 90 días y 1 duplicado de Get on Board sin empresa). En v6 tanto la ingesta como el catálogo vivo aplican el límite único de 30 días y muestran el conteo «en snapshot / publicados» en `/fuentes`. |
| Commit determinista del snapshot sin `[skip ci]` y tope de 4 deploys/24 h | `hasSnapshotSemanticChanges()` compara el snapshot ignorando marcas de tiempo (`generatedAt`, `lastRunAt`, `lastVerifiedAt`); dos corridas sin cambios generan 0 commits. Cuando sí hay cambios reales, se commitea sin `[skip ci]` para que Vercel redespliegue el nuevo `jobs-snapshot.json` (máximo 4 veces en 24 h). |
| Metas de ubicación y modalidad `no_informada` | En avisos chilenos no remotos del snapshot se exige `>= 95 %` con región y `>= 90 %` con comuna cuando la ubicación nombra una ciudad reconocible. Si no se informa modalidad, se registra `no_informada` («Modalidad no informada») en lugar de asumir presencial. |

| Fusión de fuentes v7 | `lib/jobs/seed-sources.ts` fusiona `data/config/fuentes-empresas.seed.json` y `data/config/fuentes-candidatas-v7.json` sin duplicar (`ats` + `endpoint`). `activable` pasa a `activa` (excepto tableros de staffing/entrenamiento IA que quedan en `revisar`), Genoma queda `pendiente` («términos por revisar»), `link-out` va solo al directorio de `/empresas` y `requiere-permiso`/`bloqueada` quedan bloqueadas detrás de interruptores. |
| Filtro de calidad Chile v7 | `workers/ingesta/location.ts` excluye falsos positivos (Santiago de Querétaro, Santiago de Compostela, Santiago de los Caballeros, Valparaiso IN, Chile Chico fuera de Chile) y separa estrictamente los avisos remotos multipaís o LatAm hacia la pestaña remoto (`isInternationalRemote = true`), fuera de «Empleos en Chile». |
| Conectores ATS y crawler v7 | `workers/ingesta/adapters.ts` agrega `breezy`, `sap-csb` (solo en dominio propio del empleador, leyendo `sitemap.xml` `/job/` + microdatos `schema.org/JobPosting`, bloqueando `*.successfactors.com`), `genoma` (pendiente de términos), `gupy` (solo Chile) y lector `crawler` genérico (sitemap, JSON-LD, microdatos, tope 300 páginas por dominio y corrida, vencimiento 30 días desde primera vista). |
| Remoto Himalayas y Remote OK | Himalayas (`country=CL`, `ai_training=hide`, máximo 4 corridas/día, botón Postular con `applicationLink` sin cambios y enlace «Fuente: Himalayas») y Remote OK (Worldwide/LATAM/Chile, enlace dofollow «Fuente: Remote OK», sin logo) van solo a la pestaña remoto con etiqueta «Requiere inglés» si aplica. Nunca emiten `JobPosting` JSON-LD ni entran en `sitemap-empleos.xml` o `sitemap-empresas.xml`. |
| Directorio link-out en /empresas | `data/config/empresas-contratando.json` lista empresas con plataformas no ingestables (Trabajando marca blanca, SmartRecruiters, Buk, HiringRoom, Cornerstone, sitios propios) sin copiar avisos ni conteos. Enlaces salientes `rel="nofollow noopener"`, verificación mensual (`npm run empresas:verificar-enlaces`, se oculta tras 2 fallos) y retiro inmediato en `/empresas/retirar`. |
| Descubrimiento semanal e interruptores | `workers/ingesta/discover.ts` (`DISCOVERY_MAX_MINUTES=30`, `DISCOVERY_AUTO_ACTIVATE=off`, caché negativa 30 días, máximo 2.000 peticiones) propone empleadores en `/panel/fuentes`. Conectores de sector público (`SOURCE_EMPLEOS_PUBLICOS`, `SOURCE_BNE`, `SOURCE_OMIL`, `SOURCE_WORKDAY`, `SOURCE_EIGHTFOLD`) permanecen en `off` hasta tener permiso por escrito. |
| Deduplicación y métricas v7 | Similitud de título `>= 0,9` (misma empresa normalizada y comuna/remoto) con prioridad directa/autorizada > ATS empresa > sap-csb/crawler > Get on Board/APIs remotas. Vencimiento al desaparecer del origen o a los 30 días desde primera vista; pausa automática tras 3 corridas fallidas y alerta por caída > 50 %. |

## Prompt v8, v8c y Panel de Empresas (8 de diciembre de 2026)
| Decisión | Razón |
|---|---|
| Visibilidad por presencia de 90 días / 72 h (`isOfferVisibleByPresence`) | Evita perder ofertas vigentes de empresas reales cuando sus ATS no renuevan la fecha de publicación mientras siguen abiertas; se muestra `publicado hace N días` y se priorizan avisos `<= 7 días`. |
| Histéresis dual en facetas (`/empleos/[cargo]`, región y comuna) | Se indexan al alcanzar `>= 5` ofertas y solo salen del índice si bajan de `< 3` durante 7 días continuos (`miapoyo_indexing_hysteresis`). |
| Ronda 2 (v8c): cero enlaces a `trabajando.c`, Zoho Recruit + ADP CSV + Buk API con cifrado AES-256-GCM + borradores WhatsApp/correo | Respeta la exclusión estricta de agregadores competidores, suma fuentes oficiales y protege credenciales de clientes con `ATS_CREDENTIALS_KEY`. |
| Panel de empresas con carga Excel/CSV, feeds SSRF-safe, roles RBAC y búsqueda de talento con consentimiento (`TALENT_SEARCH_ENABLED !== "off"`) | Permite a pymes y grandes empresas operar gratis con plantillas seguras (`.xlsx` sin macros ni fórmulas, CSV neutralizado contra inyección de fórmulas) y mantiene `JobPosting` JSON-LD exclusivo para ofertas directas de empleadores verificados (0 en ingestadas). |

## Prompt v9: SEO maestro (9 de diciembre de 2026)
| Decisión | Razón |
|---|---|
| Una sola URL canónica `/empresas/publicar` para «publicar ofertas de empleo gratis»; `/empleos/publicar` en `noindex, follow` | Evita canibalización entre la landing comercial/informativa y el formulario directo; todos los enlaces internos de intención «publicar» apuntan a `/empresas/publicar`. |
| Fuente única de competidores en `data/config/competidores-empleador.json` y regla de indexación `>= 3` hechos verificados `<= 90` días | Impide afirmaciones no verificadas o desactualizadas en `/empresas/precios`, `/empresas/portales-de-empleo-chile` y `/empresas/alternativa-a-*`; si los datos vencen pasan automáticamente a `noindex`. |
| `JobPosting` JSON-LD e indexación de avisos exclusivos para ofertas directas del panel de empresas verificadas | Cierra la vía por la que ATS «autorizados» (`ats-*`) obtenían descripción completa e indexación; las ofertas ingestadas permanecen en `noindex` y fuera de `sitemap-empleos.xml`. |
| Fechas `lastmod` dinámicas en todos los sitemaps y segmento nuevo `sitemap-empresas-guias.xml` | Elimina fechas fijas antiguas (`2026-11-29` / `2026-12-03`) leyendo la fecha real de parámetros laborales, guías, competidores y snapshot. |
| Umbrales v9 con histéresis de 14 días (`10/6` cargo y comuna; `20/12` región; `3/2` empresa sin compuerta extra de métricas) | Eleva la calidad de facetas indexables y desbloquea la indexación de empresas reales elegibles con 3 o más avisos vigentes y bloque propio. |
| Fichas de sueldo `/sueldos/[cargo]` estrictamente con CIUO 4 dígitos publicable (CASEN sin microdatos locales) | Sin microdatos CASEN con licencia confirmada en `data/raw/casen/`, 0 fichas de cargo cambian de estado y se mantiene `noindex` estricto sin interpolar. |
