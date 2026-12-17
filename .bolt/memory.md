# Project memory

## Product intent & audience

- **SnapManch**: social feed app with profiles, posts, comments, stories, follows, "Communities & Organisations" (legacy "Sanstha" remains in table/variable names), plus city-based **Local Help** requests and post reporting for moderation.
- Audience: general social network users; empty user base makes auth the first-touch experience.

## Brand personality & voice

- Standard social platform tone; no explicit brand voice established yet.

## Visual design & UX direction

- Green/white theme, mobile-first layout (explicit constraint); modals and bottom nav must work on mobile and desktop.
- Terminology: user-facing "Sanstha" fully replaced with "Community & Organisation"/"New Community"/"Create Community"; internal code identifiers keep legacy names by design.
- Story/category bar: circular slots never truncate labels — long labels wrap to two lines. Active story = subtle green ring on the circle; selected community filter = distinct active ring + bold label (amber ring currently).
- Story viewer: full-screen overlay with auto-progress bar, close button, tap-to-pause, delete for own stories; "Your story" upload flow includes an optional short caption via a preview step.
- Feed header/composer and bottom nav host the main actions; Local Help is a lifebuoy tab in bottom nav with city filter chips.
- Empty feed state ("Your feed is empty") has a "Create First Snap" quick-action opening the same flow as the center "+".
- Search empty state ("No users found") only when truly empty; errors handled separately.

## Decisions, constraints & rationale

- **Stack**: Vite + React, Supabase backend (DB + auth); config via `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` in project `.env` — keep credentials in `.env`/secure storage only; never hardcode, commit, or paste into chat/memory.
- **Schema**: `profiles`, `posts`, `comments`, `stories`, `follows`, community tables, plus new `help_requests` and a private `reports` table; RLS everywhere. Migration-based schema changes to preserve existing tables.
- **Reports** table is write-only from the client (no read-back) so reports are tamper-resistant; moderation review flow is future work. Report reasons: spam, harassment, inappropriate, misleading, other, plus optional note. Own posts get Delete; others get Report. Help requests also reportable.
- **Stories**: rows can't join `profiles` via FK (they reference `auth.users`); fetch profiles separately to avoid PostgREST 400. Owners can mark help requests "Done".
- **Community creation** now captures name, optional short description, and optional city/location; new communities appear immediately in the circle bar. Tapping a community circle (incl. "All") filters the main feed.
- **Search**: case-insensitive `.ilike` on `full_name` and `username`; logged-in user included in own results intentionally.
- **Signup fallback**: client-side fallback creates a `profiles` row if the DB trigger misses.
- Standing practice: validate Supabase env config before client instantiation and fail gracefully (prior blank-render crash root cause). Run build/typecheck after changes; UI can't be self-tested here — ask user to smoke-test in preview.
- A `.bolt/prompt` may carry authoritative user instructions; none is currently in effect.

## Open questions & assumptions

- Assumption: public anon key client-side is fine (standard Supabase pattern); RLS is the security boundary.
- Unresolved: intended auth methods (email/password vs. OAuth), seed/demo content needs, full Community entity scope, moderation review flow design.
- Unresolved: deeper branding beyond green/white — no typography or design-system decisions captured.
- Pending user preview confirmation: Part 2 features (story upload/viewer, community filtering + creation with city, Local Help tab, report menus); build verified clean.