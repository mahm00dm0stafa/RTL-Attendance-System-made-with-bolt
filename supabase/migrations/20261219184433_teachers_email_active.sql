/*
# Teachers: email + active columns (admin add-teacher feature)

1. Modified Tables
- `teachers`
  - `email` (text, nullable) — the account email, shown in teacher dropdowns.
  - `active` (boolean, default true) — lets admins disable a teacher without deleting them.

2. Data changes
- Backfills `email` for existing staff from `auth.users`.
- Unique partial index on `email` to prevent duplicates.

3. Modified Functions
- `handle_new_user_staff()` now also stores the signup email on the teachers row.
  Role logic unchanged (first account admin, everyone else teacher).

4. Security
- No RLS policy changes. The existing authenticated SELECT/UPDATE grants already
  cover the new columns (table-level grants).
*/

ALTER TABLE public.teachers ADD COLUMN IF NOT EXISTS email text;
ALTER TABLE public.teachers ADD COLUMN IF NOT EXISTS active boolean NOT NULL DEFAULT true;

UPDATE public.teachers t
SET email = u.email
FROM auth.users u
WHERE t.id = u.id AND t.email IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS teachers_email_unique
ON public.teachers (email)
WHERE email IS NOT NULL;

CREATE OR REPLACE FUNCTION public.handle_new_user_staff()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  INSERT INTO public.teachers (id, name, email, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    NEW.email,
    CASE WHEN NOT EXISTS (SELECT 1 FROM public.teachers) THEN 'admin' ELSE 'teacher' END
  );
  RETURN NEW;
END;
$$;
