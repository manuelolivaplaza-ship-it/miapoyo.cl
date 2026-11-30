# Medición, indexación y rendimiento

Guía operativa del Prompt 7. Variables de entorno al final.

## 1. GA4 (propiedad propia de MiApoyo)

**Carga.** `components/site/analytics.tsx` carga gtag solo si `NODE_ENV === "production"`, existe `NEXT_PUBLIC_GA_ID` y el sitio se abre en el host de `NEXT_PUBLIC_SITE_URL`. Nunca en localhost, vistas previas ni staging. Para probar el aviso de cookies en local: `NEXT_PUBLIC_CONSENT_PREVIEW=1`.

**Consentimiento.** `components/site/consent.tsx`. Consent Mode v2: `ad_storage`, `ad_user_data`, `ad_personalization` y `analytics_storage` parten en `denied`; «Aceptar analítica» actualiza `analytics_storage` a `granted`. La elección se guarda en `localStorage` (`miapoyo-consent`). Los dos botones pesan lo mismo. Pendiente: un enlace para cambiar la elección (por ejemplo en `/privacidad`; borrar la clave `miapoyo-consent` la reinicia).

**Parámetros.** `track()` agrega `page_type` solo (home, sueldos_hub, sueldos_ficha, sueldos_region, carreras, desempleo, guia, herramienta, alertas, empleos, indice, institucional). Los enlaces con `data-track` envían además `section`, `course`, `cargo` (`data-cargo`) y `dataset` (`data-dataset`). Los enlaces a `/datos/*.csv` disparan `download_csv` sin atributos. `embed_copy` sale del botón «Insertar».

**Core Web Vitals de campo.** Con consentimiento, se carga `web-vitals` y se envía el evento `web_vitals` con `metric_name` (LCP, INP, CLS), `metric_value` (ms; CLS multiplicado por 1000), `metric_rating` y `metric_id`.

### Configuración en la interfaz de GA4
1. Crear la propiedad y un flujo web para `https://miapoyo.cl`. Copiar el ID `G-…` a `NEXT_PUBLIC_GA_ID`.
2. Administrar > Eventos > marcar como **evento clave**: `click_programbi`, `alert_create`, `cv_analysis_complete`, `sign_up`. (`alert_confirm` cuando existan las alertas por correo.)
3. Administrar > Definiciones personalizadas > **dimensiones de evento**: `cargo`, `region`, `section`, `course`, `page_type`. Opcional: `chart`, `dataset`, `metric_name` y la métrica `metric_value`.
4. **Tráfico interno**: Flujo de datos > Configurar ajustes de la etiqueta > Definir tráfico interno (IP de la oficina de ProgramBI), luego Filtros de datos > Tráfico interno > activar.
5. **Referencias no deseadas**: mismo menú > Mostrar todo > Enumerar referencias no deseadas: `programbi.com` no va aquí (es tráfico que queremos medir como referral); sí los dominios de pago y pasarelas que rompan sesiones.
6. Retención de datos de eventos: 14 meses. Desactivar señales de Google.
7. DebugView: abrir el sitio en producción con la extensión GA Debugger y comprobar `page_view`, `click_programbi`, `download_csv`, `web_vitals`.
8. Verificar que ningún evento lleve correo, nombre, RUT, texto de CV o de chat.

## 2. Embudo MiApoyo → ProgramBI
Los enlaces usan `programbiUrl()` con `utm_source=miapoyo&utm_medium=referral&utm_campaign={sección}&utm_content={curso|cargo}`. En programbi.com (su propio GA4):
- Informe de adquisición filtrado por `utm_source = miapoyo`: sesiones, leads («Temario y precios», WhatsApp, clase gratis) y ventas.
- Depende de que `generate_lead` de programbi.com esté corregido (prompt `ctr-cta-tracking` de ProgramBI). Hasta entonces el informe subcuenta leads.
- Con las alertas por correo: sumar `utm_source=miapoyo_alertas&utm_medium=email`.

### Tablero mensual (Looker Studio, gratis)
Fuentes: GA4 de MiApoyo, GA4 de ProgramBI y Search Console (MiApoyo). Páginas:
1. **Adquisición**: sesiones orgánicas de MiApoyo por segmento de sitemap (agrupar por `page_type`), usuarios nuevos, páginas por sesión.
2. **Embudo**: clics `click_programbi` por `section` y por `cargo`; clics por `course`; tasa clics / sesiones por `page_type`.
3. **Resultado en ProgramBI**: sesiones, leads y ventas con `utm_source=miapoyo`, por `utm_campaign`.
4. **Datos abiertos**: `download_csv` por `dataset`, `embed_copy` por `chart`.
5. **Rendimiento**: `web_vitals` p75 de LCP, INP, CLS por `page_type`.

## 3. Search Console y Bing
1. **GSC**: propiedad de **dominio** `miapoyo.cl`. Verificación por registro TXT en el DNS (lo hace Manu o quien administre el dominio).
2. **Bing Webmaster Tools**: importar desde GSC o verificar por DNS (CNAME/TXT).
3. Enviar el **índice** `https://miapoyo.cl/sitemap.xml` en ambos (agrupa `sitemap-paginas`, `-hubs`, `-sueldos-cargos`, `-sueldos-regiones`, `-habilidades`, `-carreras`, `-guias`, `-empleos`, `-indice`). Los segmentos vacíos no aparecen en el índice.
4. Línea base en GSC a las 2 semanas de abrir; revisión mensual (ver sección 7).
5. Nota: `app/robots.ts` bloquea `/embed/`. Google no ve el `noindex` de un iframe bloqueado, pero tampoco lo rastrea. Si algún embed aparece indexado, quitar `/embed/` del `disallow` para que lea el `noindex` (ya enviado por meta y cabecera).

## 4. IndexNow
- `lib/seo/indexnow.ts`, `app/api/indexnow/key/route.ts` y `scripts/seo/indexnow.ts`.
- Generar una clave (8 a 128 caracteres, letras, números y guion), definir `INDEXNOW_KEY` en producción. `next.config.ts` reescribe `/{clave}.txt` a la ruta que devuelve la clave.
- Tras publicar o actualizar: `MIAPOYO_INDEXING=on INDEXNOW_KEY=… npm run seo:indexnow` (todas las URLs de `allIndexableUrls()`), o `npm run seo:indexnow -- /indice/2026-11` para rutas puntuales. Se niega a correr sin el interruptor y sin la clave. Respuestas esperadas: 200 o 202.
- Comprobar que `https://miapoyo.cl/{clave}.txt` responde con la clave.

## 5. Control de similitud y canibalización (2b)
- **Similitud**: `npm run seo:overlap` compara el texto de cada página de MiApoyo con su equivalente en programbi.com; el límite es ~20 %. Correr al actualizar contenido de `/carreras`, `/datos/desempleo`, `/empleos` y las fichas de analista de datos, médico/a, enfermero/a, psicólogo/a y abogado/a.
- **Informe mensual de canibalización** (Looker Studio con dos fuentes de GSC, `miapoyo.cl` y `programbi.com`):
  - Tabla de consultas con impresiones en ambos dominios (unir por consulta), con impresiones, clics y posición de cada dominio y la variación frente al mes anterior. Foco: carreras, desempleo, analista de datos, médico/a, enfermero/a, psicólogo/a, abogado/a.
  - **Lista de consultas compartidas**: se guarda cada mes (hoja de cálculo) para ver cuándo empezó a aparecer el segundo dominio.
  - **Regla de revisión**: si una página de cualquiera de los dos sitios pierde posición (más de 3 puestos) o clics (más de 20 %) en una consulta compartida después de que el otro dominio empieza a aparecer, se marca. Se revisa el ángulo, el title, el H1 y el contenido de ambas páginas según la regla de diferenciación (`content/seo/diferenciacion.md`).

## 6. Core Web Vitals
- **Presupuesto** por plantilla en móvil (p75): LCP < 2,5 s, INP < 200 ms, CLS < 0,1. JS de cliente inicial ≤ 150 KB comprimido por ruta. Fuentes autoalojadas con `font-display: swap` (Geist por `next/font`).
- **Control de JS**: `npm run build && npm run perf:budget`. Lee `.next/diagnostics/route-bundle-stats.json`, comprime con gzip los chunks del primer render de cada ruta y sale con código 1 si alguna supera 150 KB (`JS_BUDGET_KB` cambia el límite). Dato de partida (build anterior): el JS sin comprimir de las rutas ronda 550 a 590 KB, así que es probable que varias rutas queden sobre el presupuesto hasta recortar; el script lo dirá con cifras reales.
- **Campo**: evento `web_vitals` en GA4 (solo con consentimiento) y el informe CrUX (Search Console > Core Web Vitals, o PageSpeed Insights).
- Lighthouse móvil ≥ 90 en las cuatro categorías por plantilla: se mide en el lanzamiento (no se corre en el desarrollo).

## 7. Seguimiento y poda
- A las 2 semanas: línea base en GSC. Cada mes: impresiones, clics, CTR y posición por segmento de sitemap; páginas indexadas frente a enviadas; consultas nuevas para FAQ y guías; cargos candidatos a escalar.
- **Regla de poda**: una página indexable sin impresiones tras **90 días** se revisa: se mejora, se fusiona o pasa a `noindex`.

## 8. Redirecciones, cabeceras y 410
- `next.config.ts`: 301 de `/guias/adaptar-cv-al-cargo` a `/guias/como-hacer-un-curriculum`; 301 de `www.miapoyo.cl` a `miapoyo.cl`; `nosniff` y `Referrer-Policy` siempre; HSTS (`max-age=63072000; includeSubDomains; preload`) solo en producción. **El 301 de `http` a `https` lo hace el hosting** (en Vercel es automático): comprobarlo.
- **410 (Gone)**: Next no tiene página 410. `proxy.ts` (Next 16 renombró `middleware`) responde 410 con un HTML con enlaces útiles para cada ruta exacta listada en `data/config/removed-urls.json` (arreglo de strings, por ejemplo `["/guias/vieja"]`). Para retirar una URL: sacarla de sitemaps y agregarla a la lista. Hoy la lista está vacía.
- Antes de pedir el sello `preload` de HSTS en hstspreload.org, confirmar que todos los subdominios funcionan con HTTPS.

## Variables de entorno
| Variable | Dónde | Para qué |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | producción | URL final (`https://miapoyo.cl`); define el host donde carga GA4 |
| `NEXT_PUBLIC_GA_ID` | producción | ID `G-…` de GA4 |
| `NEXT_PUBLIC_CONSENT_PREVIEW=1` | solo pruebas locales | muestra el aviso de cookies en localhost |
| `MIAPOYO_INDEXING=on` | solo producción, al lanzar | abre el sitio a indexación; nunca en staging o vistas previas |
| `INDEXNOW_KEY` | producción | clave de IndexNow y archivo `/{clave}.txt` |
| `JS_BUDGET_KB` | opcional | límite de `perf:budget` (150 por defecto) |
