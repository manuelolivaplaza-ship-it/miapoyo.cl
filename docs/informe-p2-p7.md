# Informe de entrega: Prompts 2 a 7

Fecha: 29 de noviembre de 2026. Decisiones tomadas sin consulta: `docs/decisiones.md`.

## Verificación final
| Control | Resultado |
|---|---|
| `npm run build` (1.193 páginas) | Sin errores, con y sin `MIAPOYO_INDEXING=on` |
| `npx tsc --noEmit` y `npx eslint .` | Sin errores ni avisos |
| `npm run data:validate` | 12 archivos válidos; una cifra sin fuente o fecha rompe el build (prebuild) |
| `npm run seo:audit` (56 URLs de los sitemaps) | 0 problemas: 200, indexable, canonical propio, un H1, title ≤ 60 y meta ≤ 155 únicos, JSON-LD válido, ≥ 3 enlaces internos entrantes, sin «—» ni «Datos de ejemplo» |
| `npm run seo:overlap` vs programbi.com | 0,0 % a 4,6 % (límite 20 %), title y H1 distintos en las 11 páginas equivalentes |
| `npm run seo:similarity` (fichas de cargo) | Ninguna ficha indexable sobre 0,6. Las que comparten dato de grupo llegan a 0,76 a 0,90: por eso van en noindex |
| Desborde horizontal a 375 px | 0 en 22 plantillas |
| Click-through | Registro con validación → panel; crear alerta (se guarda); exportar/eliminar datos; tema claro/oscuro; botón «Insertar»; APIs de IA sin clave responden 503 con mensaje claro; consola sin errores |

### Lighthouse móvil (laboratorio, este equipo)
Accesibilidad, Buenas prácticas y SEO: **100** en todas las plantillas indexables (las guías en revisión dan SEO 66 porque están en noindex a propósito).

| Plantilla | Rendimiento |
|---|---|
| `/sueldos/region/biobio` | 93 |
| `/guias` | 94 |
| `/carreras/ingenieria-comercial` | 95 |
| `/empleos` | 91 |
| `/sueldos/conductor/biobio` | 91 |
| `/curriculum` | 90 |
| `/asistente` | 89 |
| `/` | 88 |
| `/sueldos` | 87 |
| `/metodologia` | 86 |
| `/alertas` | 86 |
| `/datos/desempleo` | 82 |
| `/sueldos/conductor` | 81 |

Rendimiento no llega a 90 en todas. Diagnóstico: en localhost el JS se ejecuta antes del primer pintado y la simulación de Lighthouse suma ese tiempo al LCP (medido sin simular: FCP = LCP = 0,85 s). CLS = 0 en todas. Hay que medir con PageSpeed Insights en un deploy de prueba. El presupuesto de JS (`npm run perf:budget`) da 158 a 210 KB comprimidos por ruta frente a 150 KB: unos 119 KB son React y Next; lo propio son 40 a 90 KB.

## Prompt 2: datos
- **Fuentes activas:** INE ESI 2025 (sueldos), INE ENE agosto-octubre 2026 (desempleo, ocupados, informalidad), IPC del INE (octubre 2025 y 2026). La réplica calza exacto con el INE (media nacional $962.944,70; mediana $680.000; desempleo 10,0 %; RM 10,5 %; informalidad 27,0 %).
- **Licencias:** INE bajo CC BY-SA 4.0; los CSV de MiApoyo van bajo CC BY-SA 4.0. SENCE SABE y mifuturo: «sin dato» hasta tener permiso (borradores en `docs/solicitudes-permiso-datos.md`). Empleos Públicos y BNE excluidas.
- **Cobertura:** 35 cargos con sueldo nacional fiable; 496 de 560 cargo × región; 17 de 17 tasas de desempleo; 4 de 9 carreras con ≥ 2 cargos publicables.
- **Hueco principal:** la ESI pública trae la ocupación a 1 dígito. Para sueldos por cargo exacto hay que pedir al INE tabulados a 4 dígitos (borrador en el mismo documento).
- **Cadencia:** `data/config/cadencia.json`; comandos `npm run data:download`, `data:all`.

## Prompt 3: SEO programático
- 35 fichas nacionales, 496 regionales, 16 hubs regionales, 9 carreras, desempleo con cortes región × ocupación.
- **Indexables hoy:** 16 hubs regionales, `/sueldos/conductor` y sus regionales (único cargo de su grupo), 4 carreras, hubs. **En noindex:** 34 fichas de cargo y sus regionales (comparten el dato del gran grupo; regla anti-duplicado) y 5 carreras con 1 cargo. Se indexan solas cuando haya dato propio, o forzándolas en `data/config/indexacion.json`.
- `/habilidades/[cargo]` no se genera: no hay datos SABE.
- Schema: `Occupation` con `MonetaryAmountDistribution`, `BreadcrumbList`, `FAQPage`, `Dataset`. OG estática por ficha. Sitemaps segmentados con índice.

## Prompt 4: guías
- 15 guías completas (1.000 a 1.500 palabras), 7 clústeres, plantilla, `/politica-editorial`, `/autores`, 3 plantillas DOCX, 23 borradores con brief, `content/seo/keyword-map.md` y `diferenciacion.md`.
- Todas en estado «revisión» (noindex) hasta que haya **autor real** y revisión humana. Las de finiquito y seguro de cesantía citan Código del Trabajo, DT y AFC; los montos del Fondo Solidario vencen el 28-02-2027.

## Prompt 5: IA
- Analizador de CV y asistente con Claude (`claude-opus-5-5`, configurable), anclados en los datos de MiApoyo, con protección contra instrucciones ocultas, enmascarado de RUT/correo/teléfono, consentimiento, nada guardado por defecto y límites por IP.
- Sin `ANTHROPIC_API_KEY` muestran «no disponible». Habilidades del CV: «no se puede determinar» hasta tener SABE.

## Prompt 6: alertas
- Alertas v1 en la app con preferencias completas, centro de avisos en `/panel`, exportar y eliminar datos, push preparado y apagado. Cero ofertas: ninguna fuente tiene permiso escrito (Get on Board pendiente de confirmación). Datos en el navegador hasta tener base de datos.

## Prompt 7: medición y lanzamiento
- GA4 con Consent Mode v2 (solo producción y dominio final), Core Web Vitals de campo, IndexNow, Índice MiApoyo (edición 2026-11), gráficos insertables, `/prensa`, redirecciones, 410, cabeceras de seguridad, interruptor `MIAPOYO_INDEXING`, `content/seo/lanzamiento.md` y `docs/medicion.md`.

## Pendientes de Manu
1. Clave `ANTHROPIC_API_KEY` y acuerdo de tratamiento de datos con Anthropic.
2. Hosting y base de datos (cuentas reales, guardar CV/chats, alertas en servidor, límites compartidos).
3. Autor real (y revisor para guías YMYL) para publicar las guías.
4. Permisos: SENCE SABE, mifuturo/SIES, fuentes de ofertas (Get on Board, BNE, Empleos Públicos); tabulados INE a 4 dígitos.
5. GA4, GSC, Bing, DNS (www), `INDEXNOW_KEY`, contacto de prensa, nombres del equipo, datos legales en `/privacidad` y `/terminos` y confirmar en bcn.cl la vigencia de la Ley 21.719.
6. Medir Lighthouse en un deploy de prueba y decidir si recortar JS para el presupuesto de 150 KB.
