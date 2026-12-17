/*
# Sanstha memberships + categories for SnapManch

1. New Tables
- `sanstha_members` — membership of users in a Sanstha (community).
  - `sanstha_id` (uuid, not null, references sansthas, cascade on delete)
  - `user_id` (uuid, not null, defaults to authenticated user, cascade on user delete)
  - `created_at` (timestamptz)
  - composite primary key (sanstha_id, user_id) — a user can join a Sanstha once.

2. Modified Tables
- `sansthas`: adds a nullable `category` text column (default 'General') so
  creators can tag what kind of community it is. Existing rows are untouched.

3. Security
- RLS enabled on `sanstha_members`.
- SELECT: open to all authenticated users (member counts and member lists
  are shown on Sanstha pages).
- INSERT: only for yourself (user_id = auth.uid(), also enforced by the
  column default).
- DELETE: only your own membership row (leave a Sanstha).
- Grants: SELECT, INSERT, DELETE to `authenticated`.

4. Notes
- Verified existing policies remain correct: `stories` SELECT lets all
  authenticated users read every active story (expires_at > now()), and
  `follows` SELECT lets all authenticated users read the graph while
  INSERT/DELETE stay scoped to the caller's own edges.
- Idempotent: IF NOT EXISTS / DROP POLICY IF EXISTS throughout.
*/

ALTER TABLE sansthas ADD COLUMN IF NOT EXISTS category text DEFAULT 'General';

CREATE TABLE IF NOT EXISTS sanstha_members (
  sanstha_id uuid NOT NULL REFERENCES sansthas(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  PRIMARY KEY (sanstha_id, user_id)
);

CREATE INDEX IF NOT EXISTS sanstha_members_user_idx ON sanstha_members (user_id);
CREATE INDEX IF NOT EXISTS sanstha_members_sanstha_idx ON sanstha_members (sanstha_id);

ALTER TABLE sanstha_members ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, DELETE ON sanstha_members TO authenticated;

DROP POLICY IF EXISTS "members_select" ON sanstha_members;
CREATE POLICY "members_select" ON sanstha_members FOR SELECT
TO authenticated USING (true);

DROP POLICY IF EXISTS "members_insert_own" ON sanstha_members;
CREATE POLICY "members_insert_own" ON sanstha_members FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "members_delete_own" ON sanstha_members;
CREATE POLICY "members_delete_own" ON sanstha_members FOR DELETE
TO authenticated USING (auth.uid() = user_id);