# TERRAVA

Travel companion app for Bangladesh: Discover · Plan · Stay Safe · Remember.

## Docs
- `TERRAVA Features PRD.md`: features by module, open questions
- `TERRAVA_TRD.md`: architecture, data model, security, roadmap
- `TERRAVA Handoff.md`: design system, 21 screens (S01–S21), assets
- `design/`: unzipped design source (not in git). Spec file: `design/TERRAVA App v3.dc.html`

## Layout
```
apps/mobile   Expo (SDK 58) + React Native + TypeScript + Expo Router
supabase/     SQL migrations, seed, RLS tests, apply script
docs/adr/     Architecture decisions (auth, launch geography, weather)
```
Planned (TRD §6.1): `apps/admin` (Next.js), Edge Functions, `packages/`.

## Backend (Supabase)
Secrets live in two git-ignored files:
- `apps/mobile/.env`: project URL + anon/publishable key (public by design; see `.env.example`)
- `.env.supabase`: `SUPABASE_ACCESS_TOKEN` (personal access token) and server-only provider keys such as `GROQ_API_KEY` (**never commit or share**). Server keys reach Edge Functions as Supabase secrets, never the app.

```bash
node supabase/apply.mjs --status   # applied / pending migrations
node supabase/apply.mjs            # apply pending migrations
node supabase/apply.mjs --seed     # …and load demo destinations
node supabase/apply.mjs --test     # RLS tests (2 users, trip roles; rolls back)

node supabase/functions.mjs secrets              # push GROQ_API_KEY etc. to Edge Function secrets
node supabase/functions.mjs deploy ai-trip-plan  # deploy supabase/functions/<name>/
node supabase/functions.mjs list                 # deployed functions + secret names
```
Edge Functions: `ai-trip-plan` (Groq `openai/gpt-oss-120b`, strict JSON, 10 plans/user/day and 1000/day overall via `claim_ai_quota`). The app falls back to the rules-based draft when AI is unavailable.
Every table has Row Level Security. Add a policy test to `supabase/tests/` with each new table.

## Run the mobile app
```bash
cd apps/mobile
npm install
npx expo start          # press i (iOS sim), a (Android), w (web)
```
Checks: `npm run typecheck`, `npm run lint`, `npm run i18n:check`.

Crash reporting: Sentry project `foxmen-studio/terrava-mobile`, set up in `src/lib/sentry.ts` (no PII, masked Session Replay, 100% sampling in dev and 10% in production). The DSN goes in `EXPO_PUBLIC_SENTRY_DSN` in `apps/mobile/.env`. Release builds upload source maps when `SENTRY_AUTH_TOKEN` is set (EAS env var, or `apps/mobile/.env.local` locally; never commit it).

## Conventions
- **Tokens:** colours, radii and spacing live in `src/theme/tokens.ts`. Don't hard-code hex values in screens.
- **Text:** use `<Txt>`. It picks Anek Bangla or Inter by language (Sora for labels and display; the Melons logo font is licensed and not in the repo).
- **i18n:** Bangla is the source language. Write `t('বাংলা')`; English comes from `src/i18n/en.json` (exported from the design) plus `src/i18n/extra.json`. `npm run i18n:check` fails on missing translations.
- **Demo data:** `src/data/demo.ts` mirrors the design and will be replaced by Supabase queries.
- **SOS is a demo:** it does not call 999 or share location yet (TRD §4.11).
