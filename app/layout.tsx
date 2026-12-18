import type { Metadata, Viewport } from "next"
import { Geist, Instrument_Serif } from "next/font/google"
import { Suspense } from "react"
import { Analytics as VercelAnalytics } from "@vercel/analytics/next"
import { SpeedInsights } from "@vercel/speed-insights/next"
import { Analytics } from "@/components/site/analytics"
import { DeferredGlobalWidgets, DeferredSearchDock } from "@/components/site/deferred-chrome"
import { SiteFooter } from "@/components/site/footer"
import { SiteHeader } from "@/components/site/header"
import { SearchIndexProvider } from "@/components/site/search-index-context"
import { JsonLd } from "@/components/site/json-ld"
import { MobileTabBar } from "@/components/site/mobile-tab-bar"
import { SiteChrome } from "@/components/site/site-chrome"
import { organizationSchema, websiteSchema } from "@/lib/schema"
import { searchRegions } from "@/lib/search-cargos"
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
  themeColor: "#ffffff",
  colorScheme: "light",
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-CL" className={`${geist.variable} ${serif.variable} h-full antialiased`}>
      <head>
        <JsonLd data={[organizationSchema(), websiteSchema()]} />
      </head>
      <body className="flex min-h-full flex-col">
        <Suspense>
          <SiteChrome>
            <SiteHeader />
          </SiteChrome>
        </Suspense>
        <SearchIndexProvider regions={searchRegions()}>
          <main id="contenido" className="flex flex-1 flex-col pt-14 md:pt-[4.5rem]">
            {children}
          </main>
          <Suspense>
            <SiteChrome>
              <SiteFooter />
              <DeferredSearchDock />
              <MobileTabBar />
            </SiteChrome>
          </Suspense>
        </SearchIndexProvider>
        <Analytics />
        <VercelAnalytics />
        <SpeedInsights />
        <DeferredGlobalWidgets />
      </body>
    </html>
  )
}
