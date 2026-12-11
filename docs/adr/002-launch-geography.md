# ADR-002: Launch geography

- Status: Accepted
- Date: 2026-12-11
- Owner: YusuF Faisal
- Resolves: TRD §19 item 11 (and the conflict between TRD §2.1 "not Bangladesh-only" and the Bangladesh-specific PRD/design)

## Context
The PRD and design are entirely Bangladesh-specific: Bangla first, 999, 64 districts, army escort times, Bangladesh public holidays. The TRD asks that the architecture not assume one country.

## Options considered
1. Bangladesh only, with Bangladesh assumptions in code
2. Multi-country from the start
3. Bangladesh content first, on a country-agnostic data model

## Decision
Option 3. Launch with **Bangladesh** content and emergency data only, while keeping country out of code:
- Destinations, emergency services, holidays and admin areas carry a `country_code` (ISO 3166-1, `BD`).
- Emergency numbers (999), district counts (64) and holiday calendars come from data, not constants.
- Locale is `bn-BD` / `en`; currency is per country (BDT).

## Consequences
- Content verification and emergency-data checks only need to cover Bangladesh at launch.
- Adding a country later is mostly a data job (content, emergency numbers, translations).
- Slightly more schema work up front (`country_code` columns, lookup tables).

## Review trigger
When a second country is planned.
