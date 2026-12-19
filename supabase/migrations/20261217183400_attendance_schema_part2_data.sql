/*
# Attendance schema part 2: groups, students, sessions, attendance

1. New Tables
- `groups` — tutoring groups: name, teacher_id, schedule_note.
- `students` — name, phone, parent_phone, group_id, unique qr_code token.
- `sessions` — one class session: group_id, teacher_id, date, started_at, closed_at.
- `attendance` — session_id, student_id, status ('present'|'absent'), scanned_at;
  unique(session_id, student_id) prevents duplicate scans.

2. Security
- RLS enabled on all four tables.
- Admins see everything. Teachers see groups where teacher_id = auth.uid()
  (or group has no teacher), students in those groups, their own sessions,
  and attendance of their own sessions.
- Writes scoped the same way; deletes are admin-only.
- Grants: SELECT/INSERT/UPDATE/DELETE to authenticated on all four tables.
*/

CREATE TABLE IF NOT EXISTS public.groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  teacher_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  schedule_note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.groups TO authenticated;

DROP POLICY IF EXISTS "groups select staff" ON public.groups;
CREATE POLICY "groups select staff" ON public.groups
FOR SELECT TO authenticated
USING (public.is_admin() OR teacher_id = auth.uid() OR teacher_id IS NULL);

DROP POLICY IF EXISTS "groups insert staff" ON public.groups;
CREATE POLICY "groups insert staff" ON public.groups
FOR INSERT TO authenticated
WITH CHECK (public.is_admin() OR teacher_id = auth.uid() OR teacher_id IS NULL);

DROP POLICY IF EXISTS "groups update staff" ON public.groups;
CREATE POLICY "groups update staff" ON public.groups
FOR UPDATE TO authenticated
USING (public.is_admin() OR teacher_id = auth.uid() OR teacher_id IS NULL)
WITH CHECK (public.is_admin() OR teacher_id = auth.uid() OR teacher_id IS NULL);

DROP POLICY IF EXISTS "groups delete admin" ON public.groups;
CREATE POLICY "groups delete admin" ON public.groups
FOR DELETE TO authenticated
USING (public.is_admin());

CREATE TABLE IF NOT EXISTS public.students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  phone text,
  parent_phone text,
  group_id uuid REFERENCES public.groups(id) ON DELETE SET NULL,
  qr_code text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS students_group_id_idx ON public.students(group_id);
CREATE INDEX IF NOT EXISTS students_qr_code_idx ON public.students(qr_code);

ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.students TO authenticated;

DROP POLICY IF EXISTS "students select staff" ON public.students;
CREATE POLICY "students select staff" ON public.students
FOR SELECT TO authenticated
USING (
  public.is_admin()
  OR group_id IS NULL
  OR EXISTS (
    SELECT 1 FROM public.groups g
    WHERE g.id = students.group_id
      AND (g.teacher_id = auth.uid() OR g.teacher_id IS NULL)
  )
);

DROP POLICY IF EXISTS "students insert staff" ON public.students;
CREATE POLICY "students insert staff" ON public.students
FOR INSERT TO authenticated
WITH CHECK (
  public.is_admin()
  OR group_id IS NULL
  OR EXISTS (
    SELECT 1 FROM public.groups g
    WHERE g.id = students.group_id
      AND (g.teacher_id = auth.uid() OR g.teacher_id IS NULL)
  )
);

DROP POLICY IF EXISTS "students update staff" ON public.students;
CREATE POLICY "students update staff" ON public.students
FOR UPDATE TO authenticated
USING (
  public.is_admin()
  OR group_id IS NULL
  OR EXISTS (
    SELECT 1 FROM public.groups g
    WHERE g.id = students.group_id
      AND (g.teacher_id = auth.uid() OR g.teacher_id IS NULL)
  )
)
WITH CHECK (
  public.is_admin()
  OR group_id IS NULL
  OR EXISTS (
    SELECT 1 FROM public.groups g
    WHERE g.id = students.group_id
      AND (g.teacher_id = auth.uid() OR g.teacher_id IS NULL)
  )
);

DROP POLICY IF EXISTS "students delete admin" ON public.students;
CREATE POLICY "students delete admin" ON public.students
FOR DELETE TO authenticated
USING (public.is_admin());

CREATE TABLE IF NOT EXISTS public.sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  teacher_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  date date NOT NULL DEFAULT CURRENT_DATE,
  started_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz
);

CREATE INDEX IF NOT EXISTS sessions_date_idx ON public.sessions(date);
CREATE INDEX IF NOT EXISTS sessions_group_id_idx ON public.sessions(group_id);

ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.sessions TO authenticated;

DROP POLICY IF EXISTS "sessions select staff" ON public.sessions;
CREATE POLICY "sessions select staff" ON public.sessions
FOR SELECT TO authenticated
USING (
  public.is_admin()
  OR teacher_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM public.groups g
    WHERE g.id = sessions.group_id
      AND (g.teacher_id = auth.uid() OR g.teacher_id IS NULL)
  )
);

DROP POLICY IF EXISTS "sessions insert staff" ON public.sessions;
CREATE POLICY "sessions insert staff" ON public.sessions
FOR INSERT TO authenticated
WITH CHECK (
  public.is_admin()
  OR EXISTS (
    SELECT 1 FROM public.groups g
    WHERE g.id = sessions.group_id
      AND (g.teacher_id = auth.uid() OR g.teacher_id IS NULL)
  )
);

DROP POLICY IF EXISTS "sessions update staff" ON public.sessions;
CREATE POLICY "sessions update staff" ON public.sessions
FOR UPDATE TO authenticated
USING (
  public.is_admin()
  OR teacher_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM public.groups g
    WHERE g.id = sessions.group_id
      AND (g.teacher_id = auth.uid() OR g.teacher_id IS NULL)
  )
)
WITH CHECK (
  public.is_admin()
  OR teacher_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM public.groups g
    WHERE g.id = sessions.group_id
      AND (g.teacher_id = auth.uid() OR g.teacher_id IS NULL)
  )
);

DROP POLICY IF EXISTS "sessions delete admin" ON public.sessions;
CREATE POLICY "sessions delete admin" ON public.sessions
FOR DELETE TO authenticated
USING (public.is_admin());

CREATE TABLE IF NOT EXISTS public.attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'present' CHECK (status IN ('present','absent')),
  scanned_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (session_id, student_id)
);

CREATE INDEX IF NOT EXISTS attendance_session_id_idx ON public.attendance(session_id);
CREATE INDEX IF NOT EXISTS attendance_student_id_idx ON public.attendance(student_id);

ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.attendance TO authenticated;

DROP POLICY IF EXISTS "attendance select staff" ON public.attendance;
CREATE POLICY "attendance select staff" ON public.attendance
FOR SELECT TO authenticated
USING (
  public.is_admin()
  OR EXISTS (
    SELECT 1 FROM public.sessions s
    WHERE s.id = attendance.session_id
      AND (s.teacher_id = auth.uid() OR EXISTS (
        SELECT 1 FROM public.groups g
        WHERE g.id = s.group_id AND (g.teacher_id = auth.uid() OR g.teacher_id IS NULL)
      ))
  )
);

DROP POLICY IF EXISTS "attendance insert staff" ON public.attendance;
CREATE POLICY "attendance insert staff" ON public.attendance
FOR INSERT TO authenticated
WITH CHECK (
  public.is_admin()
  OR EXISTS (
    SELECT 1 FROM public.sessions s
    WHERE s.id = attendance.session_id
      AND (s.teacher_id = auth.uid() OR EXISTS (
        SELECT 1 FROM public.groups g
        WHERE g.id = s.group_id AND (g.teacher_id = auth.uid() OR g.teacher_id IS NULL)
      ))
  )
);

DROP POLICY IF EXISTS "attendance update staff" ON public.attendance;
CREATE POLICY "attendance update staff" ON public.attendance
FOR UPDATE TO authenticated
USING (
  public.is_admin()
  OR EXISTS (
    SELECT 1 FROM public.sessions s
    WHERE s.id = attendance.session_id
      AND (s.teacher_id = auth.uid() OR EXISTS (
        SELECT 1 FROM public.groups g
        WHERE g.id = s.group_id AND (g.teacher_id = auth.uid() OR g.teacher_id IS NULL)
      ))
  )
)
WITH CHECK (
  public.is_admin()
  OR EXISTS (
    SELECT 1 FROM public.sessions s
    WHERE s.id = attendance.session_id
      AND (s.teacher_id = auth.uid() OR EXISTS (
        SELECT 1 FROM public.groups g
        WHERE g.id = s.group_id AND (g.teacher_id = auth.uid() OR g.teacher_id IS NULL)
      ))
  )
);

DROP POLICY IF EXISTS "attendance delete admin" ON public.attendance;
CREATE POLICY "attendance delete admin" ON public.attendance
FOR DELETE TO authenticated
USING (public.is_admin());
