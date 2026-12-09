# Puntaje de encaje perfil–oferta

Puntaje 0–100 entre el perfil de una persona y cada oferta, calculado en el servidor y explicable
(«Encajas 82%: tienes 5 de 7 habilidades; te faltan Power BI y SQL»). No agrega código al navegador
salvo la llamada a la API y la línea de explicación en la tarjeta.

## Piezas

| Pieza | Archivo |
| --- | --- |
| Diccionario de habilidades (alias, sinónimos, «implica») | `data/config/encaje-habilidades.json`, `lib/encaje/dictionary.ts` |
| Ocupaciones CIUO-08 (equivalente a ISCO-08, base de ESCO) | `lib/encaje/occupations.ts` |
| Extracción de campos por oferta | `lib/encaje/extract.ts` |
| LLM barato para ofertas ambiguas | `lib/encaje/llm.ts` |
| Almacén incremental de campos | `lib/encaje/store.ts` → `data/generated/encaje-features.json` |
| Paso de la ingesta | `workers/ingesta/encaje.ts` (se llama al final de `workers/ingesta/index.ts`) |
| Perfil (cuentas e invitados) | `lib/encaje/profile.ts`, `lib/encaje/subject.ts` |
| Puntaje y filtros duros | `lib/encaje/score.ts`, pesos en `data/config/encaje.json` |
| Ranking, caché y pgvector | `lib/encaje/rank.ts`, `lib/encaje/embeddings.ts` |
| API | `POST /api/encaje` (ranking), `POST /api/encaje/senal` (feedback) |
| Interfaz | `components/jobs/empleos-hub-studio.tsx` (orden «Mejor para ti»), `components/jobs/job-card-v5.tsx` |
| Migración | `supabase/migrations/20261208000100_v7_encaje.sql` |

## 1. Campos por oferta (ingesta)

Para cada oferta: ocupación normalizada (código CIUO-08 de 4 dígitos y etiqueta), habilidades
obligatorias, deseables y excluyentes, años mínimos (y si son excluyentes), seniority, modalidad,
región y comuna, alcance del remoto, sueldo mensual en CLP, estudios mínimos e inglés.

- Diccionario primero: alias y sinónimos (incluye `data/config/habilidades-sinonimos.json`), con la
  frase y la sección del aviso para separar obligatorias («requisitos», «excluyente») de deseables
  («deseable», «valoraremos»).
- LLM solo si queda ambigua (sin ocupación reconocible, o texto largo sin ninguna habilidad):
  `claude-haiku-5-5`, sin razonamiento extendido, salida JSON validada con zod. La respuesta queda en
  `data/generated/encaje-llm-cache.json` por huella del texto, así que no se paga dos veces.
  Se activa con `ANTHROPIC_API_KEY` (`ENCAJE_LLM=off` la apaga).
- Incremental: cada oferta guarda una huella de su entrada, del extractor y de los diccionarios. Solo
  se reprocesan las nuevas o cambiadas. Si cambia el diccionario, se reprocesan todas (sin volver a
  pagar LLM: el caché es por texto).
- Completar las existentes una vez: `npm run encaje:backfill` (usa la instantánea publicada).

## 2. Perfil

Mismos campos que la oferta.

- Cuentas: Radar de MiApoyo (cargos, habilidades, años, región, comuna, local/remoto, sueldo mínimo)
  más lo extraído del CV (`miapoyo_resumes`), estudios y modalidad del perfil.
- Invitados: el navegador manda el perfil que arma desde su CV local (borrador del creador de CV o
  CV subido). La persona se identifica con el cookie firmado `miapoyo_guest` (HMAC), sin cuenta.

## 3. Puntaje

Primero filtros duros (la oferta queda fuera de «Mejor para ti»):

- Ubicación: otra región sin remoto; remoto solo para el extranjero.
- Modalidad: busca solo remoto y la oferta es presencial o híbrida; busca híbrido y es presencial.
- Requisitos excluyentes: años, inglés o estudios excluyentes por sobre el perfil, o una habilidad
  excluyente que el perfil no tiene (solo si el perfil declara 3 o más habilidades).

Después la suma ponderada (pesos en `data/config/encaje.json`):

| Componente | Peso | Cómo |
| --- | --- | --- |
| Habilidades | 40 | Cobertura suavizada; las obligatorias pesan ×2 y cada habilidad se multiplica por su rareza (IDF en el catálogo, entre 0,6 y 2,2) |
| Ocupación | 25 | Mismo título, mismo grupo CIUO (unidad > subgrupo > subprincipal > gran grupo), ocupaciones vecinas y, si hay pgvector, similitud semántica |
| Seniority | 15 | Años del perfil contra años pedidos y nivel del cargo |
| Ubicación y modalidad | 10 | Misma comuna, misma región, remoto |
| Sueldo | 5 | Sueldo publicado contra sueldo esperado (tolerancia 15 %) |
| Estudios e idiomas | 5 | Nivel pedido contra nivel del perfil |

Un componente sin datos en el perfil no cuenta, y los demás se reescalan. Bajo 40 no se muestra el
porcentaje («Encaje bajo: …»).

## 4. Recuperación semántica y caché

- `miapoyo_job_features.embedding vector(512)` con índice HNSW (`vector_cosine_ops`). La ingesta
  calcula el embedding solo de ofertas nuevas o cambiadas.
- El embedding del perfil se calcula solo cuando cambia el perfil, después de responder (`after`).
- `miapoyo_match_jobs(embedding, 200)` trae las 200 más cercanas; el puntaje las reordena.
- Proveedor por entorno: `EMBEDDINGS_PROVIDER=voyage|openai`, `EMBEDDINGS_API_KEY`, opcionales
  `EMBEDDINGS_MODEL` y `EMBEDDINGS_BASE_URL`. Modelos por defecto: `voyage-3.5-lite` (multilingüe) o
  `text-embedding-3-small`, ambos a 512 dimensiones.
- Sin embeddings, se puntúa el catálogo completo en memoria (~1.000 ofertas, p95 ≈ 27 ms).
- Caché por persona: memoria (LRU, 30 min) y `miapoyo_fit_cache`. La clave incluye la huella del
  perfil, la versión del catálogo y la de los pesos: se recalcula solo si entran ofertas nuevas, cambia
  el perfil o cambian los pesos.

## 5. Explicación

Cada tarjeta muestra «Encajas N%: tienes h de t habilidades; te faltan A y B». Las faltantes enlazan
al curso de ProgramBI relacionado (Excel, Power BI, SQL, Python, Análisis de datos; ver
`lib/encaje/courses.ts`), excepto en ofertas de Get on Board.

## 6. Orden y señales

- «Mejor para ti» aparece en /empleos cuando hay perfil y queda como orden inicial (si la persona no
  eligió otro).
- Señales guardadas en `miapoyo_fit_feedback` con el puntaje y sus componentes recalculados en el
  servidor: guardar, «no me interesa» (descartar) y clic en postular.
- `npm run encaje:ajustar-pesos` ajusta una regresión logística con coeficientes no negativos sobre los
  componentes y la mezcla 30 % con los pesos actuales (mínimo 200 señales). `-- --aplicar` escribe
  `data/config/encaje.json`; al cambiar la versión de pesos, los cachés se invalidan solos.

## 7. Evaluación

- `data/eval/encaje-candidatos.json`: 15 perfiles × 20 ofertas = 300 parejas (`npm run encaje:crear-set`).
- `data/eval/encaje-etiquetas.json`: etiquetas relevante / no relevante. **Las puso un modelo (Claude)
  en un subagente que no vio el puntaje, no personas.** Conviene revisarlas a mano.
- `npm run encaje:evaluar` reporta Precisión@10 por perfil, Precisión@min(10, R), precisión y cobertura
  con encaje ≥ 60, y la latencia del ranking (`-- --detalle` muestra los primeros de cada perfil).

Resultado al 8 de diciembre de 2026:

| Métrica | Valor |
| --- | --- |
| Precisión@10 estándar | 0,313 (techo del set: 0,37) |
| Precisión@min(10, R) | 0,575 |
| Precisión con encaje ≥ 60 | 0,500 (cobertura 0,536) |
| Latencia del ranking, 953 ofertas | p50 ≈ 15 ms, p95 ≈ 27 ms |

El set tiene 56 parejas relevantes de 300 (de 1 a 10 por perfil). Con tan pocas relevantes, la
Precisión@10 estándar no puede pasar de 0,37 aunque el orden sea perfecto, así que el criterio de
0,7 no se puede medir con este set. Para medirlo hacen falta al menos 10 ofertas relevantes por perfil
(más candidatos por perfil, o etiquetas revisadas por personas).

## 8. Costos (por cada 1.000 ofertas nuevas)

`npm run encaje:costo` lo calcula con los datos de la última corrida y falla si el peor caso pasa de
USD 0,10.

| | Llamadas | Tokens por llamada | USD |
| --- | --- | --- | --- |
| LLM típico (19,4 % ambiguas) | 194 | ~1.180 entrada + 160 salida | 0,039 |
| LLM peor caso (tope 25 % de las nuevas) | 250 | 1.450 + 400 | 0,086 |
| Embeddings (512 dim.) | 1 lote | ~350 por oferta | 0,007 |

Precios de `claude-haiku-5-5`: USD 0,10 por millón de tokens de entrada y USD 0,50 de salida. Los topes
están en `data/config/encaje.json` (`llm.maxShareOfNew`, `llm.maxInputChars`, `llm.maxOutputTokens`,
`llm.maxPerRun`). Las cifras son estimaciones: el costo medido de cada corrida queda en
`lastRun.llmUsdPer1000New` de `data/generated/encaje-features.json` y en el log de la ingesta.

## 9. Migración (`20261208000100_v7_encaje.sql`)

- `create extension vector` (esquema `extensions`).
- `miapoyo_job_features`: campos por oferta, `embedding vector(512)`, índice HNSW (m = 16,
  ef_construction = 64). Se borran filas sin ver hace 30 días.
- `miapoyo_fit_profiles`: perfil de encaje y su embedding por persona (`u:<uuid>` o `g:<uuid>`).
- `miapoyo_fit_cache`: puntajes por persona.
- `miapoyo_fit_feedback`: señales (única por persona, oferta y señal).
- `miapoyo_match_jobs(vector, int)`: RPC de recuperación (solo `service_role`).
- `prune_miapoyo_fit_feedback()`: borra perfiles y señales de invitados con más de 180 días
  (pg_cron diario, 04:37).
- Todas las tablas con RLS y sin políticas públicas: solo el servidor lee y escribe.

Aplicar: `supabase db push`, o pegar el archivo en el editor SQL de Supabase. Después correr
`npm run encaje:backfill` con `SUPABASE_SERVICE_ROLE_KEY` (y las claves de LLM y embeddings, si se
usan) para completar las ofertas existentes.

## Variables de entorno

| Variable | Para qué |
| --- | --- |
| `ANTHROPIC_API_KEY` | LLM de ofertas ambiguas (opcional) |
| `ENCAJE_LLM=off` | Apaga el LLM aunque haya clave |
| `EMBEDDINGS_PROVIDER`, `EMBEDDINGS_API_KEY` | Recuperación semántica (opcional) |
| `EMBEDDINGS_MODEL`, `EMBEDDINGS_BASE_URL` | Otro modelo o proveedor compatible |
| `SUPABASE_SERVICE_ROLE_KEY` | Caché, perfiles, señales y pgvector |
