# Project memory

## Product intent & audience

- **SnapManch**: social feed app with profiles, posts, comments, stories, follows, and "Communities & Organisations" (formerly called "Sansthas" — internal table/variable names still use the old term).
- Audience: general social network users; empty user base means auth is the first-touch experience.

## Brand personality & voice

- Standard social platform tone; no explicit brand voice established yet.

## Visual design & UX direction

- Green/white SnapManch theme; mobile-first layout is an explicit constraint.
- Terminology: all user-facing "Sanstha"/"New Sanstha" labels replaced with "Community & Organisation" / "New Community" / "Create Community" (button, modal, composer dropdown, profile "My Communities", empty-feed message, deletion warnings). Internal code identifiers retain legacy names by design.
- Story/category bar: circular slots must not truncate labels; long labels like "New Community" wrap to two lines instead of clipping.
- Empty feed state ("Your feed is empty") includes a "Create First Snap" quick-action button that opens the same creation flow as the center "+" button.
- Modals and bottom navigation must work on both mobile and desktop viewports.
- Search shows a clean "No users found" empty-state only when results are truly empty; errors are handled separately.

## Decisions, constraints & rationale

- **Stack**: Vite + React frontend, Supabase backend (DB + auth). Supabase config comes from Vite env vars (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) in a project `.env` — keep credentials in `.env`/secure storage only; never hardcode, commit, or paste them into chat/memory.
- **Database schema**: tables include `profiles`, `posts`, `comments`, `stories`, `follows`, plus Community-related tables; RLS is in place.
- **Stories query fix**: stories rows cannot join to `profiles` via a foreign key (stories reference `auth.users`); fetching profiles separately avoids the PostgREST 400 error that crashed rendering.
- **Search**: case-insensitive via Supabase `.ilike` on both `full_name` and `username`; the logged-in user is intentionally included in their own search results so they can verify their profile.
- **Signup profile fallback**: a client-side fallback ensures new sign-ups get a `profiles` row if the DB trigger misses.
- Prior crash root cause remains relevant: validate Supabase env config before client instantiation; fail gracefully rather than blanking the render tree.
- Verification practice: run build/typecheck after changes; note the UI itself can't be self-tested in this environment — user should smoke-test in preview (e.g., stories row loads, search behavior after test signup).
- A `.bolt/prompt` may carry authoritative user instructions; none is currently in effect.

## Open questions & assumptions

- Assumption: the public anon key is safe client-side (standard Supabase pattern); RLS is the security boundary.
- Unresolved: intended auth methods (email/password vs. OAuth), seed/demo content needs, full scope of Community entities.
- Unresolved: deeper branding/design direction beyond the green/white theme; no typography or design-system decisions captured.
- Assumed complete after this round: Sanstha renaming, search fixes, stories crash fix, empty-feed CTA — pending user preview confirmation.