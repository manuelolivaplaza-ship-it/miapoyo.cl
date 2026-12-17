import type { NextConfig } from "next"

const isDev = process.env.NODE_ENV === "development"
const isProd = process.env.NODE_ENV === "production"
const indexingOn = process.env.MIAPOYO_INDEXING === "on"
const indexNowKey = process.env.INDEXNOW_KEY
const supabaseHost = (() => {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  if (raw) {
    try {
      return new URL(raw).hostname.toLowerCase()
    } catch {
      // fallback al host del proyecto
    }
  }
  return "mubmuglserjblaezekva.supabase.co"
})()

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: false,
  devIndicators: false,
  htmlLimitedBots: /Googlebot|GPTBot|OAI-SearchBot|ChatGPT-User|ClaudeBot|Claude-Web|PerplexityBot|Google-Extended|Bingbot|BingPreview|[\w-]+-Google|Google-[\w-]+|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|applebot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|Yeti|googleweblight/i,
  images: {
    formats: ["image/webp"],
    remotePatterns: [
      {
        protocol: "https",
        hostname: supabaseHost,
        pathname: "/storage/v1/object/public/company-logos/**",
      },
    ],
  },
  experimental: {
    memoryBasedWorkersCount: true,
    optimizePackageImports: ["lucide-react", "motion", "motion/react", "radix-ui", "@phosphor-icons/react", "cmdk", "@base-ui/react"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async redirects() {
    return [
      // Guía fusionada con la de currículum.
      { source: "/guias/adaptar-cv-al-cargo", destination: "/guias/como-hacer-un-curriculum", permanent: true },
      // Consolidación SEO de herramientas y guías de currículum (una URL por intención).
      { source: "/cv/crear", destination: "/curriculum", permanent: true },
      { source: "/crear-curriculum", destination: "/guias/como-hacer-un-curriculum", permanent: true },
      // Versión canónica: miapoyo.cl sin www.
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.miapoyo.cl" }],
        destination: "https://miapoyo.cl/:path*",
        permanent: true,
      },
      // En producción con indexación activa, redirige el subdominio de Vercel al dominio canónico.
      ...(indexingOn
        ? [
            {
              source: "/:path*",
              has: [{ type: "host" as const, value: "miapoyo-cl.vercel.app" }],
              destination: "https://miapoyo.cl/:path*",
              permanent: true,
            },
          ]
        : []),
    ]
  },
  async rewrites() {
    return [
      { source: "/indice/:edicion.csv", destination: "/indice/:edicion/csv" },
      // Archivo de clave de IndexNow en /{clave}.txt (la clave viene de INDEXNOW_KEY).
      ...(indexNowKey && /^[A-Za-z0-9-]{8,128}$/.test(indexNowKey)
        ? [{ source: `/${indexNowKey}.txt`, destination: "/api/indexnow/key" }]
        : []),
    ]
  },
  async headers() {
    // El PDF del editor de CV (@react-pdf) necesita tres permisos acotados:
    // - 'wasm-unsafe-eval': compila el motor de maquetado yoga (WebAssembly); no habilita eval() de JavaScript;
    // - connect-src data:: yoga trae su .wasm incrustado como URL data: y lo lee con fetch();
    // - connect-src fonts.gstatic.com: las tipografías de las plantillas se descargan con fetch().
    const cspBase = [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval'" : ""} https://www.googletagmanager.com https://www.google-analytics.com https://challenges.cloudflare.com`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://*.supabase.co https://www.google-analytics.com https://www.googletagmanager.com",
      "font-src 'self' data:",
      "connect-src 'self' data: https://fonts.gstatic.com https://*.supabase.co https://www.google-analytics.com https://analytics.google.com https://region1.google-analytics.com https://www.googletagmanager.com https://challenges.cloudflare.com",
      "frame-src 'self' https://challenges.cloudflare.com",
      "media-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      ...(isProd ? ["upgrade-insecure-requests"] : []),
    ]
    const defaultCsp = [...cspBase, "frame-ancestors 'self'"].join("; ")
    const embedCsp = [...cspBase, "frame-ancestors *"].join("; ")

    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: defaultCsp },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
          ...(isProd ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }] : []),
        ],
      },
      {
        source: "/embed/:path*",
        headers: [
          { key: "Content-Security-Policy", value: embedCsp },
          { key: "X-Robots-Tag", value: "noindex, follow" },
        ],
      },
    ]
  },
}

export default nextConfig
