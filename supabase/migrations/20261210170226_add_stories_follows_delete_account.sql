/*
# Stories, Follows, and Delete Account for SnapManch

1. New Tables
- `stories` — 24-hour photo stories.
  - `id` (uuid, primary key)
  - `user_id` (uuid, not null, defaults to authenticated user, cascade on user delete)
  - `image_url` (text, not null) — stored in the existing public `posts` bucket
  - `caption` (text)
  - `created_at` (timestamptz, default now)
  - `expires_at` (timestamptz, not null, default now() + 24 hours)
- `follows` — follow graph (one row per follow edge).
  - `follower_id` (uuid, not null, defaults to authenticated user)
  - `following_id` (uuid, not null, the user being followed)
  - `created_at` (timestamptz)
  - composite primary key (follower_id, following_id); a CHECK prevents
    following yourself.

2. Security
- RLS enabled on both tables.
- Stories: SELECT only for active stories (expires_at > now()) so expired
  stories disappear for everyone; INSERT/DELETE only for the story's owner.
- Follows: SELECT open to authenticated users (needed to show follower /
  following counts on profiles); INSERT/DELETE only where the current user
  is the follower (you control only who YOU follow).
- Grants: SELECT/INSERT/DELETE to `authenticated` on both tables, matching
  the app's sign-in model.
- Indexes: stories(expires_at), stories(user_id), follows(following_id),
  follows(follower_id) for fast counts and lookups.

3. New Functions
- `delete_user_account()` (SECURITY DEFINER): permanently deletes the calling
  user's stories, likes, comments, posts, sansthas, profile, and finally the
  `auth.users` row (which cascades any remaining references). EXECUTE is
  revoked from PUBLIC and anon and granted to `authenticated` only, so a
  signed-in user can delete ONLY their own account (it operates on
  auth.uid(), never on an argument).

4. Notes
- Story images reuse the existing public storage bucket `posts`, whose
  policies already let each signed-in user upload/delete inside their own
  `<user-id>/` folder.
- No destructive schema changes; safe to re-run (IF NOT EXISTS / DROP POLICY
  IF EXISTS / CREATE OR REPLACE).
*/

CREATE TABLE IF NOT EXISTS stories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  image_url text NOT NULL,
  caption text DEFAULT '',
  created_at timestamptz DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '24 hours'
);

CREATE TABLE IF NOT EXISTS follows (
  follower_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  following_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  PRIMARY KEY (follower_id, following_id),
  CONSTRAINT follows_no_self CHECK (follower_id <> following_id)
);

CREATE INDEX IF NOT EXISTS stories_expires_idx ON stories (expires_at);
CREATE INDEX IF NOT EXISTS stories_user_idx ON stories (user_id);
CREATE INDEX IF NOT EXISTS follows_following_idx ON follows (following_id);
CREATE INDEX IF NOT EXISTS follows_follower_idx ON follows (follower_id);

ALTER TABLE stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE follows ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, DELETE ON stories TO authenticated;
GRANT SELECT, INSERT, DELETE ON follows TO authenticated;

-- Stories: visible only while active; owners manage their own.
DROP POLICY IF EXISTS "stories_select_active" ON stories;
CREATE POLICY "stories_select_active" ON stories FOR SELECT
TO authenticated USING (expires_at > now());

DROP POLICY IF EXISTS "stories_insert_own" ON stories;
CREATE POLICY "stories_insert_own" ON stories FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "stories_delete_own" ON stories;
CREATE POLICY "stories_delete_own" ON stories FOR DELETE
TO authenticated USING (auth.uid() = user_id);

-- Follows: anyone signed in can read the graph; you only touch your own edges.
DROP POLICY IF EXISTS "follows_select" ON follows;
CREATE POLICY "follows_select" ON follows FOR SELECT
TO authenticated USING (true);

DROP POLICY IF EXISTS "follows_insert_own" ON follows;
CREATE POLICY "follows_insert_own" ON follows FOR INSERT
TO authenticated WITH CHECK (auth.uid() = follower_id);

DROP POLICY IF EXISTS "follows_delete_own" ON follows;
CREATE POLICY "follows_delete_own" ON follows FOR DELETE
TO authenticated USING (auth.uid() = follower_id);

-- Permanent self-service account deletion.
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
  DELETE FROM public.profiles WHERE id = target;

  -- Cascades any remaining references to this user.
  DELETE FROM auth.users WHERE id = target;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.delete_user_account() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_user_account() TO authenticated;