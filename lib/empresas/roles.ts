export const EMPLOYER_ROLES = ["propietario", "administrador", "reclutador", "lector"] as const
export type EmployerRole = (typeof EMPLOYER_ROLES)[number]

export type EmployerPermission =
  | "view_stats"
  | "manage_offers"
  | "bulk_import"
  | "manage_feeds_ats"
  | "view_applications"
  | "update_applications"
  | "search_talent"
  | "contact_talent"
  | "manage_team"
  | "manage_company"
  | "view_audit"

const ROLE_PERMISSIONS: Record<EmployerRole, ReadonlySet<EmployerPermission>> = {
  propietario: new Set<EmployerPermission>([
    "view_stats",
    "manage_offers",
    "bulk_import",
    "manage_feeds_ats",
    "view_applications",
    "update_applications",
    "search_talent",
    "contact_talent",
    "manage_team",
    "manage_company",
    "view_audit",
  ]),
  administrador: new Set<EmployerPermission>([
    "view_stats",
    "manage_offers",
    "bulk_import",
    "manage_feeds_ats",
    "view_applications",
    "update_applications",
    "search_talent",
    "contact_talent",
    "manage_team",
    "manage_company",
  ]),
  reclutador: new Set<EmployerPermission>([
    "view_stats",
    "manage_offers",
    "bulk_import",
    "view_applications",
    "update_applications",
    "search_talent",
    "contact_talent",
  ]),
  lector: new Set<EmployerPermission>(["view_stats"]),
}

export function canRole(role: string | null | undefined, permission: EmployerPermission): boolean {
  if (!role) return false
  const perms = ROLE_PERMISSIONS[role as EmployerRole]
  return Boolean(perms?.has(permission))
}

export function rolePermissions(role: string | null | undefined): EmployerPermission[] {
  if (!role) return []
  const perms = ROLE_PERMISSIONS[role as EmployerRole]
  return perms ? [...perms] : []
}

export function isValidEmployerRole(role: string): role is EmployerRole {
  return (EMPLOYER_ROLES as readonly string[]).includes(role)
}
