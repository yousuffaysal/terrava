# TERRAVA: Product Requirements Document

**Version:** 2.13 (app build) · **PRD updated:** 13 December 2026 · **Team:** Team 130

This PRD describes TERRAVA as it is built today, what is still missing, and what comes next. It replaces `TERRAVA Features PRD.md`, which was written from the designs before the build and is kept for reference.

**Related documents**
- `TERRAVA_TRD.md`: technical design, data model and decisions (ADRs)
- `TERRAVA Handoff.md`: design system, colours, fonts and assets
- `design/TERRAVA App v3.dc.html`: the screen designs (S01–S21)
- `md pass.md` + `passport deisgn.zip`: the travel passport handoff

**Status labels used below**
- **Live**: built, connected to real data, and working in the app.
- **Partial**: works, with parts of the design or spec still missing (listed).
- **Not built**: designed or planned, not in the app yet.

---

## 1. Product summary

| | |
|---|---|
| **Name** | TERRAVA |
| **Tagline** | Made for the Journey |
| **What it is** | A travel companion for Bangladesh: find where to go, check whether it is safe right now, plan the trip, travel as a group, get help in an emergency, and keep the memories. |
| **Platforms** | iOS and Android (Expo / React Native). A web build runs for previews. |
| **Languages** | Bangla (default) and English, switchable anywhere. Bangla mode uses Bangla digits. |
| **Accounts** | Passwordless email sign-in (6-digit code or magic link). Browsing works without an account. |
| **Core pillars** | Discover · Plan · Stay safe · Travel together · Remember |

### Problem
Trip information in Bangladesh is scattered across Facebook groups, maps, weather sites and news. It is often old and rarely checked. Once on the road there is no single place for safety information, emergency help or group coordination.

### Who it is for
| Segment | Main needs |
|---|---|
| Young solo and friend travellers (18–30) | Ideas, budget plans, something to share on social media |
| Families | Safety, comfort, clear road and weather information |
| Group organisers (university batches, schools, offices, clubs) | Members, attendance, live location, expenses, announcements |
| Weekend and holiday travellers | Short trips near the city, long-weekend ideas |

### Product principles
1. **Every status shows its source and age.** No alert, condition or forecast appears without "where from" and "how long ago".
2. **AI never pretends.** AI output is labelled as AI. When AI is unavailable, the fallback is labelled a draft.
3. **Emergency actions need a slide, never a tap,** and can be cancelled.
4. **Location is shared only with consent,** only for the trip window, and can be stopped at any time.
5. **Money is always optional.** Budgets and expenses are never required.
6. **Nothing is made up.** Counts, badges and passport stamps come only from the traveller's own check-ins and activity.

---

## 2. App structure

**Bottom dock (5 tabs):** Home · Explore · Trips · Safety · Profile. The dock is a "liquid" bar: you can drag between tabs. A robot button opens the AI travel assistant from anywhere.

**Other screens:** splash and intro, sign-in, preferences, destination detail, trip planner, day-by-day plan, community, travel news, SOS, group create / hub / live map / chat / tools / SOS alert, join by link, share-card builder, profile edit, about.

**Appearance:** light and dark mode (Settings switch, animated day/night change). Launch plays a short cinematic intro over a map of Bangladesh.

---

## 3. Features and status

### 3.1 Launch, onboarding and account

| ID | Feature | Status | What the user gets |
|---|---|---|---|
| F1 | Launch film and splash (S01) | Live | Dusk over Bangladesh, a lime pen traces the border with coordinates ticking, rivers and land fill in, a few travel places light up, then the title and the app. |
| F2 | Onboarding (S02) | Live | Slides with progress bar, Bangla/English switch and Skip, finished with slide-to-continue. Slide 1 shows a real in-season place from the database; slide 3 stamps a passport; slide 4 builds a trip share card. |
| F3 | Travel preferences (S03) | Live | Pick interests (hills, sea, nature, history, tea, food) and who you travel with. Saved to the account and used by Home and the planner. Editable from Profile. |
| F4 | Sign-in / create account | Live | Name + email, then a 6-digit code (verifies on the 6th digit) or the email's link. Emails come from TERRAVA's own mail server. |

**Release note:** the intro currently replays on every launch for testing (`SHOW_INTRO_EVERY_LAUNCH = true`). Turn it off before store release.

### 3.2 Discover

| ID | Feature | Status | What the user gets |
|---|---|---|---|
| F5 | Home feed (S04) | Live | Current area name, greeting, smart search, categories, "For you" with a reason, quick actions, safety updates, best this month, hidden gems, nearby with distance, next public holiday with a "take one day off" long-weekend suggestion, a community report, and the next trip. All from live data. |
| F6 | Explore (S05) | Live | Search, filters, List / Map / By season. A map you can pan, pinch and double-tap, with place dots and count discs; picking a place flies to it with a photo pin and a swipeable card strip. Map style switcher. News alert zones on the map. Search also finds places near any district, upazila or village. |
| F7 | Destination detail (S06) | Partial | Hero photo slider, save to wishlist, live condition with source and time, weather, road info, local food, permits, "Plan with AI". **Missing:** reviews, community photos on the page, stays, cost range. Per-place news is built and not yet placed on the page. |
| F8 | Places catalogue | Live | 245 places across 48 of 64 districts, with photos (Wikimedia Commons, credited) and descriptions (Wikipedia, CC BY-SA, credited). A bundled copy keeps discovery working offline. **In progress:** an expansion batch of places with photos. |

### 3.3 Plan

| ID | Feature | Status | What the user gets |
|---|---|---|---|
| F9 | AI trip planner (S07) | Live | Where, when, who, from, optional budget, and a free-text wish. Produces a day-by-day plan with AI. If AI is down or the daily limit is used, a rules-based plan is made from facts we hold and labelled **draft**. |
| F10 | Day-by-day plan (S08) | Partial | Day tabs, timeline, packing checklist with progress, optional budget, a "check before you go" note on AI plans. **Missing:** live co-editing with friends, editing or reordering items, regenerating one day. |

### 3.4 Safety

| ID | Feature | Status | What the user gets |
|---|---|---|---|
| F11 | Safety overview (S09) | Live | Live status for where you are or any place you pick, across six topics (weather; wind and storms; rain, floods and landslides; air quality; earthquakes; disaster alerts) from Open-Meteo, NASA EONET, GDACS and USGS, each with value, level, source and time. Location alerts, SOS entry, and a digest of current travel news. |
| F12 | Emergency numbers (S11) | Partial | 999, 1090 (disaster warning), 109 (violence against women and children), 333 (national information) and others, one tap to call. These are built into the app, so they work offline. **Missing:** nearby hospitals, police and fire stations with distance and hours; downloadable offline kit; "I arrived safely". |
| F13 | SOS (S10) | Live | Slide to send. Records the GPS position, opens the 999 dialer, prepares an SMS with a map link for trusted contacts, and alerts the current group trip. Cancel ends it for everyone. |
| F14 | Travel news and alerts | Live | Live Bangladesh travel-safety news (Bing News, Prothom Alo, BBC Bangla, The Daily Star), read by AI and tied to districts and places. A map with red/amber breathing districts and the stories as a swipeable deck; the map flies to each story's district. A pop-up on launch for fresh serious alerts. |

### 3.5 Group trips

| ID | Feature | Status | What the user gets |
|---|---|---|---|
| F15 | Create and join (S15) | Live | Name, destination, dates. The creator is leader. Invite by QR code or a `terrava.app/j/CODE` link; joining by code from the Trips tab. |
| F16 | Group hub (S16) | Live | Group card, leader announcements, polls with votes, tools. |
| F17 | Live group map (S17) | Live | Members on a real map, meeting point with radius, alert when someone drifts from the group, who is sharing. Opt-in per member; the database only accepts locations from the day before the trip to the day after it ends. |
| F18 | Group chat (S19) | Live | Real-time messages, online count, photos, pinned message (leader long-press), meeting-point card with "I'm going", safety check-in "I'm safe". |
| F19 | Group SOS alert (S18) | Live | Full-screen alert on every member's phone when someone sends SOS: who, when, last location, view location, call. |
| F20 | Group tools (S20) | Live | Roll call (who hasn't come), optional shared expenses (equal split, who owes whom, mark paid), AI summary of what the group decided, shared album, trip archive. |

**Not decided yet:** group size limit, assistant-leader permissions, bKash/Nagad for expenses.

### 3.6 Community

| ID | Feature | Status | What the user gets |
|---|---|---|---|
| F21 | Community reports (S12) | Partial | Recent / My route, post a current-conditions report with an optional photo, likes, "I saw this too". Three confirmations from other travellers mark a report verified. **Missing:** AI check of reports, comments, follows, reporting abuse, moderation tools, verified reports updating a place's status automatically. |

### 3.7 AI travel assistant

| ID | Feature | Status | What the user gets |
|---|---|---|---|
| F22 | Travel assistant (S13) | Live | Chat in Bangla or English with live data (places, conditions, news). Answers in Markdown with maps and suggested follow-ups. Header with the robot and a New chat button. |
| F23 | Voice input | Live | Hold to speak (up to 60 s). Speech becomes text in the box to edit or send. Typing still works. |
| F24 | Topic and conduct rules | Live | Off-topic questions get a warning; the third ends the chat. Abusive language ends the chat at once and locks the assistant for 10 minutes (30 minutes on a repeat within 24 hours). Checked on the server. |
| F25 | About the makers | Live | Asked who made TERRAVA, the assistant names Yousuf H Faysal and shows a profile card with a link. |

### 3.8 Profile and memories

| ID | Feature | Status | What the user gets |
|---|---|---|---|
| F26 | Profile (S14) | Live | Theme band, photo (upload, crops square), name, handle, bio, home area, "travelling since", share. Edit profile. Settings: language, dark mode, About (version, team, makers). |
| F27 | Travel passport | Live | Card with the closed passport, districts out of 64, countries, monthly streak. Tap opens a full book: data page (photo, passport number, machine-readable lines, districts bar), endorsements (top badge as a medal, division seal, months travelled this year), three stamp pages filled from check-ins in date order with district outlines, an abroad page, UV-light mode, page turns by tap or swipe, save as image. Every value comes from the traveller's own data; the passport number is unique per account. |
| F28 | Badges | Live | Nine badges (Hill lover, Call of the sea, First report, 8 divisions, History seeker, Islander, Tea lover, Group leader, 10 districts) with progress, earned from real activity. |
| F29 | Check-ins | Live | Visits recorded per place. **Not decided:** whether a visit needs GPS proof (some are marked verified, the rules need writing down). |
| F30 | Trip share card (S21) | Live | Build a recap card for any trip: route between any two places in Bangladesh on a real map, own photo, caption, dates, places, friends, badge, boarding pass with road distance and drive time, three themes. Share, save to Photos, and keep in the profile. |
| F31 | Wishlist ("Want to go") | Live | Saved places on the profile. |

---

## 4. AI in the product

| Use | Model (Groq) | Daily limit per user | Fallback |
|---|---|---|---|
| Trip planner | gpt-oss-120b | 10 plans | Rules-based draft, labelled draft |
| Travel assistant | gpt-oss-120b → gpt-oss-20b → Qwen3.8 27B | 40 messages | Next model in the chain |
| Voice to text | Whisper large v3 | 60 recordings | Typing |
| Group summary | gpt-oss-120b | 20 summaries | None |
| News reading | gpt-oss-120b → gpt-oss-20b | Server job, not per user | Headline shown unread |

**Constraint:** each Groq model has a shared cap of about 200,000 tokens a day. Heavy back-office use (for example bulk place imports) can use it up and take the assistant down for users. Keep bulk jobs off the production key, or move to a paid tier before launch.

---

## 5. Data and outside services

| Data | Source |
|---|---|
| Places, profiles, trips, groups, chat, community, passport, share cards | Supabase (Postgres with row-level security, Storage, Realtime, Edge Functions) |
| Weather, air quality, sea conditions | Open-Meteo |
| Natural hazards | NASA EONET, GDACS, USGS earthquakes, NASA GIBS imagery |
| Travel news | Bing News RSS, Prothom Alo, BBC Bangla, The Daily Star |
| Maps and place search | MapTiler (tiles and geocoding), device geocoder as fallback |
| Road routes, distance, drive time | OpenRouteService |
| Place photos and descriptions | Wikimedia Commons and Wikipedia (credited) |
| AI | Groq |
| Crash and error reports | Sentry |
| Builds | Expo EAS |

---

## 6. Cross-cutting requirements

| Area | Requirement | Status |
|---|---|---|
| Language | Every string in Bangla and English; a check script lists any string with no English | Met |
| Freshness | Every status shows source and "updated X ago" | Met |
| Offline | Places, emergency numbers and saved plans available without internet | Partial: places and numbers yes; no downloadable offline kit |
| Privacy | Location shared with consent, limited to the trip window, stoppable | Met for groups |
| Safety UX | Emergency and destructive actions need slide-to-confirm and can be cancelled | Met |
| Accessibility | 44 px minimum tap targets, readable contrast, large Bangla text | Met in reviewed screens; no formal audit yet |
| Design | Screens match the handoff designs exactly; premium icons, no emoji; TERRAVA always shown as the wordmark | Met |
| Notifications | Safety alerts, announcements, meeting points, reminders | **Not built** (no push notifications yet) |

---

## 7. Main user flows

1. **First launch:** launch film → onboarding → preferences → Home
2. **Discover to plan:** Home or Explore → destination → AI planner → day-by-day plan
3. **Group trip:** create group → share QR/link → hub → live map / chat / tools
4. **Safety check:** Home alert or destination status → Safety tab or Travel news
5. **Emergency:** SOS slide → 999 dialer + SMS to contacts → group SOS alert on members' phones
6. **Ask:** robot button → assistant (type or speak)
7. **After the trip:** check in → passport stamps and badges → share card

---

## 8. Gaps before a store release

These block or put at risk an App Store / Play Store release:

1. **Account deletion in the app** (required by both stores). Not built.
2. **Privacy policy and terms**, linked from sign-in and Settings. Not built.
3. **Push notifications** for safety alerts and group events. Not built.
4. **Turn off the every-launch intro** (`SHOW_INTRO_EVERY_LAUNCH`).
5. **AI capacity:** Groq daily token caps (section 4).
6. **Licensed font:** the Melons display font is kept out of the public repo and added to builds through EAS; confirm the licence covers app distribution.
7. **Content moderation** for community reports and chat photos (abuse reporting at minimum).

---

## 9. Roadmap

**Next (finish what is partial)**
- Place the per-place news on destination pages; finish the places expansion batch
- Plan editing, regenerate one day, live co-editing with friends
- Nearby hospitals, police and fire with distance and hours; "I arrived safely"; offline kit download
- Rules for what counts as a verified check-in
- Community: report abuse, comments, verified reports updating place status

**Later (not designed yet; decide whether to do)**
- Booking (bus, launch, hotels, resorts)
- Reviews and ratings for places and stays
- Local guides marketplace
- Leaderboards and challenges
- Sponsor and partner placements
- Web version (`TERRAVA Web.dc.html` concept exists)
- Admin dashboard for safety data, places and community moderation

---

## 10. Success measures (to agree)

No targets are set yet. Proposed measures to track once the app is public:
- Weekly active travellers, and the share who come back the next month
- Trips planned per active user; share of plans made by AI vs draft
- Group trips created and average members per group
- Check-ins per user and share-cards shared
- Community reports posted and share verified
- Assistant chats per user, and share ended by the topic or conduct rules
- SOS events and how many were cancelled (false alarms)
- Crash-free sessions (Sentry)
