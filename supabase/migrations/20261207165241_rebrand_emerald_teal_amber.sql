/*
# Rebrand SnapManch colors: emerald teal + amber gold

1. Purpose
- Replace the previous pink/orange Instagram-style palette with the new brand:
  Deep Emerald Teal (#0F766E) and Warm Amber Gold (#D97706).
- Avatar and Sanstha gradient colors are stored as Tailwind class strings in
  the database (profiles.avatar_color, sansthas.color), so existing rows are
  remapped to the new palette.

2. Modified Tables
- `profiles`: avatar_color values remapped from pink/rose/fuchsia/orange
  gradients to teal/emerald/amber gradients.
- `sansthas`: color values remapped the same way.

3. Functions
- `handle_new_user` trigger function updated so newly signed-up users get a
  random gradient from the new teal/emerald/amber palette.

4. Security
- No policy or grant changes; this is a cosmetic data + function update.

5. Notes
- Idempotent: rows already on the new palette are left unchanged; the
  function uses CREATE OR REPLACE.
*/

UPDATE profiles SET avatar_color = CASE
  WHEN avatar_color = 'from-pink-500 to-orange-400' THEN 'from-teal-600 to-teal-800'
  WHEN avatar_color = 'from-rose-500 to-pink-500' THEN 'from-teal-600 to-emerald-700'
  WHEN avatar_color = 'from-orange-500 to-amber-400' THEN 'from-amber-500 to-orange-600'
  WHEN avatar_color = 'from-fuchsia-500 to-rose-500' THEN 'from-teal-700 to-amber-600'
  ELSE avatar_color
END
WHERE avatar_color LIKE '%pink%' OR avatar_color LIKE '%rose%' OR avatar_color LIKE '%fuchsia%' OR avatar_color LIKE '%orange%';

UPDATE sansthas SET color = CASE
  WHEN color = 'from-pink-500 to-orange-400' THEN 'from-teal-600 to-teal-800'
  WHEN color = 'from-rose-500 to-pink-500' THEN 'from-teal-600 to-emerald-700'
  WHEN color = 'from-orange-500 to-amber-400' THEN 'from-amber-500 to-orange-600'
  WHEN color = 'from-fuchsia-500 to-rose-500' THEN 'from-teal-700 to-amber-600'
  ELSE color
END
WHERE color LIKE '%pink%' OR color LIKE '%rose%' OR color LIKE '%fuchsia%' OR color LIKE '%orange%';

ALTER TABLE profiles ALTER COLUMN avatar_color SET DEFAULT 'from-teal-600 to-teal-800';
ALTER TABLE sansthas ALTER COLUMN color SET DEFAULT 'from-teal-600 to-teal-800';

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  base text;
BEGIN
  base := coalesce(NULLIF(NEW.raw_user_meta_data->>'username', ''), split_part(NEW.email, '@', 1));
  IF EXISTS (SELECT 1 FROM public.profiles WHERE lower(username) = lower(base)) THEN
    base := base || '_' || substr(NEW.id::text, 1, 4);
  END IF;
  INSERT INTO public.profiles (id, username, display_name, avatar_color)
  VALUES (
    NEW.id,
    base,
    coalesce(NULLIF(NEW.raw_user_meta_data->>'display_name', ''), base),
    (ARRAY['from-teal-600 to-teal-800','from-teal-600 to-emerald-700','from-amber-500 to-orange-600','from-teal-700 to-amber-600'])[floor(random() * 4 + 1)::int]
  );
  RETURN NEW;
END;
$$;