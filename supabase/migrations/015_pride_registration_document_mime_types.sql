-- Align the existing registration bucket with formats already accepted by both forms.
-- Existing objects, access policies, visibility, and size limits remain unchanged.
-- The additive allowlist is compatible with the previous app version on rollback.
BEGIN;

DO $migration$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM storage.buckets WHERE id = 'community-assets') THEN
    RAISE EXCEPTION 'Registration bucket community-assets does not exist. Check the project before applying this migration.';
  END IF;
END
$migration$;

UPDATE storage.buckets
SET allowed_mime_types = ARRAY(
  SELECT DISTINCT mime_type
  FROM unnest(allowed_mime_types || ARRAY[
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/zip',
    'application/x-zip-compressed',
    'application/vnd.rar',
    'application/x-rar-compressed'
  ]::text[]) AS mime_type
  ORDER BY mime_type
)
WHERE id = 'community-assets' AND allowed_mime_types IS NOT NULL;

COMMIT;

SELECT id, allowed_mime_types
FROM storage.buckets
WHERE id = 'community-assets';
