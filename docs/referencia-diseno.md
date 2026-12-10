# Referencia de diseño: grok.com/product/bot

Análisis hecho el 2026-12-09 sobre https://grok.com/product/bot (escritorio 1024–1440 px y móvil 375 px).
Medidas tomadas con `getComputedStyle`, no a ojo. Sirve como guía para rediseñar miapoyo.cl: se copian
principios y proporciones, no la marca, los textos ni los personajes de Grok.

## 1. La idea central

La página no explica el producto: lo muestra. Cada bloque tiene una interfaz real en miniatura (un chat,
un formulario, un gráfico, una videollamada) en lugar de íconos o ilustraciones. Lo demás (marco, nav,
tipografía) es casi monocromo y callado para que esa interfaz sea lo que se ve.

Tres reglas que explican casi todo:

1. **El color vive en el contenido, no en la interfaz.** Botones, fondos y bordes son neutros. El color
   aparece solo en los avatares de los bots, una mención azul o un check verde.
2. **Jerarquía por tamaño y opacidad, no por color ni peso.** Títulos grandes con peso medio (525) y
   texto secundario en blanco al 75 % o gris.
3. **Sin bordes ni sombras visibles.** Las tarjetas se separan del fondo por un escalón de luminosidad
   y radios grandes.

## 2. Color (tema oscuro cálido)

Los grises tienen un leve tono cálido (R > G > B), no son grises puros. Eso le quita frialdad.

| Rol | Valor | Uso |
|---|---|---|
| Fondo página | `#131211` | body |
| Superficie 1 | `#181716` | tarjetas grandes (bento) |
| Superficie 2 | `#201F1D` | paneles dentro de tarjetas, botón primario oscuro |
| Superficie 3 | `#2B2927` | bordes finos, separadores, hover |
| Texto principal | `#FCFCFC` / `#FFFFFF` | títulos, primera frase de párrafos |
| Texto secundario | blanco 75 % | cuerpo de tarjetas |
| Texto apagado | `#9E9E9E` | eyebrows, intros, footer |
| Velo de vidrio | blanco 6–10 % | chips, botones sobre mockups |
| Header | `rgb(19 18 17 / .92)` + `blur(12px)` | barra fija |

Los acentos de producto (teal, violeta, rosado, azul, naranjo) son saturados y solo aparecen en
personajes, avatares y estados.

## 3. Tipografía

Una sola familia sans variable (pesos 200–800) más una mono para datos. Usa pesos intermedios: 525 en
títulos y 550 en botones.

| Nivel | Escritorio | Móvil | Peso | Interlínea | Tracking |
|---|---|---|---|---|---|
| H1 hero | 68 px | 44 px | 525 | 1.02 | -0.01em |
| H2 capítulo | 52 px | 36 px | 525 | 1.05 | -0.01em |
| H2 sección | 34 px | ~28 px | 525 | 1.15 | -0.01em |
| H3 tarjeta | 24 px | 22 px | 500 | 1.15 | -0.005em |
| Lead | 18 px | 17 px | 400 | 30 px | normal |
| Cuerpo tarjeta | 14,5 px | 14,5 px | 400 | 1.5 | normal |
| Intro de sección | 15 px | 15 px | 400 | 28 px (aire) | normal, máx. ~555 px |
| Eyebrow / meta | 13–13,5 px | igual | 400–500 | 20 px | sin mayúsculas forzadas |
| Texto de UI simulada | 13 px | 13 px | 400 | 18 px | normal |

Recursos que se repiten:

- **Párrafo en dos tonos:** la primera frase va en blanco y el resto en gris dentro del mismo párrafo
  ("Bots work right in Slack and Teams, like any teammate." blanco, lo que sigue gris).
- **Eyebrow con separador:** `NOMBRE | frase corta`, con una línea vertical de 1 px entre ambos.
- **Títulos con punto final** y quiebre manual de línea (`<br>`) para controlar la forma del bloque.

## 4. Layout y ritmo

- Contenedor máximo 1200 px, padding lateral 32 px (16–20 px en móvil).
- **Hero partido:** título enorme a la izquierda (~60 %), párrafo corto alineado arriba a la derecha.
  Debajo, botones, y luego un mockup grande de la app a ancho completo (ventana con los tres puntos de
  macOS, sidebar y conversación animada).
- **Capítulos:** H2 de 52 px + texto a la derecha, separados ~1200 px entre sí. Dentro de cada capítulo,
  H2 de 34 px + intro gris + grilla.
- **Bento 2 columnas**, gap 12 px. Tarjeta: fondo superficie 1, radio 28 px, padding 28 px, sin borde ni
  sombra. Arriba texto (H3 + párrafo al 75 %), abajo la mini interfaz recortada por el borde de la tarjeta.
- **Fila de caso de uso:** tarjeta ancha, texto a la izquierda (chip con ícono y categoría, H3, párrafo y
  un par **Antes / Después** con la cifra grande en blanco), mockup a la derecha con una burbuja de
  notificación superpuesta que sobresale.
- **Galería con mockup fijo:** grilla de plantillas a la izquierda y un teléfono *sticky* a la derecha
  que cambia según la tarjeta.
- **Seguridad:** 3 columnas con el mismo patrón texto + mini UI.
- **CTA final:** H2 de 52 px a la izquierda, dos botones a la derecha. Footer de 5 columnas con enlaces
  de 13,5 px en gris.
- Móvil: todo a una columna, mockups recortados con el mismo radio, nav en hamburguesa y el CTA
  principal sigue visible en la barra.

## 5. Componentes

**Botones** (todos en píldora, radio completo):

| Tipo | Fondo | Texto | Alto | Padding | Fuente |
|---|---|---|---|---|---|
| Primario | blanco | `#201F1D` | 36 px (40 en nav) | 0 16 px | 14 px / 550 |
| Secundario | transparente + anillo interior blanco 12–16 % | blanco | 36 px | 0 16 px | 14 px / 550 |
| Terciario (nav) | transparente | blanco 60 % | 32 px | 0 14 px | 14 px / 550 |

**Radios:** 28 px tarjetas grandes · 16 px paneles internos · 12 px inputs y mini tarjetas · 6–8 px
chips · 9999 px botones y avatares.

**Sombras:** casi nunca. Cuando hay: `0 1px 2px rgb(0 0 0/.03), 0 12px 32px -12px rgb(0 0 0/.12)`, y
anillos interiores (`inset 0 0 0 1px rgb(255 255 255/.12)`) en lugar de bordes.

**Mini UI dentro de tarjetas:** filas de lista de 13 px con separadores de 1 px, estados a la derecha en
gris ("Matched", "Answer taught"), chips de estado pequeños, botones de acción reales ("Send it",
"Review first", "Approve") y burbujas de chat con hora.

**Nav:** fija, 57 px, enlaces centrados en 14 px, a la derecha un enlace de texto y un botón píldora con
contorno. Marca solo con ícono.

## 6. Movimiento

- Entrada al hacer scroll: opacity 0→1 y translateY de pocos px, sin rebotes.
- Conversaciones que se escriben solas: mensajes que aparecen con *pop-in*, puntos de "Thinking",
  números que suben dígito a dígito (`feature-digit-in`) y checks que se marcan en secuencia.
- Transiciones de color 150–300 ms con `cubic-bezier(.4, 0, .2, 1)`. Nada dura más de ~600 ms.
- El movimiento cuenta lo que hace el producto, no decora.

## 7. Qué significa para miapoyo.cl

Estado actual (revisado el mismo día): tema claro blanco/tinta, Geist + Instrument Serif en el titular,
nav en píldora de vidrio, hero con ilustración de papeles y buscador, y una tarjeta oscura del Radar con
UI real (la sección más cercana a la referencia). Tokens en `app/tailwind-core.css` (`:root` y `.dark`).

Traducción de principios, de mayor a menor impacto:

1. **Mostrar el producto en cada sección.** Reemplazar ilustraciones y listas de beneficios por mini
   interfaces reales: Radar con avisos y puntaje de encaje, ficha de sueldo con rango P25–P75, CV con
   cambios marcados, chat del asistente respondiendo.
2. **Bento con tarjetas de radio 28 px sin bordes**, separadas por luminosidad en vez de por líneas.
3. **Escala tipográfica más grande y con peso medio**, párrafos en dos tonos y eyebrows con separador.
4. **Color solo en el contenido:** la interfaz en neutros y el color reservado a estados (verde
   "compatible", ámbar "por vencer") y a datos.
5. **Casos con cifra Antes / Después** (por ejemplo "3 horas buscando" → "5 minutos con el Radar"),
   solo con datos reales o claramente ilustrativos.
6. **Neutros cálidos** en vez de grises puros, sea cual sea el tema.
7. **Movimiento narrativo:** avisos que llegan, puntaje que sube, CV que se corrige.

Decisión abierta: la referencia es oscura y miapoyo es clara. Se puede (a) pasar las landings a tema
oscuro cálido, (b) mantener el claro y aplicar solo los principios, o (c) alternar capítulos claros con
tarjetas oscuras de producto, que es lo que ya hace la sección del Radar.
