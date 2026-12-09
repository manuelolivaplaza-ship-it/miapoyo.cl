// Ajustes solo para celular (< 768 px) del editor de Reactive Resume, que vive en vendor/ y no se
// toca: se corrigen desde fuera con variantes `max-md:` sobre el contenedor que lo monta.
// En ≥ 768 px ninguna de estas reglas aplica, así que escritorio y tablet quedan igual.

/** Reserva la barra inferior de vistas (3.5rem + zona segura) y ajusta paneles, encabezado y controles. */
export const mobileEditorFrame = [
  // Espacio para la barra inferior y alto de paneles medido sobre el espacio que queda.
  "max-md:pb-[calc(3.5rem+env(safe-area-inset-bottom))]",
  "max-md:[&_[data-app-workspace]]:!h-full",
  "max-md:[&_[data-app-workspace]_[id=artboard]]:!h-[calc(100%-3.5rem)]",
  "max-md:[&_[data-app-workspace]_[id=left]]:!h-[calc(100%-3.5rem)]",
  "max-md:[&_[data-app-workspace]_[id=right]]:!h-[calc(100%-3.5rem)]",
  // Cada panel lateral ocupa todo su espacio y hace scroll por separado (sin 100svh fijo).
  "max-md:[&_[data-app-workspace]_:is([id=left],[id=right])>div]:!h-full",
  "max-md:[&_[data-app-workspace]_:is([id=left],[id=right])>div>*]:!h-full",
  // Sin manijas para arrastrar paneles: en celular se cambia de vista con la barra inferior.
  "max-md:[&_[data-app-workspace]_[data-slot=resizable-handle]]:hidden",
  // Encabezado: sin el botón de la barra izquierda ni el de la derecha, con objetivos de 44 px.
  "max-md:[&_[data-app-workspace]>div:first-child]:!px-3",
  "max-md:[&_[data-app-workspace]>div:first-child>div:nth-child(1)]:hidden",
  "max-md:[&_[data-app-workspace]>div:first-child>div:nth-child(3)>button:last-child]:hidden",
  "max-md:[&_[data-app-workspace]>div:first-child>div]:!gap-x-2",
  "max-md:[&_[data-app-workspace]>div:first-child_button]:min-h-11",
  "max-md:[&_[data-app-workspace]>div:first-child_button]:min-w-11",
  // La botonera flotante de zoom y exportar no cabe: sus acciones pasan al menú «Más».
  "max-md:[&_[data-app-workspace]_[id=artboard]_.absolute.inset-x-0.bottom-4]:hidden",
  // Campos de 16 px (evita el zoom de iOS) y al menos 44 px de alto; botones de 44 px.
  "max-md:[&_[data-app-workspace]_:is(input,textarea,select):not([type=checkbox],[type=radio],[type=range],[type=color],[type=file],[type=hidden])]:text-base",
  "max-md:[&_[data-app-workspace]_:is(input,select):not([type=checkbox],[type=radio],[type=range],[type=color],[type=file],[type=hidden])]:min-h-11",
  "max-md:[&_[data-app-workspace]_button:not([role=checkbox],[role=switch],[role=radio],[role=slider])]:min-h-11",
  "max-md:[&_[data-app-workspace]_button:not([role=checkbox],[role=switch],[role=radio],[role=slider])]:min-w-11",
].join(" ")

/** Solo dentro de la plataforma: la barra «Mi currículum» ya trae el botón para volver. */
export const mobilePlatformFrame =
  "max-md:[&_[data-app-workspace]>div:first-child>div:nth-child(2)>:nth-child(-n+2)]:hidden"
