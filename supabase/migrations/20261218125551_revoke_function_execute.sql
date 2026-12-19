/*
# Tighten function EXECUTE grants; leave only intentional RPCs callable

1. Security changes
- TRIGGER functions (enforce_teacher_role_insert, enforce_teacher_role_update,
  handle_new_user_staff) are not RPCs: revoke EXECUTE from PUBLIC, anon and
  authenticated. They still fire because trigger invocation does not go
  through the EXECUTE privilege path exposed via PostgREST.
- is_admin() and is_staff() are helper functions for policies; they are not
  meant to be called directly through the API either, so revoke EXECUTE from
  PUBLIC and anon. Policies already evaluate them with definer rights and do
  not depend on the caller's EXECUTE grant. Authenticated keep no direct RPC.

2. Notes
- No table data or policies are changed.
*/

REVOKE EXECUTE ON FUNCTION public.enforce_teacher_role_insert() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.enforce_teacher_role_update() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user_staff() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_staff() FROM PUBLIC, anon, authenticated;
