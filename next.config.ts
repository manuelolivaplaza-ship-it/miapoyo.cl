import type { NextConfig } from "next"

const isProd = process.env.NODE_ENV === "production"
const indexNowKey = process.env.INDEXNOW_KEY

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  devIndicators: false,
  experimental: {
    memoryBasedWorkersCount: true,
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
    ]
  },
  async rewrites() {
    // Archivo de clave de IndexNow en /{clave}.txt (la clave viene de INDEXNOW_KEY).
    return indexNowKey && /^[A-Za-z0-9-]{8,128}$/.test(indexNowKey)
      ? [{ source: `/${indexNowKey}.txt`, destination: "/api/indexnow/key" }]
      : []
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          ...(isProd ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }] : []),
        ],
      },
      { source: "/embed/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }] },
    ]
  },
}

export default nextConfig
