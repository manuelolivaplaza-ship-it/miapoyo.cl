import { segments, urlsetXml, xmlResponse } from "@/lib/sitemaps"

export function GET() {
  return xmlResponse(urlsetXml(segments["empresas-guias"]()))
}
