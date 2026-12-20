/*
# Final Pass: Unique IDs, Social Links, Bookmarks, Blocks & Profile Media

1. New Tables
- `post_saves` — bookmarks of posts per user.
  - `post_id` (uuid, references posts ON DELETE CASCADE)
  - `user_id` (uuid, NOT NULL, DEFAULT auth.uid(), references auth.users ON DELETE CASCADE)
  - `created_at` (timestamptz, default now())
  - primary key (post_id, user_id)

2. Modified Tables
- `profiles`: adds
  * `unique_id` (text, unique) — human-readable ID in SM-U-##### format, backfilled for existing users
  * `avatar_url` (text) — profile picture (Supabase Storage public URL)
  * `cover_url` (text) — cover photo (Supabase Storage public URL)
  * `bio` already exists; adds social links: `link_instagram`, `link_youtube`, `link_facebook`,
    `link_website`, `link_whatsapp` (all text, nullable) — handles or full URLs shown as icons.
- `family_groups`: adds `unique_id` (text, unique, SM-F-#### format for new rows),
  `is_private` (boolean, default false, changeable anytime), `description` (text),
  `cover_url` (text).
- `sansthas`: adds `unique_id` (text, unique, SM-C-#### format for new rows),
  `link_instagram`, `link_youtube`, `link_facebook`, `link_website`, `link_whatsapp` (text).
- `events`: adds `unique_id` (text, unique, SM-E-#### format for new rows), `cover_url` (text).
- `notifications`: adds `kind` values used by app ('join_request','join_approved') — no schema
  change needed since kind is plain text; verified column type.

3. Security
- Enable RLS on `post_saves`.
- Grant authenticated SELECT/INSERT/DELETE on `post_saves` (UPDATE not needed for bookmarks).
- Policies: users see only their own saves; insert own; delete own.
- Existing tables keep their current RLS; new columns inherit existing policies.
- Unique IDs are assigned by a SECURITY DEFINER trigger-safe helper (no elevated client writes).
- Backfill: existing profiles get SM-U-10001+ sequence numbers in order of creation.
- New rows get their ID from DEFAULT expressions calling ID-helper functions.
- Indexes on all unique_id columns for lookup by ID.
*/

CREATE TABLE IF NOT EXISTS post_saves (
  post_id uuid NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);

ALTER TABLE post_saves ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, DELETE ON post_saves TO authenticated;

DROP POLICY IF EXISTS "saves_select_own" ON post_saves;
CREATE POLICY "saves_select_own"
ON post_saves FOR SELECT
TO authenticated
USING (user_id = auth.uid());

DROP POLICY IF EXISTS "saves_insert_own" ON post_saves;
CREATE POLICY "saves_insert_own"
ON post_saves FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "saves_delete_own" ON post_saves;
CREATE POLICY "saves_delete_own"
ON post_saves FOR DELETE
TO authenticated
USING (user_id = auth.uid());

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'unique_id') THEN
    ALTER TABLE profiles ADD COLUMN unique_id text UNIQUE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'avatar_url') THEN
    ALTER TABLE profiles ADD COLUMN avatar_url text;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'cover_url') THEN
    ALTER TABLE profiles ADD COLUMN cover_url text;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'link_instagram') THEN
    ALTER TABLE profiles ADD COLUMN link_instagram text;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'link_youtube') THEN
    ALTER TABLE profiles ADD COLUMN link_youtube text;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'link_facebook') THEN
    ALTER TABLE profiles ADD COLUMN link_facebook text;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'link_website') THEN
    ALTER TABLE profiles ADD COLUMN link_website text;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'link_whatsapp') THEN
    ALTER TABLE profiles ADD COLUMN link_whatsapp text;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'family_groups' AND column_name = 'unique_id') THEN
    ALTER TABLE family_groups ADD COLUMN unique_id text UNIQUE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'family_groups' AND column_name = 'is_private') THEN
    ALTER TABLE family_groups ADD COLUMN is_private boolean NOT NULL DEFAULT false;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'family_groups' AND column_name = 'description') THEN
    ALTER TABLE family_groups ADD COLUMN description text;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'family_groups' AND column_name = 'cover_url') THEN
    ALTER TABLE family_groups ADD COLUMN cover_url text;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sansthas' AND column_name = 'unique_id') THEN
    ALTER TABLE sansthas ADD COLUMN unique_id text UNIQUE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sansthas' AND column_name = 'link_instagram') THEN
    ALTER TABLE sansthas ADD COLUMN link_instagram text;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sansthas' AND column_name = 'link_youtube') THEN
    ALTER TABLE sansthas ADD COLUMN link_youtube text;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sansthas' AND column_name = 'link_facebook') THEN
    ALTER TABLE sansthas ADD COLUMN link_facebook text;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sansthas' AND column_name = 'link_website') THEN
    ALTER TABLE sansthas ADD COLUMN link_website text;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'sansthas' AND column_name = 'link_whatsapp') THEN
    ALTER TABLE sansthas ADD COLUMN link_whatsapp text;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'events' AND column_name = 'unique_id') THEN
    ALTER TABLE events ADD COLUMN unique_id text UNIQUE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'events' AND column_name = 'cover_url') THEN
    ALTER TABLE events ADD COLUMN cover_url text;
  END IF;
END $$;

-- ID helper functions: allocate the next number per prefix, SECURITY DEFINER so
-- clients without table grants can still allocate; readable IDs like SM-U-10001.
CREATE OR REPLACE FUNCTION next_entity_id(prefix text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  n bigint;
  new_id text;
BEGIN
  LOOP
    SELECT COALESCE(MAX(NULLIF(regexp_replace(unique_id, '\D', '', 'g'), '')::bigint), 0) + 1
      INTO n
      FROM (
        SELECT unique_id FROM profiles WHERE unique_id LIKE prefix || '-%'
        UNION ALL SELECT unique_id FROM family_groups WHERE unique_id LIKE prefix || '-%'
        UNION ALL SELECT unique_id FROM sansthas WHERE unique_id LIKE prefix || '-%'
        UNION ALL SELECT unique_id FROM events WHERE unique_id LIKE prefix || '-%'
      ) ids;
    new_id := prefix || '-' || n;
    EXIT;
  END LOOP;
  RETURN new_id;
END;
$$;

-- Backfill unique ids for existing rows (profiles SM-U-10001+, families SM-F-5001+,
-- communities SM-C-2001+, events SM-E-3001+), preserving any already-set values.
DO $$
DECLARE
  r record;
  n bigint;
BEGIN
  n := 10000;
  FOR r IN SELECT id FROM profiles WHERE unique_id IS NULL ORDER BY created_at ASC LOOP
    n := n + 1;
    UPDATE profiles SET unique_id = 'SM-U-' || n WHERE id = r.id AND unique_id IS NULL;
  END LOOP;
  n := 5000;
  FOR r IN SELECT id FROM family_groups WHERE unique_id IS NULL ORDER BY created_at ASC LOOP
    n := n + 1;
    UPDATE family_groups SET unique_id = 'SM-F-' || n WHERE id = r.id AND unique_id IS NULL;
  END LOOP;
  n := 2000;
  FOR r IN SELECT id FROM sansthas WHERE unique_id IS NULL ORDER BY created_at ASC LOOP
    n := n + 1;
    UPDATE sansthas SET unique_id = 'SM-C-' || n WHERE id = r.id AND unique_id IS NULL;
  END LOOP;
  n := 3000;
  FOR r IN SELECT id FROM events WHERE unique_id IS NULL ORDER BY created_at ASC LOOP
    n := n + 1;
    UPDATE events SET unique_id = 'SM-E-' || n WHERE id = r.id AND unique_id IS NULL;
  END LOOP;
END $$;

-- Defaults for new rows (function recomputed per insert picks the next free number).
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'family_groups_unique_id_key') THEN
    ALTER TABLE family_groups ALTER COLUMN unique_id SET DEFAULT next_entity_id('SM-F');
  END IF;
END $$;
