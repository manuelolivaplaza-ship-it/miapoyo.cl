import { ArrowUpRightIcon, BadgeCheckIcon, SparklesIcon, WalletIcon } from "lucide-react"
import Link from "next/link"
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/*
  Marco de las pantallas de acceso de empresas (ingresar y registrarse): pantalla completa,
  formulario a la izquierda y, en escritorio, una vitrina oscura a la derecha.
*/
export function EmployerAuthLayout({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div data-app-workspace className="grid min-h-dvh bg-white lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="flex min-h-dvh flex-col px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-8 sm:px-10">
        <header className="flex items-center justify-between gap-3">
          <Link href="/empresas" className="inline-flex min-h-10 items-center gap-2.5 rounded-md" aria-label="MiApoyo para empresas, ir al inicio de empresas">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/marca/logo-miapoyo.png" alt="" width={640} height={152} className="h-5 w-auto select-none" />
            <span className="rounded-full bg-[#eef0f3] px-2.5 py-1 text-xs font-medium text-foreground">Empresas</span>
          </Link>
          <Link href="/" className="inline-flex min-h-10 items-center gap-1 rounded-full px-3 text-[13px] text-muted-foreground hover:text-foreground">
            ¿Buscas trabajo?
            <ArrowUpRightIcon className="size-3.5" aria-hidden="true" />
          </Link>
        </header>
        <div className="flex flex-1 flex-col justify-center py-10">{children}</div>
        <footer className="text-xs text-muted-foreground">
          Al continuar aceptas los{" "}
          <Link href="/terminos#empleadores" className="underline underline-offset-2 hover:text-foreground">
            términos para empleadores
          </Link>{" "}
          y la{" "}
          <Link href="/privacidad" className="underline underline-offset-2 hover:text-foreground">
            política de privacidad
          </Link>
          .
        </footer>
      </div>
      <aside aria-hidden="true" className="hidden p-3 lg:block">
        <div className="relative h-full overflow-hidden rounded-[2rem] bg-[#0e1d1b] text-white">{aside ?? <EmployerShowcase />}</div>
      </aside>
    </div>
  )
}

const COLUMNS = [
  { label: "Nuevas", color: "#1e9bf0", people: ["CR", "MG", "AF"] },
  { label: "En revisión", color: "#f7931e", people: ["VS", "JP"] },
  { label: "Entrevista", color: "#8a2be2", people: ["DM"] },
  { label: "Contratadas", color: "#12b886", people: ["BT"] },
]

/** Vitrina decorativa: un tablero de postulantes en miniatura y lo que ofrece MiApoyo a las empresas. */
export function EmployerShowcase() {
  return (
    <div className="flex h-full flex-col justify-between p-10 xl:p-14">
      <span
        className="pointer-events-none absolute -top-40 -right-40 size-[32rem] rounded-full bg-[radial-gradient(circle,rgb(18_184_134/0.28),transparent_65%)]"
      />
      <span
        className="pointer-events-none absolute -bottom-48 -left-32 size-[30rem] rounded-full bg-[radial-gradient(circle,rgb(30_155_240/0.22),transparent_65%)]"
      />
      <div className="relative">
        <p className="text-[13px] text-white/55">MiApoyo para empresas</p>
        <p className="display mt-3 max-w-md text-[2.6rem] leading-[1.02] tracking-[-0.02em] xl:text-[3rem]">
          Publica gratis.
          <br />
          <span className="text-white/55">Contrata con datos.</span>
        </p>
      </div>

      <div className="relative my-10 rounded-[1.5rem] bg-white/[0.06] p-4 ring-1 ring-white/10 ring-inset backdrop-blur-sm">
        <div className="flex items-center justify-between px-1 pb-3">
          <span className="text-[13px] font-medium">Analista de logística</span>
          <span className="rounded-full bg-[#12b886]/20 px-2 py-0.5 text-[11px] font-medium text-[#5eead4]">Publicado</span>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {COLUMNS.map((col, i) => (
            <div key={col.label} className="rounded-2xl bg-black/20 p-2">
              <p className="flex items-center gap-1.5 px-1 pb-2 text-[11px] text-white/70">
                <span className="size-1.5 rounded-full" style={{ backgroundColor: col.color }} />
                {col.label}
              </p>
              <div className="space-y-1.5">
                {col.people.map((p, j) => (
                  <div
                    key={p}
                    className="showcase-card flex items-center gap-2 rounded-xl bg-white/[0.08] p-2"
                    style={{ ["--d" as string]: `${(i * 3 + j) * 90}ms` }}
                  >
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-white/15 text-[10px] font-semibold">{p}</span>
                    <span className="h-1.5 flex-1 rounded-full bg-white/15" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <ul className="relative grid gap-3 text-sm xl:grid-cols-3">
        {[
          { icon: WalletIcon, title: "Gratis de verdad", body: "Sin costo por aviso ni por ver postulantes." },
          { icon: SparklesIcon, title: "Postulación en 1 clic", body: "Llegan con su CV listo para revisar." },
          { icon: BadgeCheckIcon, title: "Empresas verificadas", body: "Revisamos RUT y dominio de cada empresa." },
        ].map((item) => (
          <li key={item.title} className={cn("rounded-2xl bg-white/[0.05] p-4 ring-1 ring-white/10 ring-inset")}>
            <item.icon className="size-4 text-white/70" aria-hidden="true" />
            <p className="mt-3 font-medium">{item.title}</p>
            <p className="mt-0.5 text-[13px] leading-relaxed text-white/55">{item.body}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}
