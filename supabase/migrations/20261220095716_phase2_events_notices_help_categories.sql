/*
# Phase 2: Event Albums, Notice Board, Help Categories

1. New Tables
- `events` — Event Albums shareable by short code.
  - `id` (uuid, primary key, default gen_random_uuid())
  - `name` (text, not null) — event/album name
  - `event_code` (text, not null, unique) — 6-char shareable code used in QR links (?event=CODE)
  - `event_date` (date, nullable) — optional event date
  - `created_by` (uuid, not null, default auth.uid(), references auth.users ON DELETE CASCADE)
  - `created_at` (timestamptz, default now())

2. Modified Tables
- `posts`: adds `event_code` (text, nullable) — links a post to an Event Album by code;
  adds `is_notice` (boolean, not null, default false) — marks a post as an Official Notice
  pinned in the community Notice Board.
- `help_requests`: adds `category` (text, not null, default 'general',
  CHECK IN ('general','blood','lost','urgent')) — powers the Blood Donor / Lost & Found /
  Urgent Help filter chips.

3. Security
- Enable RLS on `events`.
- Grant SELECT/INSERT/UPDATE/DELETE on `events` to `authenticated` (app is sign-in only).
- Policies: any authenticated user can read events (albums are shared via link/QR);
  inserts are owner-checked (`created_by = auth.uid()`); updates/deletes owner-only.
- Indexes on `posts.event_code`, `posts.is_notice`, `help_requests.category`,
  `events.event_code` (unique index).
- No changes to existing policies; new columns are covered by existing row-level policies.
- `posts.event_code` has no foreign key so album posts keep working if an event row is
  never deleted; events are never cascaded away from posts.
*/

CREATE TABLE IF NOT EXISTS events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  event_code text NOT NULL UNIQUE,
  event_date date,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE events ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON events TO authenticated;

DROP POLICY IF EXISTS "events_select_authenticated" ON events;
CREATE POLICY "events_select_authenticated"
ON events FOR SELECT
TO authenticated
USING (true);

DROP POLICY IF EXISTS "events_insert_own" ON events;
CREATE POLICY "events_insert_own"
ON events FOR INSERT
TO authenticated
WITH CHECK (created_by = auth.uid());

DROP POLICY IF EXISTS "events_update_own" ON events;
CREATE POLICY "events_update_own"
ON events FOR UPDATE
TO authenticated
USING (created_by = auth.uid())
WITH CHECK (created_by = auth.uid());

DROP POLICY IF EXISTS "events_delete_own" ON events;
CREATE POLICY "events_delete_own"
ON events FOR DELETE
TO authenticated
USING (created_by = auth.uid());

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'posts' AND column_name = 'event_code') THEN
    ALTER TABLE posts ADD COLUMN event_code text;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'posts' AND column_name = 'is_notice') THEN
    ALTER TABLE posts ADD COLUMN is_notice boolean NOT NULL DEFAULT false;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'help_requests' AND column_name = 'category') THEN
    ALTER TABLE help_requests ADD COLUMN category text NOT NULL DEFAULT 'general'
      CHECK (category IN ('general','blood','lost','urgent'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_posts_event_code ON posts (event_code) WHERE event_code IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_posts_is_notice ON posts (sanstha_id, is_notice) WHERE is_notice = true;
CREATE INDEX IF NOT EXISTS idx_help_requests_category ON help_requests (category);
