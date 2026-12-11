# TERRAVA: Feature Specification (PRD input)

**Use:** the starting point for rewriting the PRD. It lists every feature as currently designed, grouped by module, with the screens it lives on, what the user can do, the data it needs, and open questions to decide.

- **Design source:** `TERRAVA App v3.dc.html` (21 screens, S01–S21)
- **Build handoff:** `TERRAVA Handoff.md` (colors, fonts, assets, code notes)
- **All names, numbers and places in the designs are demo data.**

---

## 1. Product overview

| | |
|---|---|
| **Name** | TERRAVA |
| **Tagline** | Made for the Journey. (earlier: "Know Before You Go") |
| **Category** | Travel companion app for Bangladesh |
| **Platform** | Mobile (iOS/Android), designed at 402 × 874 |
| **Languages** | Bangla (default) + English, switchable anywhere |
| **Core pillars** | Discover · Plan · Stay Safe · Remember |

### Problem
Planning a domestic trip in Bangladesh means checking many places: Facebook travel groups, reviews, maps, weather sites, news about roads and safety. The information is scattered, often outdated, and rarely verified. Once travelling, there is no single place for safety information, emergency help or group coordination.

### Solution
One app that:
1. suggests where to go (personal, seasonal, nearby, hidden gems)
2. shows the **current situation** of each destination (status, weather, roads, permits, risks) with source and time
3. builds a day-by-day plan with AI, in Bangla or English
4. coordinates group trips (live map, chat, attendance, expenses, polls)
5. handles emergencies (SOS, offline emergency numbers, group alerts)
6. keeps memories (travel passport, badges, shareable trip cards)

### Target users
| Segment | Needs |
|---|---|
| Young solo / friend travellers (18–30) | Ideas, budget-friendly plans, sharing on social media |
| Families | Safety, comfort, clear road/weather info |
| Group organisers (university batch, school, office, clubs) | Member management, attendance, location, expenses, announcements |
| Weekend / holiday travellers | Short trips near the city, long-weekend ideas |

---

## 2. Information architecture

**Bottom navigation (5 tabs):**
1. **হোম / Home**: discovery feed and quick actions
2. **এক্সপ্লোর / Explore**: search, filters, list and map
3. **ট্রিপ / Trip**: personal and group trips
4. **নিরাপত্তা / Safety**: risk status, SOS, emergency numbers
5. **প্রোফাইল / Profile**: passport, badges, wishlist, memories

**Always reachable:** the floating AI assistant ("কিছু জানতে চান?"), the language toggle, notifications.

---

## 3. Screen inventory (21)

| ID | Screen | Module |
|---|---|---|
| S01 | Splash | Onboarding |
| S02 | Onboarding (3 slides) | Onboarding |
| S03 | Travel preferences | Onboarding |
| S04 | Home | Discover |
| S05 | Explore (list / map) | Discover |
| S06 | Destination detail | Discover |
| S07 | AI trip planner | Plan |
| S08 | Day-by-day plan | Plan |
| S09 | Safety overview | Safety |
| S10 | SOS | Safety |
| S11 | Emergency numbers (offline) | Safety |
| S12 | Community | Community |
| S13 | AI travel assistant | AI |
| S14 | Profile & travel passport | Profile |
| S15 | Create group trip | Group |
| S16 | Group hub | Group |
| S17 | Group live map | Group |
| S18 | Group emergency alert | Group / Safety |
| S19 | Group chat | Group |
| S20 | Attendance, expenses & AI summary | Group |
| S21 | Trip memory / share card | Remember |

---

## 4. Features by module

### 4.1 Onboarding & personalisation

**F1. Splash (S01)**
- Animated logo, wordmark and tagline "ঘুরে আসুন, নিশ্চিন্তে"
- Preloads the user session and the content cache

**F2. Onboarding (S02)**
- 3 slides, each showing one value:
  1. **Monthly suggestions** (example: Nilgiri, "sunrise above the clouds")
  2. **Know the situation before you go** (destination status, 3-day weather, escort times)
  3. **Digital travel passport** (districts visited, badges, streak)
- Progress bar, **Skip**, **বাং / EN** toggle
- **Slide-to-continue** button instead of tap; the last slide says "Slide to start"

**F3. Travel preferences (S03)**
- Multi-select interests: Hills, Sea, Forest & Nature, History & Heritage, Tea gardens, Local food
- Travel style: Solo / Friends / Family
- Feeds the recommendations on Home and the AI planner
- Editable later from Profile

*Open questions:* sign-up method (phone OTP, Google, Facebook)? Ask for location permission here or later? Ask for home district?

---

### 4.2 Discover

**F4. Home feed (S04)**
A scrollable feed with 12 sections, in this order:

| # | Section | What it does |
|---|---|---|
| 1 | Header | Current location (e.g. Mirpur, Dhaka), greeting, avatar, notifications |
| 2 | Smart search | "What next?" free text + voice input |
| 3 | Categories | Hills, Sea, Nature, History, Tea, Islands |
| 4 | For you | Personal picks, each with a one-line **reason** ("because you like hills") |
| 5 | Quick actions | AI Planner, Nearby, Safety, SOS + **Create group trip** card |
| 6 | Safety updates | Current alerts (fog/ferry, dengue) with **source and time** |
| 7 | Best this month | Seasonal picks (Sreemangal, Kuakata, Tanguar Haor) |
| 8 | Hidden gems | Lesser-known places (Damtua, Rajkandi, Pantumai) |
| 9 | Nearby | Places within ~60 km with distance |
| 10 | Upcoming holiday | Next public holiday, long-weekend calendar, trip ideas count |
| 11 | Community post | A verified traveller report |
| 12 | Your next trip | Countdown, packing progress, "Open plan" |

- Sticky header, scroll-reveal animation, horizontal card carousels
- Every destination card shows a photo, name, short reason, and optionally status

**F5. Explore (S05)**
- Category filter chips, **List / Map** toggle, "By season" filter
- Map with numbered pins linked to the result list
- Each result: travel time from the user's location + **current status** ("স্বাভাবিক / Normal", "এসকর্ট দরকার / Escort needed")
- *Open:* other filters (budget, distance, duration, family-friendly)? Sort options?

**F6. Destination detail (S06)**
- Hero photo, back, save to wishlist
- **Status** + last updated ("Normal · 2 hours ago")
- 3-day weather (high/low)
- **Road info** (escort times for hill tracts)
- **Local food**
- **Permits / documents** (e.g. NID copy)
- CTA **"Plan with AI"**
- *Open:* add reviews, photos from community, best time to visit, how-to-reach options, stays, cost range?

---

### 4.3 AI trip planning

**F7. AI Planner (S07)**
Inputs:
- Where (destination)
- When (date range, auto-calculates days)
- Who (number of people + type: friends/family/solo)
- From (starting point)
- **Budget (optional)**
- Free-text wish ("I want to see sunrise, not much walking")

Output: a day-by-day plan (F8).

**F8. Day-by-day plan (S08)**
- Day tabs (Day 1/2/3)
- Timeline: time, activity, place, tips (e.g. "6:00 arrive Khagrachari → 10:00 army escort → 1:30 check-in → 5:15 sunset at helipad")
- **Estimated cost per person** (range)
- **Packing list** with progress (8/14)
- **Live co-editing** with friends ("Tania and 2 others editing")
- *Open:* regenerate a single day, swap an activity, book transport/stays, export as PDF, offline copy?

---

### 4.4 Safety

**F9. Safety overview (S09)**
- Destination safety summary ("5 of 6 topics show no risk · 12 min ago")
- **6 risk topics**, each with a status:
  1. 72-hour weather
  2. Roads & blockades
  3. Conflict / unrest
  4. Flood & landslide
  5. Health risk (e.g. dengue)
  6. Government restrictions
- Toggle: **location-based emergency alerts** (push)
- Every item shows **source** (e.g. Bangladesh Meteorological Department) and **time**

**F10. SOS (S10)**
- Big SOS control; **slide to send** (never a single tap)
- On send: calls **999**, shares **live location** with 3 trusted contacts (editable)
- Shows sending state: "Calling 999…", each contact "viewing location"
- **Cancel** if pressed by mistake
- If the user is in a group trip, triggers F16 on every member's phone

**F11. Emergency numbers (S11)**
- **Works offline** (destination offline kit downloaded in advance)
- 999 national emergency
- Nearby hospital, police station, fire service: distance + hours + call
- Share live location with family
- **"I arrived safely"** button notifies contacts

*Open:* where does risk data come from (government feeds, partners, community, manual moderation)? How often updated? Offline kit size and auto-download?

---

### 4.5 Group trips
For friends, schools, universities, offices and organisations. Motto: "Plan Together, Travel Together, Stay Safe Together." The Trip tab separates **Personal** and **Group** trips.

**F12. Create group (S15)**
- Tour name, destination, depart/return dates
- Roles: **Tour Leader** (creator), **Assistant Leader**, Members
- Invite by **QR code** or **link** (e.g. `terrava.app/j/SJK4821`)

**F13. Group hub (S16)**
- Group card (member count, dates)
- **Leader announcements**
- **Polls** (e.g. "Day 2 morning?" with options and vote counts)
- Tools: Map · Chat · Attendance · Expenses

**F14. Live group map (S17)**
- Member avatars on the map, **geofence** around the group
- Alert when a member strays ("Sakib is 800 m away from the group")
- **Meeting point** with time and arrived count (19/24)
- Member list with last update
- **Consent:** location shared only during the tour, auto-off at trip end

**F15. Group chat (S19)**
- Member count + online count, pinned message, photos
- **Meeting point announcement** card with "I'm going" button
- **Safety check-in** card ("21/24 marked safe") with "I'm safe" button

**F16. Group emergency alert (S18)**
- Full-screen red alert on every member's phone when someone sends SOS
- Who, when, last GPS location with coordinates
- **View location** and **Call member** buttons

**F17. Attendance, expenses & AI summary (S20)**
- **Attendance** by checkpoint (e.g. bus boarding 22/24, shows who is missing)
- **Expenses (optional)**: total, per person, unpaid count
- **AI summary** of the chat (decisions made)
- **Shared album** (photo count)
- **Trip archive** after the trip ends

*Open:* group size limit? Leader-only permissions list? Payment integration (bKash/Nagad) for expenses? Who can see attendance?

---

### 4.6 Community

**F18. Community feed (S12)**
- Tabs: Recent / My route
- **Report the current situation** with photo/video
- Each post shows a **verification status**: "Confirmed by AI + 3 people" or "Verifying"
- Likes
- Verified reports can update a destination's status
- *Open:* comments, follow users, report abuse, moderation rules, reward for reporters?

---

### 4.7 AI assistant

**F19. Travel assistant (S13)**
- Chat in **Bangla or English**
- Answers with actionable blocks, e.g. a checklist with **"Add to checklist"**
- Suggested follow-up chips ("Does bKash work in Ruilui?", "Where is it less crowded?", "When is the return bus?")
- Reachable from the floating button on Home
- *Open:* voice input/output? Access to the user's trip plan? Limits for free users?

---

### 4.8 Profile & memories

**F20. Profile & travel passport (S14)**
- Avatar, name, "travelling since" year
- **Digital passport:** districts visited (27/64), countries, monthly **streak**
- **Achievements / badges** (4 of 9: Hill lover, Call of the sea, First report, 8 divisions)
- **Wishlist** ("যেতে চাই / Want to go")
- *Open:* how a visit is counted (GPS check-in, manual, photo)? Public or private profile? Leaderboard?

**F21. Trip memory / share card (S21 + `TERRAVA Trip Share Card.dc.html`)**
Created after a trip. Contents:
- Trip name, destination, travel dates, duration
- Distance travelled, places explored, travel companions
- **Route on a real map** of Bangladesh
- Best photo chosen by the user (tap to change)
- Travel badge (e.g. Mountain Explorer)
- TERRAVA branding + seal
- **3 themes:** সবুজ (green) / রাত (night) / কাগজ (paper)
- Actions: **share to Facebook**, share to group chat, **save image**

---

## 5. Cross-cutting requirements

| Area | Requirement |
|---|---|
| **Language** | Every string in Bangla and English; Bangla digits in Bangla mode; choice remembered |
| **Freshness** | Every status/alert shows source and "updated X ago" |
| **Offline** | Emergency numbers, offline kit, saved trip plan available without internet |
| **Privacy** | Location sharing needs consent, is time-limited to the trip, can be stopped anytime |
| **Safety UX** | Destructive/emergency actions need slide-to-confirm and can be cancelled |
| **Optional money** | Budget and expenses are never required |
| **Accessibility** | 44px minimum tap targets, readable contrast, large Bangla text |
| **Notifications** | Safety alerts, group announcements, meeting points, trip reminders, monthly suggestions |

---

## 6. Main user flows

1. **First launch:** S01 → S02 → S03 → S04
2. **Discover → Plan:** S04 / S05 → S06 → S07 → S08
3. **Group trip:** S04 → S15 → S16 → S17 / S19 / S20
4. **Safety check:** S04 alerts or S06 status → S09
5. **Emergency:** S10 → S18 (group members) → S11 → "Arrived safely"
6. **Community & help:** S12 report · S13 ask AI → add to checklist
7. **After the trip:** S14 → S21 → share

---

## 7. Data needed (for the backend)

- **Destinations:** name (bn/en), district, category, photos, coordinates, seasons, travel time, food, permits, road info
- **Status & risk:** per destination, 6 risk topics, source, timestamp
- **Weather:** 72-hour forecast by location
- **Holidays:** Bangladesh public holiday calendar
- **Emergency services:** hospitals, police, fire, with coordinates, phone numbers, hours
- **Users:** profile, preferences, trusted contacts, visited districts, badges, wishlist
- **Trips:** plan days, activities, packing list, collaborators
- **Groups:** members, roles, live locations (temporary), polls, chat, attendance, expenses, album
- **Community:** posts, media, verification votes

---

## 8. Possible next features (not designed yet)

These aren't in the current designs; decide whether to add them to the PRD:
- Booking (bus, launch, hotels, resorts)
- Local guides marketplace
- Reviews and ratings for places and stays
- Leaderboard / challenges
- Sponsor / partner placements (there are sponsor posters in the project)
- Web version (`TERRAVA Web.dc.html` exists as a separate concept)
- Admin / moderation dashboard for safety data and community posts

---

## 9. Related project files

- `TERRAVA App v3.dc.html`: final app design (spec)
- `TERRAVA Handoff.md`: design system + assets for developers
- `TERRAVA App Workflow Doc.dc.html`: printable workflow document
- `TERRAVA Trip Share Card.dc.html`: full-size share card
- `TERRAVA Pitch Deck.dc.html`: pitch deck
- `TERRAVA Launch Film.dc.html`: launch video (+ `assets/terrava-full-mix.mp3`)
