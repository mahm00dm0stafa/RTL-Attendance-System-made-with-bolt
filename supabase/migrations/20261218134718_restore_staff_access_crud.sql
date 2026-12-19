/*
# Restore access: full CRUD for signed-in staff, readable teachers, first-admin signup

1. Why
- The previous migration revoked EXECUTE on is_admin()/is_staff() from
  authenticated. Row Level Security policies call these functions, so every
  SELECT started failing with "permission denied for function is_admin".
  This migration fixes the grants and simplifies policies.

2. Function grants
- is_admin() and is_staff(): SECURITY DEFINER with fixed search_path
  (unchanged); EXECUTE granted to anon and authenticated so RLS policy
  expressions can evaluate for any request.

3. teachers table
- SELECT policy: every signed-in user can read all staff rows (needed for the
  teacher picker on group cards).
- INSERT policy stays self-registration only (id = auth.uid()).
- UPDATE stays limited to the `name` column (column grant) with the
  role-change trigger still blocking self-promotion to admin.

4. Data tables (students, groups, sessions, attendance)
- Every table: four explicit policies (SELECT, INSERT, UPDATE, DELETE) for
  authenticated users (all signed-in users are staff: admin or teacher, with
  a teachers row created at signup). No table is left without a policy.

5. Signup trigger
- Restores the first-admin rule: the FIRST row ever inserted into teachers
  gets role='admin'; everyone after that gets 'teacher'. The existing admin
  row is preserved.

6. Notes
- No data is deleted or dropped. Existing rows keep their values.
- Trigger functions need no EXECUTE grants; Postgres does not check EXECUTE
  for trigger invocation, so the earlier revocations remain correct there.
*/

-- 2. Function grants so RLS policies can evaluate
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_staff() TO anon, authenticated;

-- 3. teachers: readable by all signed-in users
DROP POLICY IF EXISTS "staff read own row" ON public.teachers;
CREATE POLICY "staff read all" ON public.teachers
FOR SELECT TO authenticated
USING (true);

-- 4. groups
DROP POLICY IF EXISTS "groups select staff" ON public.groups;
DROP POLICY IF EXISTS "groups insert staff" ON public.groups;
DROP POLICY IF EXISTS "groups update staff" ON public.groups;
DROP POLICY IF EXISTS "groups delete admin" ON public.groups;

CREATE POLICY "groups select" ON public.groups
FOR SELECT TO authenticated
USING (true);

CREATE POLICY "groups insert" ON public.groups
FOR INSERT TO authenticated
WITH CHECK (true);

CREATE POLICY "groups update" ON public.groups
FOR UPDATE TO authenticated
USING (true)
WITH CHECK (true);

CREATE POLICY "groups delete" ON public.groups
FOR DELETE TO authenticated
USING (true);

-- 4. students
DROP POLICY IF EXISTS "students select staff" ON public.students;
DROP POLICY IF EXISTS "students insert staff" ON public.students;
DROP POLICY IF EXISTS "students update staff" ON public.students;
DROP POLICY IF EXISTS "students delete admin" ON public.students;

CREATE POLICY "students select" ON public.students
FOR SELECT TO authenticated
USING (true);

CREATE POLICY "students insert" ON public.students
FOR INSERT TO authenticated
WITH CHECK (true);

CREATE POLICY "students update" ON public.students
FOR UPDATE TO authenticated
USING (true)
WITH CHECK (true);

CREATE POLICY "students delete" ON public.students
FOR DELETE TO authenticated
USING (true);

-- 4. sessions
DROP POLICY IF EXISTS "sessions select staff" ON public.sessions;
DROP POLICY IF EXISTS "sessions insert staff" ON public.sessions;
DROP POLICY IF EXISTS "sessions update staff" ON public.sessions;
DROP POLICY IF EXISTS "sessions delete staff" ON public.sessions;
DROP POLICY IF EXISTS "sessions delete admin" ON public.sessions;

CREATE POLICY "sessions select" ON public.sessions
FOR SELECT TO authenticated
USING (true);

CREATE POLICY "sessions insert" ON public.sessions
FOR INSERT TO authenticated
WITH CHECK (true);

CREATE POLICY "sessions update" ON public.sessions
FOR UPDATE TO authenticated
USING (true)
WITH CHECK (true);

CREATE POLICY "sessions delete" ON public.sessions
FOR DELETE TO authenticated
USING (true);

-- 4. attendance
DROP POLICY IF EXISTS "attendance select staff" ON public.attendance;
DROP POLICY IF EXISTS "attendance insert staff" ON public.attendance;
DROP POLICY IF EXISTS "attendance update staff" ON public.attendance;
DROP POLICY IF EXISTS "attendance delete admin" ON public.attendance;

CREATE POLICY "attendance select" ON public.attendance
FOR SELECT TO authenticated
USING (true);

CREATE POLICY "attendance insert" ON public.attendance
FOR INSERT TO authenticated
WITH CHECK (true);

CREATE POLICY "attendance update" ON public.attendance
FOR UPDATE TO authenticated
USING (true)
WITH CHECK (true);

CREATE POLICY "attendance delete" ON public.attendance
FOR DELETE TO authenticated
USING (true);

-- 5. Signup trigger: first user admin, rest teachers
CREATE OR REPLACE FUNCTION public.handle_new_user_staff()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  INSERT INTO public.teachers (id, name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    CASE WHEN NOT EXISTS (SELECT 1 FROM public.teachers) THEN 'admin' ELSE 'teacher' END
  );
  RETURN NEW;
END;
$$;
