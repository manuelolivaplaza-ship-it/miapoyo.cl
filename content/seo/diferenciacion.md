# Mapa de diferenciación con programbi.com

MiApoyo puede competir con programbi.com por las mismas búsquedas, pero con páginas claramente distintas. Dentro de MiApoyo hay una sola URL por intención (ver `keyword-map.md`).

## Regla

- Ángulo de MiApoyo: sueldo por cargo × región, habilidades que piden los avisos, ruta de carrera y consejos de postulación. ProgramBI: sueldo por carrera, empleabilidad, arancel y cursos.
- Texto original (ni copiado ni parafraseado), title, H1 y meta distintos, otra estructura y otros visuales. Mismas fuentes oficiales, otros cortes y análisis propio.
- Enlaces a ProgramBI solo contextuales y donde aportan: sin bloques sitewide, sin redirecciones entre dominios, sin anclas exactas repetidas.
- «Una iniciativa de ProgramBI» en el footer y en «Quiénes somos»; sin canonical cruzado.
- Solapamiento de texto menor a ~20 % con la página equivalente de programbi.com cuando exista.

## Mapa por tema

| Tema | MiApoyo (ángulo) | ProgramBI (ángulo) |
|---|---|---|
| Carreras | `/carreras`, `/carreras/[slug]`: cargos donde se trabaja, sueldo de esos cargos por región, habilidades de los avisos y ruta de carrera | `/datos/carreras`: sueldo por carrera, empleabilidad, arancel, comparador y test vocacional |
| Desempleo | `/datos/desempleo`: región × ocupación, dónde hay más trabajo y qué piden | `/datos/desempleo`: tasa nacional, serie histórica, sexo, edad, rama y observatorio completo |
| Sueldo de analista de datos, médico/a, enfermero/a, psicólogo/a y abogado/a | `/sueldos/[cargo]`: sueldo por cargo × región, habilidades y consejos de postulación | Sueldo por carrera («cuánto gana un…») y `/sueldos-analista-datos-chile` |
| IPC y capacitación por región | Solo enlace contextual o gráfico insertado con crédito | `/datos/inflacion`, `/datos/capacitacion` |
| Guías «en Excel» (liquidación, finiquito, aguinaldo, flujo de caja) | Explica el concepto y enlaza a «hazlo en Excel» | Guías en Excel |
| CV, carta, entrevista, práctica, primer empleo, remoto, finiquito informativo, cursos gratis | MiApoyo | No crea guías equivalentes |

## Estado actual (2026-11-29)

| Página de MiApoyo | Existe | Indexación | Equivalente en programbi.com |
|---|---|---|---|
| `/guias` y 15 guías (`/guias/[slug]`) | Sí, 15 escritas | Guías en «revisión»: noindex hasta tener autor real y estado «publicada»; el hub `/guias` es indexable | Ninguna (ProgramBI no crea guías equivalentes) |
| `/politica-editorial` | Sí | Indexable | Ninguna |
| `/autores` | Sí (lista vacía) | noindex | Ninguna |
| `/sueldos/[cargo]` (35 fichas) | Sí | noindex mientras compartan dato de gran grupo (excepción en `data/config/indexacion.json`) | Sueldo por carrera; `/sueldos-analista-datos-chile` |
| `/sueldos/region/[region]` | Sí | Indexable si tiene 10 o más cargos publicables | Sin equivalente |
| `/carreras`, `/carreras/[slug]` | Sí | Según P3 | `/datos/carreras` |
| `/datos/desempleo` | Sí | Indexable | `/datos/desempleo` |
| `/habilidades/[cargo]` | No (sin datos SABE) | n/a | Sin equivalente |

Enlaces a ProgramBI desde las guías: solo el bloque «Qué aprender» (cursos con relación real, con UTM `utm_campaign=guias&utm_content={slug}`) y la mención contextual en `/politica-editorial`. Cada curso se nombra por su habilidad, no con la misma ancla repetida.

## Comprobar el solapamiento

El comando compara el texto visible de cada par de páginas con secuencias de 5 palabras y exige menos de 20 % de solapamiento, con title y H1 distintos. Requiere el sitio corriendo (`next start`) y acceso a internet.

```
npm run seo:overlap
npx tsx scripts/seo/overlap.ts http://localhost:3000
```

El script (`scripts/seo/overlap.ts`) lista los pares en el arreglo `pairs`. Las guías no tienen par porque ProgramBI no publica guías equivalentes; si eso cambia, agrega el par ahí y corrige el texto hasta cumplir el criterio.

## Cuando agregues contenido

1. ¿Existe equivalente en programbi.com? Si sí: ángulo distinto, title, H1 y meta distintos, y pasa `npm run seo:overlap`.
2. ¿La intención ya tiene URL en MiApoyo? Si sí: amplía esa página, no crees otra.
3. ¿El enlace a ProgramBI aporta en ese punto del texto? Si no, no va.
