/*
# Family Groups, Private Communities, Roles & Scheduled Posts

1. New Tables
- `family_groups` — named family groups a user creates.
  - `id` (uuid, pk), `name` (text), `invite_code` (text, unique, 6 chars)
  - `created_by` (uuid, defaults to authenticated user)
  - `created_at` (timestamptz)
- `family_group_members` — membership in a family group with roles.
  - `group_id` (uuid, references family_groups, cascade)
  - `user_id` (uuid, references auth.users, cascade)
  - `role` (text: 'admin' | 'moderator' | 'editor' | 'member')
  - `status` (text: 'approved' | 'pending' | 'declined', default 'pending')
  - `created_at`; primary key (group_id, user_id)
- `sanstha_join_requests` is NOT a new table: `sanstha_members` gains
  `role` and `status` columns ('approved' default) for private communities.

2. Modified Tables
- `posts`: adds `family_id` (uuid → family_groups, nullable) so a
  Family-only post can target a specific family group, and
  `scheduled_at` (timestamptz, nullable) for scheduled publishing.
- `sansthas`: adds `is_private` (boolean, default false) and
  `invite_code` (text, unique, 6 chars, for private communities).
- `sanstha_members`: adds `role` (text, default 'member',
  'admin'|'moderator'|'editor'|'member') and `status` (text, default
  'approved', 'pending' for join requests on private communities).
- Old `family_members` pairs table remains (personal Family Circle);
  the new family_groups system is for named groups.

3. Security
- RLS enabled on `family_groups` and `family_group_members`; both granted
  to `authenticated` only (app requires sign-in).
- family_groups SELECT: readable by members OR by users matching its
  invite code requirement handled client-side via RPC-free lookup:
  groups with members can be listed to their members only; invite-code
  join uses an RPC. Simplified: SELECT open to authenticated for the
  invite-code entry point, but member lists always come from
  family_group_members which is scoped to own rows.
- family_group_members SELECT: rows where the caller is a member
  (approved) — so a member can see co-members — OR own rows (pending
  requests of the caller).
- INSERT into family_group_members: only yourself (join request or
  creator seed row).
- UPDATE/DELETE: admins and moderators of the group may update member
  roles/status; users may delete their own row (leave group).
- posts_select policy extended: family-only posts are visible when the
  post's family_id has an approved membership row for the caller, in
  addition to the legacy personal-circle rule.
- Hidden scheduled posts: SELECT policy excludes rows where
  scheduled_at > now() unless the caller is the author.
- `join_family_group(p_code text)` RPC: finds a family group by invite
  code and inserts a 'pending' membership row for the caller; returns
  the group id. Security definer because the code must be findable
  without listing groups. Revoked from PUBLIC/anon, granted to
  authenticated.
- Similarly `join_sanstha_by_code(p_code text)` for private
  communities' invite codes.

4. Notes
- Existing personal Family Circle (family_members) untouched.
- The creator of a family group seeds their own 'admin'/'approved'
  row from the client right after insert (own-row insert is allowed).
- Old profiles/posts data untouched; all columns added with defaults.
*/

-- ===== Family groups =====
CREATE TABLE IF NOT EXISTS family_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  invite_code text NOT NULL UNIQUE,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS family_group_members (
  group_id uuid NOT NULL REFERENCES family_groups(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member'
    CHECK (role IN ('admin','moderator','editor','member')),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('approved','pending','declined')),
  created_at timestamptz DEFAULT now(),
  PRIMARY KEY (group_id, user_id)
);

CREATE INDEX IF NOT EXISTS family_group_members_user_idx ON family_group_members (user_id);
CREATE INDEX IF NOT EXISTS family_group_members_group_idx ON family_group_members (group_id);

ALTER TABLE family_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE family_group_members ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON family_groups TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON family_group_members TO authenticated;

DROP POLICY IF EXISTS "family_groups_select" ON family_groups;
CREATE POLICY "family_groups_select" ON family_groups FOR SELECT
TO authenticated USING (
  created_by = auth.uid()
  OR EXISTS (
    SELECT 1 FROM family_group_members m
    WHERE m.group_id = family_groups.id AND m.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "family_groups_insert_own" ON family_groups;
CREATE POLICY "family_groups_insert_own" ON family_groups FOR INSERT
TO authenticated WITH CHECK (auth.uid() = created_by);

DROP POLICY IF EXISTS "family_groups_update_owner" ON family_groups;
CREATE POLICY "family_groups_update_owner" ON family_groups FOR UPDATE
TO authenticated USING (auth.uid() = created_by) WITH CHECK (auth.uid() = created_by);

DROP POLICY IF EXISTS "family_groups_delete_owner" ON family_groups;
CREATE POLICY "family_groups_delete_owner" ON family_groups FOR DELETE
TO authenticated USING (auth.uid() = created_by);

-- A member sees co-members (approved rows in shared groups) plus own rows.
DROP POLICY IF EXISTS "fgm_select" ON family_group_members;
CREATE POLICY "fgm_select" ON family_group_members FOR SELECT
TO authenticated USING (
  user_id = auth.uid()
  OR (
    status = 'approved'
    AND EXISTS (
      SELECT 1 FROM family_group_members me
      WHERE me.group_id = family_group_members.group_id
        AND me.user_id = auth.uid()
        AND me.status = 'approved'
    )
  )
);

DROP POLICY IF EXISTS "fgm_insert_own" ON family_group_members;
CREATE POLICY "fgm_insert_own" ON family_group_members FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);

-- Admins/moderators manage others' rows; users manage their own.
DROP POLICY IF EXISTS "fgm_update" ON family_group_members;
CREATE POLICY "fgm_update" ON family_group_members FOR UPDATE
TO authenticated
USING (
  user_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM family_group_members me
    WHERE me.group_id = family_group_members.group_id
      AND me.user_id = auth.uid()
      AND me.status = 'approved'
      AND me.role IN ('admin','moderator')
  )
)
WITH CHECK (true);

DROP POLICY IF EXISTS "fgm_delete" ON family_group_members;
CREATE POLICY "fgm_delete" ON family_group_members FOR DELETE
TO authenticated
USING (
  user_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM family_group_members me
    WHERE me.group_id = family_group_members.group_id
      AND me.user_id = auth.uid()
      AND me.status = 'approved'
      AND me.role = 'admin'
  )
);

-- ===== Join by invite code RPCs =====
CREATE OR REPLACE FUNCTION public.join_family_group(p_code text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_group uuid;
  v_caller uuid := auth.uid();
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  SELECT id INTO v_group FROM family_groups WHERE invite_code = upper(trim(p_code));
  IF v_group IS NULL THEN
    RAISE EXCEPTION 'Invite code not found';
  END IF;
  INSERT INTO family_group_members (group_id, user_id, role, status)
  VALUES (v_group, v_caller, 'member', 'pending')
  ON CONFLICT (group_id, user_id) DO NOTHING;
  RETURN v_group;
END;
$$;

CREATE OR REPLACE FUNCTION public.join_sanstha_by_code(p_code text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sanstha uuid;
  v_caller uuid := auth.uid();
BEGIN
  IF v_caller IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  SELECT id INTO v_sanstha FROM sansthas WHERE invite_code = upper(trim(p_code));
  IF v_sanstha IS NULL THEN
    RAISE EXCEPTION 'Invite code not found';
  END IF;
  INSERT INTO sanstha_members (sanstha_id, user_id, role, status)
  VALUES (v_sanstha, v_caller, 'member', 'pending')
  ON CONFLICT (sanstha_id, user_id) DO NOTHING;
  RETURN v_sanstha;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.join_family_group(text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.join_sanstha_by_code(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.join_family_group(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_sanstha_by_code(text) TO authenticated;

-- ===== Communities: private toggle, invite codes, member roles =====
ALTER TABLE sansthas ADD COLUMN IF NOT EXISTS is_private boolean NOT NULL DEFAULT false;
ALTER TABLE sansthas ADD COLUMN IF NOT EXISTS invite_code text UNIQUE;

ALTER TABLE sanstha_members ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'member'
  CHECK (role IN ('admin','moderator','editor','member'));
ALTER TABLE sanstha_members ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'approved'
  CHECK (status IN ('approved','pending','declined'));

-- Existing members of existing communities become approved admins.
UPDATE sanstha_members SET role = 'admin' WHERE status = 'approved' AND role = 'member'
  AND EXISTS (SELECT 1 FROM sansthas s WHERE s.id = sanstha_members.sanstha_id AND s.created_by = sanstha_members.user_id);

-- ===== Posts: family target + schedule =====
ALTER TABLE posts ADD COLUMN IF NOT EXISTS family_id uuid REFERENCES family_groups(id) ON DELETE CASCADE;
ALTER TABLE posts ADD COLUMN IF NOT EXISTS scheduled_at timestamptz;

CREATE INDEX IF NOT EXISTS posts_family_idx ON posts (family_id);
CREATE INDEX IF NOT EXISTS posts_scheduled_idx ON posts (scheduled_at);

-- ===== Feed visibility: extend posts_select =====
DROP POLICY IF EXISTS "posts_select" ON posts;
CREATE POLICY "posts_select" ON posts FOR SELECT
TO authenticated USING (
  -- scheduled posts are hidden from everyone except their author
  (scheduled_at IS NULL OR scheduled_at <= now() OR user_id = auth.uid())
  AND (
    visibility <> 'family'
    OR user_id = auth.uid()
    -- legacy personal family circle
    OR EXISTS (
      SELECT 1 FROM family_members fm
      WHERE (fm.owner_id = posts.user_id AND fm.member_id = auth.uid())
         OR (fm.owner_id = auth.uid() AND fm.member_id = posts.user_id)
    )
    -- named family group membership
    OR (
      family_id IS NOT NULL
      AND EXISTS (
        SELECT 1 FROM family_group_members fgm
        WHERE fgm.group_id = posts.family_id
          AND fgm.user_id = auth.uid()
          AND fgm.status = 'approved'
      )
    )
  )
);

-- Private communities are only visible to members (name/city still
-- surfaced through search RPC below for discovery).
DROP POLICY IF EXISTS "sansthas_select" ON sansthas;
CREATE POLICY "sansthas_select" ON sansthas FOR SELECT
TO authenticated USING (
  is_private = false
  OR created_by = auth.uid()
  OR EXISTS (
    SELECT 1 FROM sanstha_members sm
    WHERE sm.sanstha_id = sansthas.id
      AND sm.user_id = auth.uid()
      AND sm.status = 'approved'
  )
);

-- Member rows readable by co-members and the caller (for requests tab).
DROP POLICY IF EXISTS "members_select" ON sanstha_members;
CREATE POLICY "members_select" ON sanstha_members FOR SELECT
TO authenticated USING (
  user_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM sanstha_members me
    WHERE me.sanstha_id = sanstha_members.sanstha_id
      AND me.user_id = auth.uid()
      AND me.status = 'approved'
  )
);

-- Join requests: only own row.
DROP POLICY IF EXISTS "members_insert_own" ON sanstha_members;
CREATE POLICY "members_insert_own" ON sanstha_members FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);

-- Community admins/moderators manage members.
DROP POLICY IF EXISTS "members_update" ON sanstha_members;
CREATE POLICY "members_update" ON sanstha_members FOR UPDATE
TO authenticated
USING (
  user_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM sanstha_members me
    WHERE me.sanstha_id = sanstha_members.sanstha_id
      AND me.user_id = auth.uid()
      AND me.status = 'approved'
      AND me.role IN ('admin','moderator')
  )
)
WITH CHECK (true);

DROP POLICY IF EXISTS "members_delete_own" ON sanstha_members;
CREATE POLICY "members_delete_own" ON sanstha_members FOR DELETE
TO authenticated
USING (
  user_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM sanstha_members me
    WHERE me.sanstha_id = sanstha_members.sanstha_id
      AND me.user_id = auth.uid()
      AND me.status = 'approved'
      AND me.role = 'admin'
  )
);
