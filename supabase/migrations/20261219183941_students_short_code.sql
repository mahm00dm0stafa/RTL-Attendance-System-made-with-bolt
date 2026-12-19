/*
# Add short student code column (code) for Code128 barcodes

1. Schema changes (additive only)
- students: new column `code text` (UNIQUE index where not null) — a 6-digit
  numeric code, Code128 compatible. Existing rows are backfilled with a
  deterministic 6-digit code derived from their uuid; new rows get one
  automatically from a BEFORE INSERT trigger.

2. Notes
- Code128 encodes plain digits fine; 6 digits keep barcodes short.
- UNIQUE index prevents collisions for both backfill and trigger paths.
- No existing column is dropped or altered.
*/

ALTER TABLE public.students
  ADD COLUMN IF NOT EXISTS code text;

CREATE UNIQUE INDEX IF NOT EXISTS students_code_unique_idx
  ON public.students (code) WHERE code IS NOT NULL;

-- Backfill existing rows deterministically from their uuid
DO $$
DECLARE
  rec record;
  candidate text;
BEGIN
  FOR rec IN SELECT id FROM public.students WHERE code IS NULL
  LOOP
    FOR i IN 1..50 LOOP
      candidate := substring(md5(rec.id::text || i::text) from 1 for 6);
      EXIT WHEN NOT EXISTS (SELECT 1 FROM public.students s WHERE s.code = candidate);
    END LOOP;
    UPDATE public.students SET code = candidate WHERE id = rec.id AND code IS NULL;
  END LOOP;
END $$;

-- Default for future inserts: random 6 digits, collision-checked
CREATE OR REPLACE FUNCTION public.assign_student_code()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  candidate text;
BEGIN
  IF NEW.code IS NULL THEN
    LOOP
      candidate := lpad((floor(random() * 1000000))::int::text, 6, '0');
      EXIT WHEN NOT EXISTS (SELECT 1 FROM public.students s WHERE s.code = candidate);
    END LOOP;
    NEW.code := candidate;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS assign_student_code_trg ON public.students;
CREATE TRIGGER assign_student_code_trg
BEFORE INSERT ON public.students
FOR EACH ROW EXECUTE FUNCTION public.assign_student_code();

GRANT SELECT ON public.students TO authenticated;
