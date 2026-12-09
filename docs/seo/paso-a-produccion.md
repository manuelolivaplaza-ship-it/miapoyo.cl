# Paso a producción SEO — Checklist de Manu (`miapoyo.cl`)

Este documento resume los pasos manuales fuera del código para lanzar **miapoyo.cl** con indexación completa y sin errores técnicos.

## 1. Dominio y DNS (NIC Chile + Vercel)
1. Inscribir `miapoyo.cl` en NIC Chile.
2. Agregar `miapoyo.cl` y `www.miapoyo.cl` al proyecto en Vercel (Settings → Domains).
3. Apuntar registros DNS en NIC Chile según las instrucciones de Vercel y esperar propagación TLS/HTTPS.
   - Verificación:
     ```bash
     curl -I https://www.miapoyo.cl/
     curl -I https://miapoyo-cl.vercel.app/
     ```
     Ambas deben responder `301` hacia `https://miapoyo.cl/`.

## 2. Variables de entorno en Vercel (Production)
1. Fijar `NEXT_PUBLIC_SITE_URL=https://miapoyo.cl`.
2. Fijar `MIAPOYO_INDEXING=on`.
3. Verificar que existan también `EMPLOYER_SESSION_SECRET`, `ATS_CREDENTIALS_KEY`, `RESEND_API_KEY`, `CRON_SECRET`, `GOOGLE_INDEXING_SA_JSON` (opcional para avisos directos) y `TALENT_SEARCH_ENABLED=on`.
4. Ejecutar un nuevo deploy de producción en Vercel.

## 3. Verificación técnica post-deploy
1. Ejecutar el script integral contra producción:
   ```bash
   npm run seo:prelaunch -- https://miapoyo.cl
   npm run seo:audit -- https://miapoyo.cl
   ```
2. Revisar manualmente:
   - `https://miapoyo.cl/robots.txt` (debe permitir `/` y declarar `Sitemap: https://miapoyo.cl/sitemap.xml`)
   - `https://miapoyo.cl/sitemap.xml` y cada `sitemap-*.xml`
   - `https://miapoyo.cl/llms.txt`
   - `https://miapoyo.cl/empleos/publicar` (debe responder `noindex, follow`)
   - `https://miapoyo.cl/empresas/publicar`, `/empresas/precios`, `/empresas/portales-de-empleo-chile` y `/empresas/alternativa-a-*`

## 4. Google Search Console y analítica
1. Crear propiedad de dominio `sc-domain:miapoyo.cl` en Google Search Console (verificación por DNS TXT).
2. Enviar `https://miapoyo.cl/sitemap.xml`.
3. Solicitar indexación prioritaria de:
   - `https://miapoyo.cl/`
   - `https://miapoyo.cl/empresas/publicar`
   - `https://miapoyo.cl/empresas/precios`
   - `https://miapoyo.cl/empleos`
4. Conectar GA4 (`NEXT_PUBLIC_GA_ID`) y validar eventos en tiempo real.

## 5. Seguimiento en Search Console (Días 7 y 28)
- **Día 7:**
  - Revisar **Páginas → Indexadas vs Excluidas** (`noindex` intencional en `/empleos/publicar`, `/empleos/aviso/[ingerido]`, `/carreras`, `/sueldos/[cargo]` sin celda CIUO-4).
  - Confirmar que **0 ofertas ingestadas** reportan `JobPosting` en Mejoras → Empleos.
- **Día 28:**
  - Revisar consultas de empleador («publicar ofertas de empleo gratis», «alternativa a laborum», «cuánto cuesta publicar aviso de trabajo») en **Rendimiento**.
  - Confirmar que los sitemaps `sitemap-empleos-facetas.xml`, `sitemap-empresas.xml` y `sitemap-empresas-guias.xml` no reportan errores ni advertencias.
