# MiApoyo.cl

Plataforma chilena de empleos verificados, sueldos reales basados en datos oficiales (INE ESI, INE ENE, MDSF CASEN, SII/AFC), calculadoras laborales y orientación de carrera con IA.

## Desarrollo local

1. Copia `.env.example` a `.env.local` y completa las credenciales necesarias.
2. Ejecuta:

```bash
npm install
npm run dev
```

## Scripts principales

- `npm run typecheck`: Verificación de tipos TypeScript (`tsc --noEmit`).
- `npm run lint`: ESLint sobre todo el repositorio.
- `npm test`: Suite de pruebas (`match`, `job-search`, `calculators`, `ingesta`, `ai-security`, `seo`).
- `npm run build`: Valida datos oficiales (`data:validate`) y compila Next.js 16.
- `npm run ingesta:dry-run` / `npm run ingesta:run`: Ejecuta el worker de ingesta fuera de Vercel (`workers/ingesta/index.ts`).
- `npm run fuentes:descubrir`: Audita tableros ATS y `robots.txt`.
- `npm run data:parametros` / `npm run data:check-params`: Actualiza y verifica parámetros laborales chilenos.
- `npm run seo:prelaunch` / `npm run seo:audit`: Auditorías SEO y de metadatos.

## Workflows de GitHub Actions

- **Ingesta automática (`.github/workflows/ingesta.yml`)**: corre cada 6 horas (`0 */6 * * *` UTC) y permite ejecución manual (`workflow_dispatch`, con opción `dry_run`). Ejecuta `workers/ingesta`, actualiza `data/generated/jobs-snapshot.json` solo cuando hay cambios reales en las ofertas (sin marcas de tiempo volátiles) y hace commit sin `[skip ci]` (máximo 4 deploys en 24 h) para disparar el redespliegue en Vercel. Usa los secretos `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `REVALIDATE_SECRET` y las variables `MIAPOYO_INGESTA` (`off` para pausar), `MIAPOYO_BOT_UA`, `INGESTA_MAX_HOSTS` (`4`), `INGESTA_MIN_DELAY_MS` (`1000`) y `NEXT_PUBLIC_SITE_URL`.
- **Parámetros laborales mensuales (`.github/workflows/parametros-mensuales.yml`)**: corre el día 2 de cada mes a las 09:00 UTC (`0 9 2 * *`) o a mano. Ejecuta `npm run data:parametros` y `npm run data:validate`, y si cambió `data/official/parametros-laborales.json`, abre un Pull Request (`chore/parametros-mensuales`) sin auto-merge para revisión. Puede usar secretos opcionales `BCCH_API_USER`, `BCCH_API_PASS` y `CMF_API_KEY`.

Más detalles sobre conectores, permisos y decisiones técnicas en `docs/conectores-empleo.md` y `docs/decisiones.md`.
