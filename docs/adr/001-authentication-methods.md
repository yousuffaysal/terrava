# ADR-001: Authentication methods

- Status: Accepted
- Date: 2026-12-11
- Owner: YusuF Faisal
- Resolves: TRD §19 item 2

## Context
Users must register and sign in securely (AUTH-001). In Bangladesh many people expect to sign in with a phone number, but SMS OTP has a per-message cost and needs an SMS provider. During development and beta we want zero running cost.

## Options considered
1. Phone number + SMS OTP only
2. Google + email only
3. Google + email now; add phone OTP before public launch

## Decision
Option 3. Supabase Auth with **Google OAuth** and **email (magic link / OTP code)** for development and beta. **Phone OTP** is added before public launch, once an SMS provider and its cost are chosen.

## Consequences
- No SMS cost while building.
- The auth service in the app is written against a provider list, so adding phone OTP is a configuration and UI change, not a rewrite.
- Some Bangladeshi beta users without a Google account will use email.
- Account linking (the same person signing in by Google and later by phone) must be tested when phone OTP is added.

## Review trigger
Before public launch, or if beta feedback shows sign-in drop-off from users without Google/email.
