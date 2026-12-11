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
```
Planned (TRD §6.1): `apps/admin` (Next.js), `supabase/` (migrations, RLS, Edge Functions), `packages/`.

## Run the mobile app
```bash
cd apps/mobile
npm install
npx expo start          # press i (iOS sim), a (Android), w (web)
```
Checks: `npm run typecheck`, `npm run lint`, `npm run i18n:check`.

## Conventions
- **Tokens:** colours, radii and spacing live in `src/theme/tokens.ts`. Don't hard-code hex values in screens.
- **Text:** use `<Txt>`. It picks Anek Bangla or Inter by language (Sora for labels and display; the Melons logo font is licensed and not in the repo).
- **i18n:** Bangla is the source language. Write `t('বাংলা')`; English comes from `src/i18n/en.json` (exported from the design) plus `src/i18n/extra.json`. `npm run i18n:check` fails on missing translations.
- **Demo data:** `src/data/demo.ts` mirrors the design and will be replaced by Supabase queries.
- **SOS is a demo:** it does not call 999 or share location yet (TRD §4.11).
