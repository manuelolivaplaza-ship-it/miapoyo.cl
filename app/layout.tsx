import type { Metadata, Viewport } from "next"
import { Geist, Instrument_Serif } from "next/font/google"
import { Suspense } from "react"
import { Analytics } from "@/components/site/analytics"
import { ConsentBanner } from "@/components/site/consent"
import { CvRetention } from "@/components/site/cv-retention"
import { SiteFooter } from "@/components/site/footer"
import { SiteHeader } from "@/components/site/header"
import { SearchDock } from "@/components/site/search-dock"
import { SearchIndexProvider } from "@/components/site/search-index-context"
import { JsonLd } from "@/components/site/json-ld"
import { SiteChrome } from "@/components/site/site-chrome"
import { organizationSchema, websiteSchema } from "@/lib/schema"
import { searchCareers, searchCargos, searchRegions } from "@/lib/search-cargos"
import { ogImageUrl } from "@/lib/seo"
import { siteConfig } from "@/lib/site"
import "./globals.css"

// Geist: lo pide el brief. Sus números tabulares y su ancho compacto sirven para
// tablas de sueldos y cifras, que son el contenido central del sitio.
const geist = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
})

// Instrument Serif: titulares editoriales grandes con cursiva de acento (dirección visual de Manu).
const serif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  display: "swap",
})

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: "MiApoyo · Empleo, sueldos y orientación laboral en Chile",
    template: "%s · MiApoyo",
  },
  description: siteConfig.description,
  applicationName: siteConfig.name,
  openGraph: {
    type: "website",
    locale: siteConfig.locale,
    siteName: siteConfig.name,
    images: [{ url: ogImageUrl("Empleo, sueldos y orientación laboral en Chile"), width: 1200, height: 630 }],
  },
  twitter: { card: "summary_large_image" },
  formatDetection: { telephone: false },
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
  colorScheme: "light dark",
}

const themeScript = `(function(){try{var t=localStorage.getItem("miapoyo:theme");var d=t==="dark"||(t!=="light"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d);}catch(e){}})();`

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-CL" suppressHydrationWarning className={`${geist.variable} ${serif.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-full flex-col">
        <Suspense>
          <SiteChrome>
            <SiteHeader />
          </SiteChrome>
        </Suspense>
        <SearchIndexProvider cargos={searchCargos()} careers={searchCareers()} regions={searchRegions()}>
          <main id="contenido" className="flex flex-1 flex-col pt-[4.5rem] has-[[data-assistant-workspace]]:pt-0 has-[[data-auth-page]]:pt-0 has-[[data-app-workspace]]:pt-0 has-[[data-fullbleed-hero]]:pt-0">
            {children}
          </main>
          <Suspense>
            <SiteChrome>
              <SiteFooter />
              <SearchDock />
            </SiteChrome>
          </Suspense>
        </SearchIndexProvider>
        <JsonLd data={[organizationSchema(), websiteSchema()]} />
        <Analytics />
        <ConsentBanner />
        <CvRetention />
      </body>
    </html>
  )
}
