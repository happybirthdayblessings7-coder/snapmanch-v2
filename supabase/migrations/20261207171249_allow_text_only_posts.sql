/*
# Allow text-only (Vichar) posts

1. Purpose
- The new Create Post screen adds a "Text / Vichar Post" mode so users can
  share written thoughts without a photo. The `posts.image_url` column was
  NOT NULL, which blocked text-only posts.

2. Modified Tables
- `posts`: `image_url` becomes nullable. Photo posts keep a URL; text posts
  store NULL. No existing rows are changed.

3. Security
- No policy or grant changes.

4. Notes
- `DROP NOT NULL` is a constraint change only; it does not delete or alter
  any existing data. Idempotent by nature (dropping nullability twice is a
  no-op).
*/

ALTER TABLE posts ALTER COLUMN image_url DROP NOT NULL;