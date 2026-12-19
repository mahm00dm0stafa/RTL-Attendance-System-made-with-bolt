/*
# Lock down teacher role changes; teachers may only edit their own name

1. Security changes
- Revoke the table-level UPDATE on public.teachers from authenticated.
- Grant UPDATE only on the `name` column, so role/id cannot be written via API.
- BEFORE INSERT trigger: rejects any insert where role <> 'teacher' unless the
  caller is already an admin. New self-registrations are always teachers.
- BEFORE UPDATE trigger: rejects any update that changes `role` unless the
  caller is already an admin. A teacher self-promoting to admin gets an error
  and the row is unchanged.

2. Notes
- Admins (existing rows with role='admin') keep full management ability.
- service_role is unaffected.
*/

REVOKE UPDATE ON TABLE public.teachers FROM authenticated;
GRANT UPDATE (name) ON TABLE public.teachers TO authenticated;

CREATE OR REPLACE FUNCTION public.enforce_teacher_role_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NEW.role <> 'teacher' AND NOT EXISTS (
    SELECT 1 FROM public.teachers t WHERE t.id = auth.uid() AND t.role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Only admins can create admin accounts';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_teacher_role_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role AND NOT EXISTS (
    SELECT 1 FROM public.teachers t WHERE t.id = auth.uid() AND t.role = 'admin'
  ) THEN
    RAISE EXCEPTION 'Only admins can change roles';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_teacher_role_insert_trg ON public.teachers;
CREATE TRIGGER enforce_teacher_role_insert_trg
BEFORE INSERT ON public.teachers
FOR EACH ROW EXECUTE FUNCTION public.enforce_teacher_role_insert();

DROP TRIGGER IF EXISTS enforce_teacher_role_update_trg ON public.teachers;
CREATE TRIGGER enforce_teacher_role_update_trg
BEFORE UPDATE ON public.teachers
FOR EACH ROW EXECUTE FUNCTION public.enforce_teacher_role_update();
