# Project memory

## Product intent & audience

- **SnapManch**: social feed app with profiles, posts, comments, stories, follows, "Communities & Organisations" (legacy "Sanstha" remains in table/variable names), city-based **Local Help** requests, post reporting, Family Circle, Time Capsules, notifications, and EN/HI language toggle.
- Audience: general social network users; empty user base makes auth the first-touch experience.

## Brand personality & voice

- Standard social platform tone; no explicit brand voice established yet.

## Visual design & UX direction

- Green/white theme, mobile-first layout (explicit constraint); modals and bottom nav must work on mobile and desktop.
- Terminology: user-facing "Sanstha" fully replaced with "Community & Organisation"/"Create Community"; internal code identifiers keep legacy names by design.
- Story/category bar: circular slots never truncate labels — labels wrap to two lines. Active story = subtle green ring; selected community filter = distinct active ring + bold label (amber ring currently).
- Story viewer: full-screen overlay with auto-progress bar, tap-to-pause, delete for own stories; "Your story" upload includes optional caption via preview step.
- Feed header hosts composer + notifications (heart icon with unread dots + "Mark all read") + EN/हि toggle; bottom nav hosts main tabs incl. Local Help (lifebuoy) with city filter chips.
- Mood filter: one-tap chips (Celebration, Daily Life, Inspiration, Local Update, Travel) above feed.
- Family-only posts show a subtle lock badge; Time Capsules render blurred with "Unlocks on [date]" label until unlock.
- Empty feed state has a "Create First Snap" quick-action; search empty state only when truly empty.
- **New Community modal**: "Pick an icon" = 100+ curated emojis in a clean 8-column scrollable grid (capped ~half modal height via max-h + overflow-y-auto); "Pick a color" = 24 vibrant gradient swatches plus a "+" tile opening native `<input type="color">` for custom hex. Community Avatar component renders custom hex values correctly alongside preset gradient classes.
- **Sign Up form**: optional "City (optional)" field under full name; saved to `profiles.city` at signup so city appears on profile and feeds Local Help immediately.

## Decisions, constraints & rationale

- **Stack**: Vite + React, Supabase backend (DB + auth); config via `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` in project `.env` — credentials in `.env`/secure storage only; never hardcode, commit, or paste into chat/memory.
- **Schema**: `profiles`, `posts`, `comments`, `stories`, `follows`, community tables, `help_requests`, private `reports` table; RLS everywhere; migration-based changes to preserve existing tables.
- **i18n**: translation provider must be mounted around the whole app (was a startup crash when composer consumed translations before mount). EN/HI toggle in header translates labels, tabs, buttons, empty states.
- **Family Circle**: profile "Family" tab; search/add/remove approved members; additions notify the added user; family-only posts enforced in DB (RLS) so only owner + circle see them.
- **Time Capsules**: posts with unlock date hidden (blurred) until date passes; auto-reveal; profile "Time Capsules" tab with countdown.
- **Notifications**: real panel covering likes, comments, follows, family additions, help responses; unread dots; mark-all-read.
- **Local Help**: Urgent toggle + Urgent/Open/Resolved filters; "I helped" button notifies owner; Verified Helper badge for users who've helped.
- **Profile**: city field in edit form, follower/following/post counts, WhatsApp "Share Invite" with prefilled SnapManch invite link.
- **Signup**: city captured on both paths — the DB profile-creation trigger was updated to persist the city passed at signup (previously ignored it), alongside the existing client-side fallback that creates a `profiles` row if the trigger misses.
- **Reports**: write-only from client (no read-back) for tamper resistance; posts reported 3+ times auto-hidden from feeds; moderation review flow is future work.
- **Stories**: rows can't join `profiles` via FK (they reference `auth.users`); fetch profiles separately to avoid PostgREST 400.
- **Search**: case-insensitive `.ilike` on `full_name`/`username`; own user included in own results intentionally.
- Standing practice: validate Supabase env config before client instantiation and fail gracefully; run typecheck + build after changes; UI can't be self-tested here — ask user to smoke-test in preview.
- A `.bolt/prompt` may carry authoritative user instructions; none is currently in effect.

## Open questions & assumptions

- Assumption: public anon key client-side is fine (standard Supabase pattern); RLS is the security boundary.
- Unresolved: intended auth methods (email/password vs. OAuth), seed/demo content needs, full Community entity scope, moderation review flow design.
- Unresolved: deeper branding beyond green/white — no typography or design-system decisions captured.
- Pending user preview confirmation: latest edits (community icon/color pickers, signup city field) plus earlier Part 3 features (i18n toggle, notifications, Family Circle, Time Capsules, mood filter, Local Help upgrades, Share Invite); build verified clean as of last pass.