import { HeaderAccount } from "./header-account"
import { HeaderShell } from "./header-shell"
import { Logo } from "./logo"
import { MobileNav } from "./mobile-nav"
import { NavLinks } from "./nav-links"
import { ThemeToggle } from "./theme-toggle"

export function SiteHeader() {
  return (
    <HeaderShell>
      <a
        href="#contenido"
        className="pointer-events-auto sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:text-sm"
      >
        Saltar al contenido
      </a>
      <div className="container-page flex h-[4.5rem] items-center gap-3">
        <Logo className="glass pointer-events-auto rounded-full px-4" />
        <nav aria-label="Principal" className="glass pointer-events-auto mx-auto hidden rounded-full p-1 lg:block">
          <NavLinks />
        </nav>
        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <ThemeToggle />
          <HeaderAccount />
          <MobileNav />
        </div>
      </div>
    </HeaderShell>
  )
}
