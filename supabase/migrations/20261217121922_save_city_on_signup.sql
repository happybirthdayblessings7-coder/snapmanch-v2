/*
# Save city on signup

1. Modified tables
- `profiles` — no schema change; the auto-profile trigger now also copies the
  optional `city` from the user's signup metadata into `profiles.city`.
2. Security
- No policy changes; the trigger remains SECURITY DEFINER, restricted to the
  auth signup event. Same roles keep EXECUTE (authenticated implied via trigger).
3. Notes
- Function body updated with `CREATE OR REPLACE` so this is safe to re-run.
- The username suffix logic is intentionally left unchanged.
*/

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, username, display_name, city, avatar_color)
  VALUES (
    NEW.id,
    coalesce(NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1)) || '_' || substr(NEW.id::text, 1, 4),
    coalesce(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
    nullif(coalesce(NEW.raw_user_meta_data->>'city', ''), ''),
    (ARRAY['from-pink-500 to-orange-400','from-rose-500 to-pink-500','from-orange-500 to-amber-400','from-fuchsia-500 to-rose-500'])[floor(random() * 4 + 1)::int]
  );
  RETURN NEW;
END;
$$;
