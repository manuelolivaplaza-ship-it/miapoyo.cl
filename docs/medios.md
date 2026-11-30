# Imágenes y videos del sitio

La portada tiene 8 espacios para imágenes y videos. Mientras un espacio no tenga archivo, el sitio muestra un marcador rayado con su nombre y lo que debería ir ahí. No se descargó ningún archivo: los elige Manu.

## Cómo llenar un espacio

1. Deja el archivo en `public/media/`. Por ejemplo `public/media/hero.mp4`.
2. Abre `content/media.ts` y busca el espacio por su nombre (por ejemplo `heroVideo`).
3. Escribe la ruta en `src`, sin `public`: `src: "/media/hero.mp4"`.
4. Si es video de fondo, agrega también `poster` (una imagen fija del primer cuadro). Se ve mientras carga el video y cuando la persona pidió menos movimiento.
5. Escribe un `alt` que describa la imagen si aporta información. Si es solo ambiente, déjalo vacío (`""`).
6. Si el archivo tiene otras medidas, corrige `width` y `height`.

No hay que tocar ningún componente. El marcador desaparece solo.

## Los 8 espacios

| Espacio | Dónde aparece | Tipo | Formato y medidas | Peso máximo | Idea |
|---|---|---|---|---|---|
| `heroVideo` | Fondo del primer pantallazo, detrás del titular | Video de fondo | Horizontal 1920×1080, 10 a 15 s en loop, sin audio, MP4 H.264 (WebM opcional) + póster JPG o WebP | 4 MB (póster 250 KB) | Santiago con la cordillera o personas trabajando, tono sobrio |
| `chileArch` | Sección «Donde vives también cambia el sueldo», recortada en arco | Imagen | Vertical 4:5, 1600×2000. El arco recorta la parte de arriba en semicírculo | 450 KB | Paisaje chileno reconocible: cordillera, costa o ciudad |
| `toolCv` | Tarjeta del analizador de CV | Imagen | Vertical 4:5, 1200×1500 | 300 KB | Alguien revisando un currículum o preparando una postulación |
| `toolAsistente` | Tarjeta del asistente | Imagen | Vertical 4:5, 1200×1500 | 300 KB | Persona consultando su teléfono o computador |
| `toolAlertas` | Tarjeta de alertas | Imagen | Vertical 4:5, 1200×1500 | 300 KB | Persona en su trabajo: salud, bodega, comercio u oficina |
| `demoVideo` | Sección «Míralo funcionar» | Video con controles | 16:9, 1920×1080, 30 a 60 s, MP4 H.264 + póster | 8 MB | Grabación de pantalla: buscar un cargo, abrir la ficha de sueldo y usar el analizador de CV |
| `statsImage` | Bloque negro de cifras, a la derecha | Imagen | Cuadrada 1400×1400, PNG con fondo transparente o JPG | 400 KB | Un objeto del mundo del trabajo fotografiado sobre fondo neutro |
| `closingImage` | Fondo del cierre «Empieza por tu cargo y tu región» | Imagen | Horizontal 2400×1200, con zona tranquila abajo a la izquierda para el texto | 500 KB | Ciudad o paisaje chileno al atardecer |

## Qué cuidar al elegir

- **Contraste.** El hero, el bloque de cifras y el cierre llevan texto blanco encima con un velo oscuro. Funcionan mejor imágenes sin zonas muy claras donde va el texto (abajo a la izquierda).
- **Personas reales.** Usa fotos de banco con licencia o propias. No uses fotos de personas presentadas como usuarios o testimonios: la portada no muestra testimonios porque no los hay.
- **Licencia.** Guarda la fuente y la licencia de cada archivo. Si la licencia pide crédito, avísame y lo agrego en el pie.
- **Peso.** Comprime antes de subir. Para video: HandBrake o `ffmpeg -i entrada.mov -vcodec libx264 -crf 28 -an -movflags +faststart salida.mp4` (`-an` quita el audio). Para imágenes: Squoosh con WebP calidad 75 a 80.
- **Video de fondo.** Movimiento lento, sin cortes bruscos ni destellos. El sitio ya pone el botón de pausa, lo silencia y no lo reproduce si la persona pidió menos movimiento.

## Foto de Carreras

`public/media/carreras-hero.webp` es una ilustración fotográfica generada con la herramienta integrada imagegen para el hero de `/carreras`. Se exportó a WebP de 1536 × 1024 px. La imagen cumple una función decorativa.

Prompt de generación

> Use case: photorealistic-natural. Asset type: horizontal editorial hero photograph for MiApoyo’s career guide in Chile. Two early-career Chilean professionals reviewing drawings together at a university workshop table in Santiago. A woman in a charcoal knit sweater is in three-quarter profile, engaged in discussion, and her colleague in a light work shirt looks down at the drawings. Modern workshop with large industrial windows and subtle distant city shapes. Photorealistic candid documentary photography, strictly black and white, daylight, strong darks and soft highlights, fine film grain, realistic skin and fabric. Horizontal 3:2 landscape with both people balanced across the middle and framed waist-up, suitable for cropping on mobile. No text, logos or watermark.

## Efectos ya incluidos

No necesitan archivos:

- **Vidrio líquido** en el logo, el menú y los botones de arriba (cada uno en su píldora, sin banda de fondo), el buscador del hero, los chips, los paneles sobre las fotos y la barra de búsqueda inferior.
- **Navegación que se esconde** al bajar y vuelve al subir. Sobre secciones oscuras cambia a tonos claros.
- **Acercamiento lento** del video del hero al hacer scroll.
- **Revelado al hacer scroll** de títulos y tarjetas.
- **Tarjetas inclinadas** tipo collage que se enderezan al pasar el cursor.
- **Barra de búsqueda fija abajo** en todo el sitio (salvo asistente, CV, ingreso y registro). En el inicio aparece al dejar atrás el buscador del hero. Si alguien sin cuenta escribe, se le pide una cuenta simple.

Todos respetan la opción del sistema «reducir movimiento».
