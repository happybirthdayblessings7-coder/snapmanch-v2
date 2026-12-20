# Project memory

## Product intent & audience

- **SnapManch** (snapmanch.in): social feed app — profiles, posts, comments, stories, follows, Family Groups, Communities & Organisations (legacy "Sanstha" naming in tables/vars), city-based **Local Help**, reporting, Time Capsules, scheduled posts, notifications, multi-language.
- Audience: general social network users, including elders (Buzurg Mode); empty user base makes auth first-touch.
- Hard constraint: clean, mobile-responsive, **zero-burn** UI (no video/live servers).

## Brand personality & voice

- Custom teal & amber SVG brand logo (header, auth screens, favicon, PWA manifest).
- Voice: approachable, simple, elder-inclusive (plain-language notices, big controls).

## Visual design & UX direction

- Teal/amber + green/white theme, mobile-first; modals and bottom nav work on mobile + desktop.
- Story/category bar: circular slots never truncate labels; active story = green ring; selected filter = ring + bold label.
- Story viewer: full-screen overlay, auto-progress, tap-to-pause, delete own; captioned upload via preview step.
- Feed header: composer + notifications (unread dots, mark-all-read) + compact language control; bottom nav has main tabs incl. Local Help (lifebuoy).
- **Event Album QR**: created from Profile → Communities section; shareable `?event=CODE` link, downloadable/printable QR (qrcode.react), WhatsApp share; visitors land in composer with album pre-attached.
- **Notices tab** in community feed; pinned posts show 📢 Notice badge.
- **Local Help**: category chips (All, 🩸 Blood Donor, 🔎 Lost & Found, ⚡ Urgent Help) + city search chips.
- **Buzurg Mode**: toggle in top bar + profile edit form; enlarges fonts/buttons, hides clutter, large amber "Voice Post" button under header; persists across visits.
- **Google Translate widget** in header (compact, Google banner hidden, RTL-safe for Arabic/Urdu); graceful fallback if widget fails to load.
- Legal pages styled to match app, linked from Profile Settings "Legal & Support" section + footer.
- Empty feed state has "Create First Snap" quick-action; family posts show lock badge; Time Capsules blurred until unlock.

## Decisions, constraints & rationale

- **Stack**: Vite + React, Supabase backend; config via `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` in `.env` only — never hardcode, commit, or expose credentials.
- **Schema**: `profiles`, `posts` (incl. `family_id`, `unlock_at`, `scheduled_at`, `event_code`, `is_notice`), `comments`, `stories`, `follows`, community + `family_members` (6-char `invite_code`, roles admin/moderator/editor/member, `pending` requests), `help_requests` (with `category`, `city`), private `reports`; RLS everywhere; migration-based changes.
- **Event Albums**: 6-char unique code on posts; client-side image compression to ~150–300 KB per photo before upload (zero-burn storage).
- **Notices**: only community creators/admins/moderators can pin (`is_notice`).
- **Buzurg Mode**: persisted in localStorage via context provider; CSS classes apply enlargement/simplification app-wide.
- **i18n**: free Google Translate element.js widget replaces the previous 16-language dropdown (100+ languages, zero cost); mic still uses app-level language code (e.g. hi-IN/en-IN) via Web Speech API with explicit permission/unsupported errors.
- **Routing**: path-based routes `/privacy`, `/terms`, `/delete-account` (two-step confirm, permanent account/data deletion), `/guidelines`, `/contact`, `/about` — required for Play Store compliance; Delete Account wired to real Supabase deletion.
- **Stories schema quirk**: story rows can't FK-join `profiles`; fetch profiles separately to avoid PostgREST 400.
- **Reports**: write-only client-side; 3+ reports auto-hide post.
- Standing practice: validate Supabase env before client instantiation and fail gracefully; run typecheck + build after changes (currently passing at zero errors); ask user to smoke-test in preview since UI can't be self-tested here.
- A `.bolt/prompt` may carry authoritative user instructions; none is currently in effect.

## Open questions & assumptions

- Assumption: public anon key client-side is fine (standard Supabase pattern); RLS is the security boundary.
- Assumption: Google Translate widget needs internet at runtime; header falls back gracefully offline.
- Unresolved: intended auth methods (email/password vs. OAuth), seed/demo content needs, moderation review flow design.
- Unresolved: deeper branding — no typography/design-system decisions captured beyond logo/teal-amber.
- Pending user smoke-test: event album QR, notice pinning, help filters, Buzurg Mode, Translate widget (incl. RTL), legal pages, delete-account flow; earlier features assumed confirmed.
- Possible follow-up: inline edit for scheduled posts; event album visibility/management controls (not yet requested).