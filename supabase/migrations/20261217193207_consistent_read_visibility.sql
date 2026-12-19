/*
# Consistent visibility: every signed-in teacher sees all data

1. Policy changes (SELECT only; write/delete policies unchanged)
- groups: SELECT no longer filters by teacher_id. Every authenticated user
  sees every group; the assigned teacher is just a label.
- students: SELECT now allows every authenticated row (was group-membership
  filtered, which made other teachers' students show as unassigned).
- sessions: SELECT now allows every authenticated row.
- attendance: SELECT now allows every authenticated row.

2. Notes
- Write paths still scoped: teachers can only create sessions for their own
  or unassigned groups, and inserts/updates keep their existing checks.
- No data is modified; existing rows keep their teacher_id values.
*/

DROP POLICY IF EXISTS "groups select staff" ON public.groups;
CREATE POLICY "groups select staff" ON public.groups
FOR SELECT TO authenticated
USING (true);

DROP POLICY IF EXISTS "students select staff" ON public.students;
CREATE POLICY "students select staff" ON public.students
FOR SELECT TO authenticated
USING (true);

DROP POLICY IF EXISTS "sessions select staff" ON public.sessions;
CREATE POLICY "sessions select staff" ON public.sessions
FOR SELECT TO authenticated
USING (true);

DROP POLICY IF EXISTS "attendance select staff" ON public.attendance;
CREATE POLICY "attendance select staff" ON public.attendance
FOR SELECT TO authenticated
USING (true);
