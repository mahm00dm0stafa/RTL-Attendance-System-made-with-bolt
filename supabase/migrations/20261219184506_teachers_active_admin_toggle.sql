/*
# Teachers: allow admins to disable accounts (active column)

1. Security changes (privileges and triggers only — no RLS policy changes)
- Grant UPDATE on the `active` column of `teachers` to authenticated, so the
  disable feature can write it. RLS still limits updates to the caller's own
  row or admin rows via the existing policies.
- New trigger `enforce_teacher_active_update`: only admins may change the
  `active` flag, mirroring the existing role-lockdown triggers.
- Grant DELETE on `teachers` to `service_role` so the manage-teacher edge
  function can remove a staff row (service_role bypasses RLS, not grants).

2. Notes
- Account creation and removal run through the `manage-teacher` edge function
  using the service role; the browser never gets elevated rights.
*/

GRANT UPDATE (active) ON TABLE public.teachers TO authenticated;

CREATE OR REPLACE FUNCTION public.enforce_teacher_active_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NEW.active IS DISTINCT FROM OLD.active AND NOT EXISTS (
    SELECT 1 FROM public.teachers t WHERE t.id = auth.uid() AND t.role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Only admins can enable or disable accounts';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_teacher_active_trg ON public.teachers;
CREATE TRIGGER enforce_teacher_active_trg
BEFORE UPDATE ON public.teachers
FOR EACH ROW EXECUTE FUNCTION public.enforce_teacher_active_update();

GRANT DELETE ON TABLE public.teachers TO service_role;
