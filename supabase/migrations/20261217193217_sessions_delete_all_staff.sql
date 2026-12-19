/*
# Any signed-in teacher can delete a session

1. Policy changes
- sessions: new DELETE policy allowing any authenticated user to delete a
  session row (previously admin-only). Attendance rows cascade automatically
  via the foreign key ON DELETE CASCADE.

2. Notes
- Group deletion stays admin-only, per existing policy.
- No data changes.
*/

DROP POLICY IF EXISTS "sessions delete staff" ON public.sessions;
CREATE POLICY "sessions delete staff" ON public.sessions
FOR DELETE TO authenticated
USING (true);
