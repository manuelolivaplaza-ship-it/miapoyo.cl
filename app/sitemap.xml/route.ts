import { sitemapIndexXml, xmlResponse } from "@/lib/sitemaps"

export async function GET() {
  return xmlResponse(await sitemapIndexXml())
}
