# Project memory

## Product intent & audience

- **SnapManch** (snapmanch.in): social feed app with profiles, posts, comments, stories, follows, Family Groups, Communities & Organisations (legacy "Sanstha" in table/variable names), city-based **Local Help** requests, post reporting, Time Capsules, scheduled posts, notifications, and multi-language support.
- Audience: general social network users; empty user base makes auth the first-touch experience.
- Hard constraint: clean, mobile-responsive, **zero-burn** UI (no video/live servers).

## Brand personality & voice

- Standard social platform tone; custom teal & amber SVG brand logo (header, auth screens, favicon, PWA manifest) established; no other brand voice decisions yet.

## Visual design & UX direction

- Teal/amber + green/white theme, mobile-first; modals and bottom nav must work on mobile and desktop.
- Story/category bar: circular slots never truncate labels (wrap to two lines). Active story = subtle green ring; selected community filter = active ring + bold label.
- Story viewer: full-screen overlay, auto-progress bar, tap-to-pause, delete own stories; upload includes optional caption via preview step.
- Feed header hosts composer + notifications (unread dots, "Mark all read") + language dropdown (16 languages incl. Indian, Spanish, French, Arabic, Chinese); bottom nav hosts main tabs incl. Local Help (lifebuoy) with city filter chips.
- Mood filter chips above feed (Celebration, Daily Life, Inspiration, Local Update, Travel).
- Family-only posts show subtle lock badge; Time Capsules render blurred with "Unlocks on [date/time]" until unlock.
- Empty feed state has "Create First Snap" quick-action.
- Community modal: 8-column emoji icon grid (capped height, scrollable); 24 gradient color swatches + native color input for custom hex.
- New: unified search bar with "People" / "Communities" tabs; dropdown language switcher; per-post "Translate" button; "Listening…" pulsing mic state.

## Decisions, constraints & rationale

- **Stack**: Vite + React, Supabase backend; config via `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` in `.env` only — never hardcode, commit, or paste credentials into chat/memory.
- **Schema**: `profiles`, `posts` (incl. `family_id`, `unlock_at`, `scheduled_at`), `comments`, `stories`, `follows`, community + `family_members` tables (6-char `invite_code`, roles: admin/moderator/editor/member, `pending` join requests), `help_requests`, private `reports` table; RLS everywhere; migration-based changes.
- **Branding**: custom SVG logo wired into header, auth screens, `index.html` favicon + PWA manifest icon.
- **Family Groups**: creator auto-admin/approved; join by code → pending → admin/moderator approves; members tab manages roles/removal; family-only posts scoped to a chosen family group, visibility RLS-enforced.
- **Communities**: Public/Private toggle (`is_private`); private join by invite code with Approve/Decline + role management; same member panel reused.
- **Search**: case-insensitive `.ilike` (name/@username; public communities by name/city/category); own user included intentionally.
- **Speak mic**: Web Speech API (`window.SpeechRecognition || webkitSpeechRecognition`), real-time caption append, respects selected language (e.g. hi-IN/en-IN), explicit errors for denied permission/unsupported browser.
- **Time Capsules**: datetime-local picker saved to `unlock_at`, quick templates (18th Birthday, Anniversary, Future Message), auto-unblur.
- **Scheduled posts**: `scheduled_at` hides from public feed until time passes; "Scheduled" tab on creator profile — currently delete only (edit not implemented).
- **i18n**: full UI translations for EN/HI; other 14 languages drive mic language and Translate button (caption translation with graceful failure).
- **Stories schema quirk**: story rows can't FK-join `profiles`; fetch profiles separately to avoid PostgREST 400.
- **Reports**: write-only client-side; posts reported 3+ times auto-hidden.
- Standing practice: validate Supabase env config before client instantiation and fail gracefully; run typecheck + build after changes; UI can't be self-tested here — ask user to smoke-test in preview.
- A `.bolt/prompt` may carry authoritative user instructions; none is currently in effect.

## Open questions & assumptions

- Assumption: public anon key client-side is fine (standard Supabase pattern); RLS is the security boundary.
- Unresolved: intended auth methods (email/password vs. OAuth), seed/demo content needs, moderation review flow design.
- Unresolved: deeper branding beyond logo/teal-amber — no typography or design-system decisions captured.
- Pending user preview confirmation: logo/PWA icon, family groups, private communities, unified search, mic, scheduled posts, Time Capsule datetime, language dropdown/Translate; earlier features assumed confirmed.
- Possible follow-up: inline caption editing for scheduled posts (user hasn't requested).