/*
# Signup: no first-admin rule; every new account is a teacher

1. Function changes
- `handle_new_user_staff` no longer makes the first account an admin.
  Every new signup gets role='teacher'. The existing admin row is untouched.

2. Security notes
- Combined with the previous migration, nobody can insert or update their way
  to admin: the column grant is name-only and triggers reject role changes
  unless the caller is already admin.
*/

CREATE OR REPLACE FUNCTION public.handle_new_user_staff()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  INSERT INTO public.teachers (id, name, role)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''), 'teacher');
  RETURN NEW;
END;
$$;
