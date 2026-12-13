export type EmployerRole = "propietario" | "administrador" | "reclutador" | "lector"

export interface EmployerCompanySummary {
  id: string
  slug: string
  name: string
  rut: string | null
  primary_domain: string | null
  website: string | null
  status: "pending_review" | "verified" | "trusted" | "suspended"
  trust_tier: "new" | "trusted"
  talent_paused_until: string | null
  logo_url?: string | null
  logo_url_192?: string | null
  logo_updated_at?: string | null
}

export interface EmployerTeamMember {
  id: string
  email: string
  full_name: string | null
  role: EmployerRole
  status: string
  created_at: string
}

export interface EmployerFeedItem {
  id: string
  feed_url: string
  format: "json" | "xml"
  status: string
  last_synced_at: string | null
  last_result: string | null
  last_error: string | null
  offers_active_count: number
}

export interface ImportBatchItem {
  id: string
  file_name: string
  file_format: string
  total_rows: number
  created_count: number
  updated_count: number
  skipped_count: number
  error_count: number
  warning_count: number
  status: string
  undone_at: string | null
  created_at: string
}

export interface AuditLogItem {
  id: string
  actor_email: string
  action: string
  target_type: string | null
  target_id: string | null
  metadata: Record<string, unknown>
  created_at: string
}
