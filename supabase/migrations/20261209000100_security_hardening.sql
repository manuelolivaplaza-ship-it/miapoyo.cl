-- Endurecimiento de seguridad prelanzamiento:
-- 1. Vista miapoyo_public_jobs con security_invoker = true (elimina ERROR security_definer_view).
-- 2. Revoca EXECUTE público sobre funciones de trigger SECURITY DEFINER.

alter view public.miapoyo_public_jobs set (security_invoker = true);

revoke all on function public.guard_miapoyo_last_owner() from public, anon, authenticated;
revoke all on function public.prevent_miapoyo_audit_mutation() from public, anon, authenticated;
