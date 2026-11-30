import { sitemapIndexXml, xmlResponse } from "@/lib/sitemaps"

export function GET() {
  return xmlResponse(sitemapIndexXml())
}
