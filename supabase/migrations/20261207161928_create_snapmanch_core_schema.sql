/*
# SnapManch core schema: profiles, sansthas, posts, likes, comments

1. New Tables
- `profiles` — public user profile, one row per auth user.
  - `id` (uuid, primary key, matches auth.users id)
  - `username` (text, unique, not null)
  - `display_name` (text)
  - `bio` (text)
  - `avatar_color` (text) — used for generated avatar gradient
  - `created_at` (timestamptz)
- `sansthas` — communities/groups users can create for free.
  - `id` (uuid, primary key)
  - `name` (text, unique, not null)
  - `description` (text)
  - `emoji` (text) — small visual marker for the story ring
  - `color` (text) — gradient class for the story ring
  - `created_by` (uuid, references auth.users)
  - `created_at` (timestamptz)
- `posts` — photo posts with caption and optional sanstha tag.
  - `id` (uuid, primary key)
  - `user_id` (uuid, not null, defaults to authenticated user)
  - `image_url` (text, not null)
  - `caption` (text)
  - `sanstha_id` (uuid, nullable, references sansthas)
  - `created_at` (timestamptz)
- `post_likes` — one like per user per post (unique constraint).
  - `post_id` + `user_id` (composite primary key)
  - `created_at` (timestamptz)
- `comments` — comments on posts.
  - `id`, `post_id`, `user_id`, `body` (text), `created_at`
  - `post_id` has ON DELETE CASCADE so comments are removed with their post.

2. Modified Tables
- None. All tables are new.

3. Security
- RLS enabled on all five tables.
- Reads: all signed-in (authenticated) users can read everything — this is a
  social feed, content is intentionally shared across users.
- Writes: owner-scoped. `profiles` rows are locked to their own id;
  posts/comments/likes are locked to `auth.uid() = user_id` with
  `user_id DEFAULT auth.uid()` so client inserts omit it safely.
- Users may update only their own profile; sansthas are created by the
  signed-in user (creator recorded, cannot be edited by others).
- Grants: SELECT/INSERT/UPDATE/DELETE to `authenticated` only — the app
  requires sign-in, so anon is not granted.
- `post_likes` unique constraint prevents duplicate likes; a UNIQUE index on
  lower(username) prevents duplicate usernames case-insensitively.

4. Notes
- No destructive operations; safe to re-run (IF NOT EXISTS / DROP POLICY IF EXISTS).
- Profiles are created by the app right after signUp; a database trigger
  (`handle_new_user`) auto-creates the profile row from the auth metadata so
  sign-up never fails on a missing profile.
*/

CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text NOT NULL UNIQUE,
  display_name text,
  bio text DEFAULT '',
  avatar_color text DEFAULT 'from-pink-500 to-orange-400',
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sansthas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  description text DEFAULT '',
  emoji text DEFAULT '✨',
  color text DEFAULT 'from-pink-500 to-orange-400',
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  image_url text NOT NULL,
  caption text DEFAULT '',
  sanstha_id uuid REFERENCES sansthas(id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS post_likes (
  post_id uuid NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);

CREATE TABLE IF NOT EXISTS comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  body text NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS profiles_username_lower_idx ON profiles (lower(username));

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE sansthas ENABLE ROW LEVEL SECURITY;
ALTER TABLE posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE post_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE comments ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON sansthas TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON posts TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON post_likes TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON comments TO authenticated;
GRANT SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- Profiles: users see all profiles (needed to show post authors) but can
-- only change their own.
DROP POLICY IF EXISTS "profiles_select" ON profiles;
CREATE POLICY "profiles_select" ON profiles FOR SELECT
TO authenticated USING (true);

DROP POLICY IF EXISTS "profiles_insert_own" ON profiles;
CREATE POLICY "profiles_insert_own" ON profiles FOR INSERT
TO authenticated WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON profiles;
CREATE POLICY "profiles_update_own" ON profiles FOR UPDATE
TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_delete_own" ON profiles;
CREATE POLICY "profiles_delete_own" ON profiles FOR DELETE
TO authenticated USING (auth.uid() = id);

-- Sansthas: everyone signed in can read and join the community list;
-- any signed-in user can create one (free), only the creator can edit/delete.
DROP POLICY IF EXISTS "sansthas_select" ON sansthas;
CREATE POLICY "sansthas_select" ON sansthas FOR SELECT
TO authenticated USING (true);

DROP POLICY IF EXISTS "sansthas_insert" ON sansthas;
CREATE POLICY "sansthas_insert" ON sansthas FOR INSERT
TO authenticated WITH CHECK (auth.uid() = created_by OR created_by IS NULL);

DROP POLICY IF EXISTS "sansthas_update_own" ON sansthas;
CREATE POLICY "sansthas_update_own" ON sansthas FOR UPDATE
TO authenticated USING (auth.uid() = created_by) WITH CHECK (auth.uid() = created_by);

DROP POLICY IF EXISTS "sansthas_delete_own" ON sansthas;
CREATE POLICY "sansthas_delete_own" ON sansthas FOR DELETE
TO authenticated USING (auth.uid() = created_by);

-- Posts: readable by all signed-in users, writable only by the owner.
DROP POLICY IF EXISTS "posts_select" ON posts;
CREATE POLICY "posts_select" ON posts FOR SELECT
TO authenticated USING (true);

DROP POLICY IF EXISTS "posts_insert_own" ON posts;
CREATE POLICY "posts_insert_own" ON posts FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "posts_update_own" ON posts;
CREATE POLICY "posts_update_own" ON posts FOR UPDATE
TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "posts_delete_own" ON posts;
CREATE POLICY "posts_delete_own" ON posts FOR DELETE
TO authenticated USING (auth.uid() = user_id);

-- Likes: readable (to show like counts), each user controls their own like rows.
DROP POLICY IF EXISTS "likes_select" ON post_likes;
CREATE POLICY "likes_select" ON post_likes FOR SELECT
TO authenticated USING (true);

DROP POLICY IF EXISTS "likes_insert_own" ON post_likes;
CREATE POLICY "likes_insert_own" ON post_likes FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "likes_delete_own" ON post_likes;
CREATE POLICY "likes_delete_own" ON post_likes FOR DELETE
TO authenticated USING (auth.uid() = user_id);

-- Comments: readable by all, writable only by their author.
DROP POLICY IF EXISTS "comments_select" ON comments;
CREATE POLICY "comments_select" ON comments FOR SELECT
TO authenticated USING (true);

DROP POLICY IF EXISTS "comments_insert_own" ON comments;
CREATE POLICY "comments_insert_own" ON comments FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "comments_delete_own" ON comments;
CREATE POLICY "comments_delete_own" ON comments FOR DELETE
TO authenticated USING (auth.uid() = user_id);

-- Auto-create a profile when a user signs up, using metadata set by the app.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, username, display_name, avatar_color)
  VALUES (
    NEW.id,
    coalesce(NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1)) || '_' || substr(NEW.id::text, 1, 4),
    coalesce(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
    (ARRAY['from-pink-500 to-orange-400','from-rose-500 to-pink-500','from-orange-500 to-amber-400','from-fuchsia-500 to-rose-500'])[floor(random() * 4 + 1)::int]
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon;