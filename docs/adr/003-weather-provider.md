# ADR-003: Weather provider

- Status: Accepted
- Date: 2026-12-11
- Owner: YusuF Faisal
- Resolves: TRD §19 item 6 (for development and beta)

## Context
Destinations show a 3-day forecast and the Safety screen shows 72-hour weather. Open-Meteo is free and needs no key, but its free tier is for **non-commercial** use only.

## Options considered
1. Open-Meteo free tier during development, switch before commercial use
2. A paid provider from the start

## Decision
Option 1. Use **Open-Meteo** while TERRAVA is non-commercial. Calls go through a server-side `WeatherProvider` adapter (TRD §11.1) in a Supabase Edge Function, with results cached in `weather_snapshots`. The app never calls the provider directly.

## Consequences
- Zero cost now.
- Switching providers touches only the adapter.
- Every forecast is shown with its source and time (Handoff §6), so the source label must come from the adapter.

## Review trigger
**Before any commercial activity** (ads, sponsors, paid features): buy an Open-Meteo commercial plan or switch to another licensed provider.
