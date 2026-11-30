// Vistas previas de las herramientas. Muestran cómo funcionan, sin cifras ni ofertas inventadas:
// la home es indexable y no puede llevar datos de ejemplo (checklist de lanzamiento, P7).
// No traen caja propia: quien las usa las enmarca (en la portada, un panel de vidrio sobre la foto).

const cvChecks = [
  { label: "Secciones con título claro", detail: "Experiencia, educación, herramientas" },
  { label: "Fechas en un solo formato", detail: "Por ejemplo, «mar. 2024 a dic. 2025»" },
  { label: "El cargo aparece escrito", detail: "Nombre del cargo y sus sinónimos" },
  { label: "Logros con resultado", detail: "Qué hiciste y qué cambió" },
]

export function CvPreview() {
  return (
    <div className="text-sm">
      <p className="text-muted-foreground">Qué revisa en tu CV</p>
      <ul className="mt-3 space-y-2.5">
        {cvChecks.map((c) => (
          <li key={c.label} className="flex items-start gap-2.5">
            <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-foreground" aria-hidden="true" />
            <span>
              <span className="font-medium">{c.label}</span>
              <span className="block text-muted-foreground">{c.detail}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function AlertsPreview() {
  return (
    <div className="text-sm">
      <p className="text-muted-foreground">Una alerta se arma con</p>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
        <dt className="text-muted-foreground">Cargo</dt>
        <dd className="font-medium">El que buscas, con sus sinónimos</dd>
        <dt className="text-muted-foreground">Región</dt>
        <dd className="font-medium">Una o varias de las 16</dd>
        <dt className="text-muted-foreground">Modalidad</dt>
        <dd className="font-medium">Presencial, híbrida o remota</dd>
        <dt className="text-muted-foreground">Aviso</dt>
        <dd className="font-medium">En la app; correo y push, próximamente</dd>
      </dl>
    </div>
  )
}

export function ChatPreview() {
  return (
    <div className="space-y-3 text-sm">
      <p className="ml-auto w-fit max-w-[85%] rounded-lg rounded-br-sm bg-foreground px-3.5 py-2.5 text-background">
        Tengo una entrevista para analista de datos el jueves. ¿Qué preparo?
      </p>
      <div className="max-w-[92%] rounded-lg rounded-bl-sm border bg-background/80 px-3.5 py-2.5">
        <p>Prepara tres cosas:</p>
        <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-muted-foreground">
          <li>Un caso tuyo: problema, datos, qué hiciste, qué cambió.</li>
          <li>Una consulta SQL que sepas explicar en voz alta.</li>
          <li>Una pregunta sobre cómo usan los reportes.</li>
        </ol>
      </div>
    </div>
  )
}
