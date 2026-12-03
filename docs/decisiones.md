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
