/*
# Attendance schema part 1: staff roles table and role helpers

1. New Tables
- `teachers` — one row per staff account (extends auth.users).
  - `id` (uuid, PK, references auth.users, default auth.uid())
  - `name` (text)
  - `role` (text, 'admin' or 'teacher', default 'teacher')
  - `created_at` (timestamptz)

2. New Functions
- `is_admin()` — SECURITY DEFINER; true if caller's teachers row has role admin.
- `is_staff()` — SECURITY DEFINER; true if caller has any teachers row.

3. Security
- RLS enabled on teachers. Users read/update their own row; admins read all;
  inserts are self-registration only (id must equal auth.uid()).
- Trigger creates a teachers row on signup; the FIRST account becomes admin,
  later ones teacher. The client cannot influence the role.
- EXECUTE on helpers revoked from PUBLIC/anon, granted to authenticated.
*/

CREATE TABLE IF NOT EXISTS public.teachers (
  id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL DEFAULT '',
  role text NOT NULL DEFAULT 'teacher' CHECK (role IN ('admin','teacher')),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.teachers ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, auth
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.teachers t
    WHERE t.id = auth.uid() AND t.role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, auth
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.teachers t
    WHERE t.id = auth.uid()
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_staff() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_staff() TO authenticated;

GRANT SELECT, INSERT, UPDATE ON public.teachers TO authenticated;

DROP POLICY IF EXISTS "staff read own row" ON public.teachers;
CREATE POLICY "staff read own row" ON public.teachers
FOR SELECT TO authenticated
USING (id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "staff self register" ON public.teachers;
CREATE POLICY "staff self register" ON public.teachers
FOR INSERT TO authenticated
WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS "staff update own row" ON public.teachers;
CREATE POLICY "staff update own row" ON public.teachers
FOR UPDATE TO authenticated
USING (id = auth.uid() OR public.is_admin())
WITH CHECK (id = auth.uid() OR public.is_admin());

-- Auto-create staff row on signup; first ever account is admin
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

DROP TRIGGER IF EXISTS on_auth_user_created_staff ON auth.users;
CREATE TRIGGER on_auth_user_created_staff
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_staff();
