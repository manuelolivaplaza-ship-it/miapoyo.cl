import { HeaderAccount } from "./header-account"
import { HeaderShell } from "./header-shell"
import { Logo } from "./logo"
import { MobileNav } from "./mobile-nav"
import { MobileSearchButton } from "./mobile-tab-bar"
import { NavLinks } from "./nav-links"

export function SiteHeader() {
  return (
    <HeaderShell>
      <a
        href="#contenido"
        className="pointer-events-auto sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:text-sm"
      >
        Saltar al contenido
      </a>
      <div className="container-page flex h-14 items-center gap-3 md:h-[4.5rem]">
        <Logo className="glass pointer-events-auto rounded-full px-4 max-md:px-0 max-md:[--glass-bg:transparent] max-md:[--glass-border:transparent] max-md:[--glass-highlight:transparent] max-md:[--glass-shadow:0_0_#0000] max-md:before:hidden" />
        <nav aria-label="Principal" className="glass pointer-events-auto mx-auto hidden rounded-full p-1 lg:block">
          <NavLinks />
        </nav>
        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <HeaderAccount />
          <MobileSearchButton />
          <MobileNav />
        </div>
      </div>
    </HeaderShell>
  )
}
