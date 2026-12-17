/*
# Local Help, reports, and city on communities

1. Purpose
- Adds the "Local Help" feature (city-based help requests), a moderation
  foundation (reports), and an optional city/location on communities
  (Sansthas).

2. New Tables
- `help_requests` — city-based help requests for the Local Help tab.
  - `id` (uuid, primary key)
  - `user_id` (uuid, not null, defaults to authenticated user, cascade on user delete)
  - `title` (text, not null) — short summary of the request
  - `description` (text, not null) — details of what is needed
  - `city` (text, not null) — city name used for filtering
  - `contact_note` (text, nullable) — how to reach the requester
  - `status` (text, not null, default 'open') — 'open' or 'closed'
  - `created_at` (timestamptz, default now)
- `reports` — user reports on posts or help requests for moderation.
  - `id` (uuid, primary key)
  - `reporter_id` (uuid, not null, defaults to authenticated user, cascade on user delete)
  - `target_type` (text, not null) — 'post' or 'help_request'
  - `post_id` (uuid, nullable, references posts, cascade on delete)
  - `help_request_id` (uuid, nullable, references help_requests, cascade on delete)
  - `reason` (text, not null) — spam / harassment / inappropriate / other
  - `details` (text, nullable) — free-form extra context
  - `created_at` (timestamptz, default now)
  - CHECK: exactly one of post_id / help_request_id is set, and target_type
    matches which one is set.

3. Modified Tables
- `sansthas`: adds a nullable `city` text column so creators can optionally
  tag where the community is based. Existing rows are untouched.

4. Security
- RLS enabled on `help_requests` and `reports`.
- `help_requests`: all authenticated users can read (browsing local help is
  the point); inserts and deletes are owner-scoped (you can delete your own
  request); updates are owner-scoped so a requester can close/reopen their
  own request.
- `reports`: inserts are authenticated but never tied to a readable policy —
  a reporter writes a report and nobody (not even the reporter) can read
  reports back through the client, which keeps reports tamper-resistant.
  Deletes/updates: none (moderation is a future admin concern).
- Grants: SELECT/INSERT/UPDATE/DELETE on `help_requests` and INSERT on
  `reports` to `authenticated`.
- Indexes: help_requests(city), help_requests(user_id), reports(post_id),
  reports(help_request_id) for fast lookups.

5. Notes
- Idempotent: IF NOT EXISTS / DROP POLICY IF EXISTS throughout.
- The `city` column addition is additive; no existing data changes.
*/

ALTER TABLE sansthas ADD COLUMN IF NOT EXISTS city text DEFAULT '';

CREATE TABLE IF NOT EXISTS help_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL,
  city text NOT NULL,
  contact_note text,
  status text NOT NULL DEFAULT 'open',
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  target_type text NOT NULL,
  post_id uuid REFERENCES posts(id) ON DELETE CASCADE,
  help_request_id uuid REFERENCES help_requests(id) ON DELETE CASCADE,
  reason text NOT NULL,
  details text,
  created_at timestamptz DEFAULT now(),
  CONSTRAINT reports_target_shape CHECK (
    (target_type = 'post' AND post_id IS NOT NULL AND help_request_id IS NULL)
    OR
    (target_type = 'help_request' AND help_request_id IS NOT NULL AND post_id IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS help_requests_city_idx ON help_requests (city);
CREATE INDEX IF NOT EXISTS help_requests_user_idx ON help_requests (user_id);
CREATE INDEX IF NOT EXISTS reports_post_idx ON reports (post_id);
CREATE INDEX IF NOT EXISTS reports_help_request_idx ON reports (help_request_id);

ALTER TABLE help_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON help_requests TO authenticated;
GRANT INSERT ON reports TO authenticated;

DROP POLICY IF EXISTS "help_requests_select" ON help_requests;
CREATE POLICY "help_requests_select" ON help_requests FOR SELECT
TO authenticated USING (true);

DROP POLICY IF EXISTS "help_requests_insert_own" ON help_requests;
CREATE POLICY "help_requests_insert_own" ON help_requests FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "help_requests_update_own" ON help_requests;
CREATE POLICY "help_requests_update_own" ON help_requests FOR UPDATE
TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "help_requests_delete_own" ON help_requests;
CREATE POLICY "help_requests_delete_own" ON help_requests FOR DELETE
TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "reports_insert_authenticated" ON reports;
CREATE POLICY "reports_insert_authenticated" ON reports FOR INSERT
TO authenticated WITH CHECK (auth.uid() = reporter_id);
