/*
# Family Circle, Time Capsules, Moods, Notifications & Help Upgrades

1. Purpose
- Adds the Family-Only private circle, Digital Time Capsule (unlock dates),
  mood tags, in-app notifications, Local Help responses ("I helped") with a
  Verified Helper badge, urgency flags on help requests, and city on profiles.

2. Modified Tables
- `profiles`: adds nullable `city` text column.
- `posts`: adds `visibility` text (NOT NULL, default 'public'; values
  'public' | 'family'), nullable `mood` text (a mood key), and nullable
  `unlock_at` timestamptz (Time Capsule reveal date).
- `help_requests`: adds `urgent` boolean (NOT NULL, default false).

3. New Tables
- `family_members` — approved family links created by the circle owner.
  - `owner_id` (uuid, default auth.uid(), cascade), `member_id` (uuid, cascade),
    `created_at`; UNIQUE (owner_id, member_id); CHECK owner <> member.
- `notifications` — in-app notification rows.
  - `user_id` (recipient, cascade), `actor_id` (who did it, cascade), `kind`
    (like/comment/follow/family/help), nullable `post_id` (cascade), `body`,
    `read` boolean, `created_at`.
- `help_responses` — "I helped" marks on a help request.
  - PK (help_request_id, user_id), cascade deletes.

4. Security
- RLS enabled on all three new tables.
- `family_members`: members/owners can read their own edges; only the owner
  can add; owner or the member themself can remove.
- `notifications`: recipient reads/marks-read own rows; any authenticated user
  may insert a notification as themself (actor) for someone else.
- `help_responses`: all authenticated users read (drives the Verified Helper
  badge); inserts/deletes are self-scoped.
- `posts` SELECT policy tightened: family-only posts are visible only to the
  author and to users with a family link in either direction. Public posts
  unchanged.
- New SECURITY DEFINER RPCs `hidden_post_ids()` / `hidden_help_request_ids()`
  return only the ids reported 3+ times (ids, never report details), so the
  client can auto-hide flagged spam without gaining read access to reports.
  EXECUTE revoked from PUBLIC/anon, granted to authenticated.
- `delete_user_account()` updated to also remove the caller's family links,
  notifications, and help responses before deleting the auth user.

5. Notes
- Idempotent: IF NOT EXISTS / ADD COLUMN IF NOT EXISTS / DROP POLICY IF EXISTS.
- No existing rows are modified; new columns use safe defaults.
*/

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS city text DEFAULT '';
ALTER TABLE posts ADD COLUMN IF NOT EXISTS visibility text NOT NULL DEFAULT 'public';
ALTER TABLE posts ADD COLUMN IF NOT EXISTS mood text;
ALTER TABLE posts ADD COLUMN IF NOT EXISTS unlock_at timestamptz;
ALTER TABLE help_requests ADD COLUMN IF NOT EXISTS urgent boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS family_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  UNIQUE (owner_id, member_id),
  CONSTRAINT family_no_self CHECK (owner_id <> member_id)
);

CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL,
  post_id uuid REFERENCES posts(id) ON DELETE CASCADE,
  body text,
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS help_responses (
  help_request_id uuid NOT NULL REFERENCES help_requests(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  PRIMARY KEY (help_request_id, user_id)
);

CREATE INDEX IF NOT EXISTS family_members_member_idx ON family_members (member_id);
CREATE INDEX IF NOT EXISTS family_members_owner_idx ON family_members (owner_id);
CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications (user_id);
CREATE INDEX IF NOT EXISTS help_responses_user_idx ON help_responses (user_id);

ALTER TABLE family_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE help_responses ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, DELETE ON family_members TO authenticated;
GRANT SELECT, INSERT, UPDATE ON notifications TO authenticated;
GRANT SELECT, INSERT, DELETE ON help_responses TO authenticated;

DROP POLICY IF EXISTS "family_select_own_edges" ON family_members;
CREATE POLICY "family_select_own_edges" ON family_members FOR SELECT
TO authenticated USING (auth.uid() = owner_id OR auth.uid() = member_id);

DROP POLICY IF EXISTS "family_insert_owner" ON family_members;
CREATE POLICY "family_insert_owner" ON family_members FOR INSERT
TO authenticated WITH CHECK (auth.uid() = owner_id AND auth.uid() <> member_id);

DROP POLICY IF EXISTS "family_delete_owner_or_self" ON family_members;
CREATE POLICY "family_delete_owner_or_self" ON family_members FOR DELETE
TO authenticated USING (auth.uid() = owner_id OR auth.uid() = member_id);

DROP POLICY IF EXISTS "notifications_select_recipient" ON notifications;
CREATE POLICY "notifications_select_recipient" ON notifications FOR SELECT
TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "notifications_insert_actor" ON notifications;
CREATE POLICY "notifications_insert_actor" ON notifications FOR INSERT
TO authenticated WITH CHECK (auth.uid() = actor_id AND user_id <> actor_id);

DROP POLICY IF EXISTS "notifications_update_recipient" ON notifications;
CREATE POLICY "notifications_update_recipient" ON notifications FOR UPDATE
TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "help_responses_select" ON help_responses;
CREATE POLICY "help_responses_select" ON help_responses FOR SELECT
TO authenticated USING (true);

DROP POLICY IF EXISTS "help_responses_insert_own" ON help_responses;
CREATE POLICY "help_responses_insert_own" ON help_responses FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "help_responses_delete_own" ON help_responses;
CREATE POLICY "help_responses_delete_own" ON help_responses FOR DELETE
TO authenticated USING (auth.uid() = user_id);

-- Family-only posts: author + mutually linked family members only.
DROP POLICY IF EXISTS "posts_select" ON posts;
CREATE POLICY "posts_select" ON posts FOR SELECT
TO authenticated USING (
  visibility <> 'family' OR user_id = auth.uid() OR EXISTS (
    SELECT 1 FROM family_members fm
    WHERE (fm.owner_id = posts.user_id AND fm.member_id = auth.uid())
       OR (fm.owner_id = auth.uid() AND fm.member_id = posts.user_id)
  )
);

CREATE OR REPLACE FUNCTION public.hidden_post_ids()
RETURNS SETOF uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT post_id FROM reports
  WHERE post_id IS NOT NULL
  GROUP BY post_id
  HAVING count(*) >= 3;
$$;

CREATE OR REPLACE FUNCTION public.hidden_help_request_ids()
RETURNS SETOF uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT help_request_id FROM reports
  WHERE help_request_id IS NOT NULL
  GROUP BY help_request_id
  HAVING count(*) >= 3;
$$;

REVOKE EXECUTE ON FUNCTION public.hidden_post_ids() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.hidden_help_request_ids() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.hidden_post_ids() TO authenticated;
GRANT EXECUTE ON FUNCTION public.hidden_help_request_ids() TO authenticated;

CREATE OR REPLACE FUNCTION public.delete_user_account()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target uuid := auth.uid();
BEGIN
  IF target IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  DELETE FROM public.stories WHERE user_id = target;
  DELETE FROM public.post_likes WHERE user_id = target;
  DELETE FROM public.comments WHERE user_id = target;
  DELETE FROM public.posts WHERE user_id = target;
  DELETE FROM public.sansthas WHERE created_by = target;
  DELETE FROM public.follows WHERE follower_id = target OR following_id = target;
  DELETE FROM public.help_requests WHERE user_id = target;
  DELETE FROM public.help_responses WHERE user_id = target;
  DELETE FROM public.family_members WHERE owner_id = target OR member_id = target;
  DELETE FROM public.notifications WHERE user_id = target OR actor_id = target;
  DELETE FROM public.profiles WHERE id = target;

  -- Cascades any remaining references to this user.
  DELETE FROM auth.users WHERE id = target;
END;
$$;
