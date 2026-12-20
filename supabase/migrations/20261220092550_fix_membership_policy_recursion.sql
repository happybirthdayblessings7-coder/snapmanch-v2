/*
# Fix infinite recursion in family_group_members policies

1. Problem
- The `fgm_select` policy on `family_group_members` queried
  `family_group_members` again inside its own EXISTS, which Postgres
  rejects with 42P17 "infinite recursion detected in policy".

2. Fix
- Two SECURITY DEFINER helper functions that bypass RLS (they run as
  the owner) so policies can test membership without re-evaluating the
  table's own policies:
  - `fg_membership(gid uuid, uid uuid, min_role text, need_approved bool)`
    → true when `uid` has at least `min_role` in family group `gid`
      (and is approved when `need_approved`).
  - `sm_membership(sid uuid, uid uuid, min_role text, need_approved bool)`
    → same for community (`sanstha_members`) rows.
- All `family_group_members`, `sanstha_members`, `family_groups`,
  `sansthas` and `posts` policies rewritten to use them.

3. Security
- Functions are SECURITY DEFINER with locked `search_path`, revoked
  from PUBLIC/anon, granted EXECUTE to `authenticated` only.
- Role ranking: admin > moderator > editor > member.

4. Notes
- Pure policy rewrite; no schema or data changes.
*/

CREATE OR REPLACE FUNCTION public.fg_membership(gid uuid, uid uuid, min_role text, need_approved boolean)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM family_group_members m
    WHERE m.group_id = gid
      AND m.user_id = uid
      AND (NOT need_approved OR m.status = 'approved')
      AND CASE min_role
            WHEN 'admin' THEN m.role = 'admin'
            WHEN 'moderator' THEN m.role IN ('admin','moderator')
            WHEN 'editor' THEN m.role IN ('admin','moderator','editor')
            ELSE m.role IN ('admin','moderator','editor','member')
          END
  )
$$;

CREATE OR REPLACE FUNCTION public.sm_membership(sid uuid, uid uuid, min_role text, need_approved boolean)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM sanstha_members m
    WHERE m.sanstha_id = sid
      AND m.user_id = uid
      AND (NOT need_approved OR m.status = 'approved')
      AND CASE min_role
            WHEN 'admin' THEN m.role = 'admin'
            WHEN 'moderator' THEN m.role IN ('admin','moderator')
            WHEN 'editor' THEN m.role IN ('admin','moderator','editor')
            ELSE m.role IN ('admin','moderator','editor','member')
          END
  )
$$;

REVOKE EXECUTE ON FUNCTION public.fg_membership(uuid, uuid, text, boolean) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.sm_membership(uuid, uuid, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.fg_membership(uuid, uuid, text, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.sm_membership(uuid, uuid, text, boolean) TO authenticated;

-- ===== family_group_members: non-recursive policies =====
DROP POLICY IF EXISTS "fgm_select" ON family_group_members;
CREATE POLICY "fgm_select" ON family_group_members FOR SELECT
TO authenticated USING (
  user_id = auth.uid()
  OR public.fg_membership(group_id, auth.uid(), 'member', true)
);

DROP POLICY IF EXISTS "fgm_insert_own" ON family_group_members;
CREATE POLICY "fgm_insert_own" ON family_group_members FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "fgm_update" ON family_group_members;
CREATE POLICY "fgm_update" ON family_group_members FOR UPDATE
TO authenticated
USING (
  user_id = auth.uid()
  OR public.fg_membership(group_id, auth.uid(), 'moderator', true)
)
WITH CHECK (true);

DROP POLICY IF EXISTS "fgm_delete" ON family_group_members;
CREATE POLICY "fgm_delete" ON family_group_members FOR DELETE
TO authenticated
USING (
  user_id = auth.uid()
  OR public.fg_membership(group_id, auth.uid(), 'admin', true)
);

-- ===== family_groups =====
DROP POLICY IF EXISTS "family_groups_select" ON family_groups;
CREATE POLICY "family_groups_select" ON family_groups FOR SELECT
TO authenticated USING (
  created_by = auth.uid()
  OR public.fg_membership(id, auth.uid(), 'member', false)
);

-- ===== sanstha_members: non-recursive policies =====
DROP POLICY IF EXISTS "members_select" ON sanstha_members;
CREATE POLICY "members_select" ON sanstha_members FOR SELECT
TO authenticated USING (
  user_id = auth.uid()
  OR public.sm_membership(sanstha_id, auth.uid(), 'member', true)
);

DROP POLICY IF EXISTS "members_update" ON sanstha_members;
CREATE POLICY "members_update" ON sanstha_members FOR UPDATE
TO authenticated
USING (
  user_id = auth.uid()
  OR public.sm_membership(sanstha_id, auth.uid(), 'moderator', true)
)
WITH CHECK (true);

DROP POLICY IF EXISTS "members_delete_own" ON sanstha_members;
CREATE POLICY "members_delete_own" ON sanstha_members FOR DELETE
TO authenticated
USING (
  user_id = auth.uid()
  OR public.sm_membership(sanstha_id, auth.uid(), 'admin', true)
);

-- ===== sansthas visibility =====
DROP POLICY IF EXISTS "sansthas_select" ON sansthas;
CREATE POLICY "sansthas_select" ON sansthas FOR SELECT
TO authenticated USING (
  is_private = false
  OR created_by = auth.uid()
  OR public.sm_membership(id, auth.uid(), 'member', true)
);

-- ===== posts visibility =====
DROP POLICY IF EXISTS "posts_select" ON posts;
CREATE POLICY "posts_select" ON posts FOR SELECT
TO authenticated USING (
  (scheduled_at IS NULL OR scheduled_at <= now() OR user_id = auth.uid())
  AND (
    visibility <> 'family'
    OR user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM family_members fm
      WHERE (fm.owner_id = posts.user_id AND fm.member_id = auth.uid())
         OR (fm.owner_id = auth.uid() AND fm.member_id = posts.user_id)
    )
    OR (
      family_id IS NOT NULL
      AND public.fg_membership(family_id, auth.uid(), 'member', true)
    )
  )
);
