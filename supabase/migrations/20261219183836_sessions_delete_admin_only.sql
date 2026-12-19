/*
# Sessions DELETE restricted to admins

1. Policy changes
- sessions: drop the "sessions delete" policy (any signed-in user) and
  replace with "sessions delete admin" requiring is_admin() — only admin
  staff rows can delete sessions through the API.

2. Notes
- No other policies are touched. Attendance rows cascade via FK when an
  admin deletes a session. The UI hides the delete button for non-admins.
*/

DROP POLICY IF EXISTS "sessions delete" ON public.sessions;

CREATE POLICY "sessions delete admin" ON public.sessions
FOR DELETE TO authenticated
USING (is_admin());
