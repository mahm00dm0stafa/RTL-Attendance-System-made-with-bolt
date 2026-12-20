/*
# Backfill student codes to 6-digit numeric

1. Data changes (no schema change)
- The earlier backfill derived codes from md5 hex, producing hex-like values
  (e.g. a749b4). Code128 and scanning work best with plain digits, so every
  student whose code is not exactly 6 digits (0-9) gets a new random numeric
  code, collision-checked against existing codes.

2. Notes
- Idempotent: re-running leaves already-numeric codes untouched.
- Printed barcodes read the live `code` value, so they show the new digits
  on the next open of the barcode pages.
- No RLS or grant changes.
*/

DO $$
DECLARE
  rec record;
  candidate text;
BEGIN
  FOR rec IN SELECT id FROM public.students
             WHERE code IS NULL OR code !~ '^[0-9]{6}$'
  LOOP
    LOOP
      candidate := lpad((floor(random() * 1000000))::int::text, 6, '0');
      EXIT WHEN NOT EXISTS (SELECT 1 FROM public.students s WHERE s.code = candidate);
    END LOOP;
    UPDATE public.students SET code = candidate WHERE id = rec.id;
  END LOOP;
END $$;
