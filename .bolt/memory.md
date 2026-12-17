# Project memory

## Product intent & audience

- **SnapManch**: a social feed app with user profiles, posts, comments, stories, and follow relationships; includes "Sansthas" (likely community/organization entities).
- Audience inferred: general social network users; currently empty user base (no sign-ups yet), so onboarding/auth is the first-touch experience.

## Brand personality & voice

- No explicit brand voice established yet.
- App presented as a standard social platform; auth-first entry point (sign-in/sign-up screen is the initial view).

## Visual design & UX direction

- Entry screen is auth (sign-in/sign-up); preview previously rendered blank due to crash — now loads correctly.
- No explicit design system, colors, or typography decisions recorded yet.

## Decisions, constraints & rationale

- **Stack**: Vite + React frontend, Supabase backend (database + auth).
- **Supabase connection details**: required as Vite env vars (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`) and now provided via a project `.env` file. Values are secret-adjacent — keep them in `.env`/secure storage only; never hardcode, commit, or paste them in chat/memory.
- **Database schema** exists and is healthy: tables include `profiles`, `posts`, `comments`, `stories`, `follows`, plus Sanstha-related tables; row-level security rules are in place.
- **Rationale for prior crash**: Supabase client was instantiated with missing env values, throwing an uncaught error at module load and blanking the render tree. Ensure any client-side service requiring env vars fails gracefully or validates config before app mount.
- A `.bolt/prompt` may carry authoritative user instructions; none is currently in effect.

## Open questions & assumptions

- Assumption: the public anon key is safe for client-side use (standard Supabase pattern) — RLS policies are the actual security boundary.
- Unresolved: intended auth methods (email/password vs. OAuth), seed/demo content needs, and full product scope for Sansthas.
- Unresolved: design/branding direction; no styling decisions captured yet.
- Note: the platform injects DB credentials for server-side tooling but not into the dev shell — future DB debugging may need the same `.env` recovery path.