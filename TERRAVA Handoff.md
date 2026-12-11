# TERRAVA: Design Handoff for Code

**Purpose of this file:** give an LLM or developer (Claude Code, Codex, etc.) everything needed to rebuild the TERRAVA mobile app in code **exactly as designed**. Read this first, then open the source files listed below for pixel values.

- **Product:** TERRAVA, a Bangladesh travel companion app. Tagline: "Made for the Journey." Older tagline: "Know Before You Go."
- **Pillars:** Discover · Plan · Stay Safe · Remember
- **Primary language:** Bangla, with a full English toggle (বাং / EN)
- **Platform:** iOS-sized mobile app at 402 × 874 pt (iPhone 16 Pro frame)

---

## 1. Source of truth

| File | What it is | Use for code? |
|---|---|---|
| **`TERRAVA App v3.dc.html`** | **Final app design. 21 screens, interactive, Bangla + English.** | **YES, this is the spec** |
| `i18n-en.js` | Bangla → English string dictionary (`window.TERRAVA_EN`) | YES, for the English locale |
| `TERRAVA Trip Share Card.dc.html` | Full-size downloadable trip share card (1080 × 1350 style) | YES, for the share/export image |
| `assets/sajek-route.json`, `assets/film/bd-map.json`, `bd-map.js` | Real Bangladesh map + Sajek route geometry | YES, for maps |
| `TERRAVA App Workflow Doc.dc.html` | Printable workflow document (architecture, flows, principles) | Read for logic and flows |
| `TERRAVA App Workflow.dc.html`, `TERRAVA App Workflow v2.dc.html` | **Older** 14-screen workflow (PRD v3.0) | Reference only, superseded by v3 |
| `TERRAVA App.dc.html` | Early explorations (onboarding, home, leaderboard variants) | No |
| `TERRAVA Web.dc.html`, `TERRAVA Web Mockup.dc.html`, `TERRAVA Sajek Mockup.dc.html` | Website / web destination page | Separate web product |
| `TERRAVA Pitch Deck.dc.html` | 8-slide pitch deck | No |
| Posters (`Coming Soon`, `Facebook`, `Sponsor` v1–v3) | Marketing | No |
| `TERRAVA Launch Film.dc.html` + `terrava-film.jsx`, `terrava-prequel.jsx`, `terrava-voice.jsx`, `animations-v3.jsx` | 2:17 launch video | No (marketing) |

Each screen in `TERRAVA App v3.dc.html` sits inside a wrapper `<div id="S01">` … `<div id="S21">` and has `data-screen-label="Sxx name"`. All styles are inline, so exact colors, sizes, radii and spacing can be copied directly.

---

## 2. Design system

### Colors
| Token | Hex | Use |
|---|---|---|
| ink | `#141518` | Primary text, dark buttons, icons |
| white | `#FFFFFF` | Cards, icon buttons |
| lime (brand) | `#CDE84A` | Primary accent, CTAs, highlights, active states |
| lime-dark | `#D9DF3E`, `#93A92B`, `#9CA12A` | Lime shades, text on light lime |
| lime-tint | `#EAF5C3` | Soft lime backgrounds |
| teal (brand) | `#096759` | Safety header, secondary accent |
| deep green | `#054A40` | Dark green surfaces |
| cream | `#ECE7DA` | Home background |
| paper | `#F5F4EF` | Screen background |
| border | `#E6E4DD`, `#DEDBD2` | Card borders, dividers |
| text-2 | `#3F4247` | Secondary text |
| text-3 | `#7A7D83`, `#9A9DA3`, `#A3A6AC` | Meta text, inactive |
| red | `#E5484D` | SOS, emergency, alerts |
| dark surface | `#1E2024`, `#26282C` | Dark mode screens (SOS, splash) |
| status tints | `#DDF2E3` (green ok), `#DCEEFA` (blue info) | Status pills |

### Typography
- **Bangla UI:** `Anek Bangla` 400–800 (Google Fonts)
- **English UI:** `Inter` 400–900
- **Labels / numbers / kickers:** `Sora` 600–800, often uppercase with letter-spacing
- **Logo / display headings:** `Melons` (`assets/Melons.otf`), used for the wordmark and share card headings
- Sizes: screen titles 30–34px bold; card titles 17–20px; body 14–16px; meta 12–13px
- Bangla digits are used in Bangla mode (১২–১৪ ডিসেম্বর); they're converted to Latin digits in English mode.

### Shape and layout
- Screen padding: 20–22px sides, ~58–62px top (below the status bar)
- Round icon buttons: 44–48px circles (white on light screens, `#26282C` on dark)
- Cards: white, 2px `#E6E4DD` border or none, radius ~20–28px
- Big header panels with rounded bottom corners (radius 34–40px), e.g. Safety (teal) and Group Alert (red)
- Pills/chips: full radius (`99px`)
- Minimum tap target: 44px

### Bottom navigation (5 tabs)
হোম (Home) · এক্সপ্লোর (Explore) · ট্রিপ (Trip) · নিরাপত্তা (Safety) · প্রোফাইল (Profile)

### Motion (implemented in the logic class of App v3)
- **Splash:** lime rings pulse out; the logo mark scales in with a rotation; the pin drops; wordmark letters rise one by one; tagline fades up; progress bar fills. Total ~2.6s.
- **Slide-to-act** (onboarding next, SOS send): drag the knob right; release past 80% to confirm, otherwise it springs back.
- **Home scroll reveal:** sections rise 44px and fade in on scroll (IntersectionObserver); carousel cards stagger in.
- **Ambient:** gentle float (`data-fl`), nudging arrows (`data-nudge`), shimmer text (`data-sh`), pulsing location rings (`data-pulse`), typing dots (`data-dot`).
- **Sticky home header** gets a shadow after 8px of scroll.
- **Easing:** `cubic-bezier(.2,.8,.2,1)`.

---

## 3. All screens (21)

Screen IDs match `TERRAVA App v3.dc.html`. Sample data is demo content (user "রাফি আহমেদ / Rafi Ahmed", Mirpur, Dhaka; trip to Sajek Valley 12–14 December).

### A. Splash, onboarding and preferences
| ID | Screen | Purpose and contents |
|---|---|---|
| **S01** | Splash (স্প্ল্যাশ) | Dark screen. Logo bounce, letter-by-letter wordmark, tagline "ঘুরে আসুন, নিশ্চিন্তে". Tap replays the animation. |
| **S02** | Onboarding (অনবোর্ডিং) | 3 slides with a progress bar, বাং/EN toggle, Skip. **Slide 1:** monthly suggestions (Nilgiri card, "Sunrise above the clouds"). **Slide 2:** know the situation before you go (Sajek status "স্বাভাবিক", 3-day weather, escort times). **Slide 3:** digital travel passport (27/64 districts, badge, streak). Advance with a slide-to-continue button; the last slide says "Slide to start". |
| **S03** | Preferences (পছন্দ) | "কোন ধরনের ভ্রমণ ভালো লাগে?" Big multi-select tiles: Hills, Sea, Forest & Nature, History & Heritage, Tea gardens, Local food. "Who do you usually travel with?" Solo / Friends / Family. CTA "চালিয়ে যান". |

### B. Discover
| ID | Screen | Purpose and contents |
|---|---|---|
| **S04** | Home (হোম) | Scrollable feed with a sticky header and **12 sections in this order:** 01 Header (location "মিরপুর, ঢাকা", avatar, notifications, greeting "শুভ সকাল, রাফি") · 02 Smart search ("What next?", voice) · 03 Categories (Hills, Sea, Nature, History, Tea, Islands) · 04 For you (Nilgiri, Sajek, Lawachara cards with a reason line each) · 05 Quick actions (AI Planner, Nearby, Safety, SOS) **+ "Create group trip" card** · 06 Safety updates (fog/ferry alert, dengue alert, with source and time) · 07 Best this month (Sreemangal, Kuakata, Tanguar Haor) · 08 Hidden gems (Damtua, Rajkandi, Pantumai) · 09 Nearby (within 60 km: Panam Nagar 29 km, Baliati 44 km, Mainot Ghat 52 km) · 10 Upcoming holiday (16 Dec Victory Day, 4-day long weekend calendar, "12 trip ideas") · 11 Community post (verified by AI + 3 travellers) · 12 Your next trip (Sajek, 17 days left, packing 8/14, "Open plan"). A floating "কিছু জানতে চান?" assistant entry. Bottom nav. |
| **S05** | Explore (এক্সপ্লোর) | Category filter, **List / Map** toggle, "By season". Map with numbered pins (1, 2, 3) and a result list below; each result shows travel time and current status ("স্বাভাবিক", "এসকর্ট দরকার"). |
| **S06** | Destination detail (গন্তব্যের বিস্তারিত) | Hero photo (Sajek), back/save buttons, status "স্বাভাবিক · 2 hours ago", 3-day weather (high/low), Road (escort times), Local food, Permits (NID copy). CTA "AI দিয়ে প্ল্যান করুন". |

### C. Trip planning (AI)
| ID | Screen | Purpose and contents |
|---|---|---|
| **S07** | AI Planner (AI প্ল্যানার) | "New trip" form: Where (Sajek) · When (12–14 Dec, 3 days) · Who (4, friends) · From (Mirpur) · Budget (**optional**) · free-text wish ("I want to see sunrise, not much walking"). CTA "প্ল্যান তৈরি করুন". |
| **S08** | Day-by-day plan (দিনভিত্তিক প্ল্যান) | Title "Sajek Valley, 3 days", live co-editing indicator ("Tania and 2 others editing"), Day 1/2/3 tabs, timeline (6:00 arrive Khagrachari → 10:00 escort → 1:30 check-in → 5:15 sunset at helipad, with tips), estimated cost ৳7,500–9,000 per person, packing 8/14. |

### D. Group trip module ("Plan Together, Travel Together, Stay Safe Together")
For friends, schools, universities and organisations. It starts from Home; in the Trip tab, Personal and Group trips are separate.

| ID | Screen | Purpose and contents |
|---|---|---|
| **S15** | Create group (গ্রুপ তৈরি) | Tour name ("CSE ২০২২ ব্যাচ ট্যুর"), destination, depart/return dates, Tour Leader (you) + Assistant Leader, QR code + join link `terrava.app/j/SJK4821`. CTA "গ্রুপ তৈরি করুন". |
| **S16** | Group hub (গ্রুপ হাব) | Trip tab with a **Personal / Group** segmented control. Group card (24 members), leader announcement, poll ("Day 2 morning?" Kaptai… Konglak 14, Hazachhara 7, Resort 3, 24 votes), tool grid: Map · Chat · Attendance · Expenses. |
| **S17** | Group live map (গ্রুপ লাইভ ম্যাপ) | Map with member avatars and a dashed geofence circle. Alert "Sakib is 800 m away from the group", last update time, meeting point (Ruilui helipad 4:30 pm, 19 arrived), member list, consent note (sharing only during the tour, auto-off on 14 Dec). |
| **S18** | Group emergency alert (গ্রুপ জরুরি সতর্কতা) | Full red alert shown on **every member's phone** when someone presses SOS: who (Nusrat Jahan, 2 min ago), last GPS location with coordinates, **View Location** and **Call Member** buttons, delivery note. |
| **S19** | Group chat (গ্রুপ চ্যাট) | Header (24 members, 18 online), pinned message, photo messages, **meeting point announcement** card with "যাচ্ছি" (I'm going) button, **safety check-in** card (21/24 marked safe) with "আমি নিরাপদ" button, message input. |
| **S20** | Attendance, expenses & AI summary (হাজিরা, খরচ ও AI সারাংশ) | Bus boarding attendance 22/24 (who is missing), total expenses (**optional**) ৳1,84,000 · ৳7,667 per person · 3 unpaid, **AI summary of the chat discussion** (decisions list), shared album (312 photos), trip archive. |

### E. Safety and emergency
| ID | Screen | Purpose and contents |
|---|---|---|
| **S09** | Safety (নিরাপত্তা) | Teal header with destination status ("5 of 6 topics show no risk · 12 min ago"). **Six risk topics:** 72-hour weather · Roads & blockades · Conflict · Flood & landslide · Health risk · Government restrictions. Location-based emergency alerts toggle. |
| **S10** | SOS | Dark screen, big red SOS. **Slide to send** (prevents accidental taps). Sending calls **999** and shares live location with 3 contacts (Mother, Brother, Tania; editable). After sending: "999-এ কল হচ্ছে…", each contact shows "viewing location", plus "Pressed by mistake, cancel". |
| **S11** | Emergency numbers (জরুরি নম্বর) | **Works offline** (Sajek offline kit saved). 999 national emergency, nearby hospital/police/fire with distance and hours, live location with family, "নিরাপদে পৌঁছেছি" (arrived safely) button. |

### F. Community and AI
| ID | Screen | Purpose and contents |
|---|---|---|
| **S12** | Community (কমিউনিটি) | Tabs Recent / My route, "Report the situation here" with photo/video. Posts show a **verification status** ("Confirmed by AI + 3 people" / "Verifying"), likes. |
| **S13** | Travel assistant (ট্রাভেল অ্যাসিস্ট্যান্ট) | AI chat in Bangla. Answer includes a checklist with an **"Add to checklist"** action; suggested follow-up chips ("Does bKash work in Ruilui?", "Where is it less crowded?", "When is the return bus?"); input. |

### G. Profile and memories
| ID | Screen | Purpose and contents |
|---|---|---|
| **S14** | Profile & passport (প্রোফাইল ও পাসপোর্ট) | Avatar, name, "travelling since 2022". **Digital travel passport:** 27/64 districts, 2 countries, 5-month streak. Achievements 4 of 9 (Hill lover, Call of the sea, First report, 8 divisions). Wishlist "যেতে চাই" (Nafakhum, Nijhum Dwip, Ratargul). |
| **S21** | Share card / memory card (শেয়ার কার্ড) | Created after a trip: polaroid photo (tap to change), day label, caption, coordinates, Bangladesh map with route from Dhaka, district stamp. Stats: 340 km from Dhaka, 1,800 ft altitude, 3 days. **3 themes: সবুজ (green) / রাত (night) / কাগজ (paper).** CTA "শেয়ার করুন". |

**Total: 21 screens** (S01–S21).

---

## 4. Workflows (7)

1. **First launch:** S01 Splash → S02 Onboarding (3 slides, slide-to-continue, language toggle, skip) → S03 Preferences → S04 Home
2. **Discover → Plan:** S04 Home (For you / Category / Search) or S05 Explore (list/map) → S06 Destination → "Plan with AI" → S07 AI Planner → S08 Day plan (co-edit with friends, packing list)
3. **Group trip:** S04 Home "Create group trip" → S15 Create (leader, assistant, QR/link invite) → S16 Group hub (announcement, poll) → S17 Live map / S19 Chat (meeting point, safety check-in) / S20 Attendance, expenses, AI summary, album, archive
4. **Safety check:** S04 Safety updates or S06 status → S09 Safety (6 risk topics, alerts)
5. **Emergency:** S10 SOS (slide → call 999 + live location to 3 contacts, cancellable) → if in a group, S18 alert on every member's phone → S11 Emergency numbers (offline) → "Arrived safely"
6. **Community + AI help:** S12 Community (report with media, verification status) and S13 Assistant (answer → add to checklist)
7. **After the trip:** S14 Profile (passport, badges, wishlist) → S21 Memory card → share (Facebook, group chat, save image). The full-size export is `TERRAVA Trip Share Card.dc.html`.

---

## 5. Images and assets

### Brand
- `assets/terrava-logo.webp`: full logo
- `assets/terrava-icon.webp`: app icon (used on the splash screen)
- `assets/terrava-wordmark.png`: wordmark (often used as a CSS mask tinted `#141518`)
- `assets/Melons.otf`: logo / display font
- `travel-app-with-playful-robot-mascot-*.png`: mascot render (cutout at `assets/film/w/robot.webp`)

### Destination photos (`assets/hero/`)
`sajek.webp` · `saint-martin.webp` · `panam.webp` · `sundarbans.webp` · `sylhet.png` · `waterfall.webp` (about 1448×1086; replace with higher-res photos for production)

### Avatars (`avatars/`)
`av-1.svg` (Rafi, the main user) through `av-9.svg`, plus `av-t.svg`

### Maps
- `assets/sajek-route.json`: real Dhaka → Khagrachari → Sajek route
- `assets/film/bd-map.json`, `bd-map.js`: Bangladesh outline + 64 districts (for the passport and share card)
- `map.html`: standalone pannable map prototype

### Image placeholders in App v3 (to fill with real/API images)
`ob-hero-1` (onboarding mountains) · `home-rec-1..3` (For you: Nilgiri, Sajek, Lawachara) · `home-m-1..3` (Best this month: Sreemangal, Kuakata, Tanguar) · `home-gem-1..3` (Hidden gems: Damtua, Rajkandi, Pantumai) · `home-post-1` (community post) · `exp-map` (Explore map) · `dest-hero` (Sajek hero) · `grp-map` (group live map) · `com-post-1` (community media) · `share-selfie` (user photo on the share card)

### Screen captures (`assets/film/`)
- `s-*.png`: English-mode captures of each screen (home, explore, destination, planner, tripplan, group, chat, livemap, groupalert, safety, sos, contacts, assistant, profile, share). Useful as **visual reference images** for each screen.
- `c-*.png`: destination cards. `k-*.png`: category chips. `share-card.png`: the rendered share card.
- `tex-*.jpg`: background textures (used in marketing, not in the app).

---

## 6. Content and behaviour rules

- Every destination shows a **current status** (স্বাভাবিক / Normal, এসকর্ট দরকার / Escort needed, etc.) and a **last-updated time**.
- Safety items show their **source and time** ("আবহাওয়া অধিদপ্তর · ৪০ মিনিট আগে").
- **Budget and expenses are always optional.** The AI plan works without them.
- **SOS needs a slide, never a single tap.** It must be cancellable after sending.
- **Emergency numbers and the offline kit work without internet.**
- Group location sharing needs **consent** and **auto-stops at trip end**.
- Community posts always show **verification status**.
- **Bilingual:** every string exists in Bangla (default) and English (`i18n-en.js`). Persist the choice (`localStorage` key `terrava-lang` in the prototype).
- All numbers, names and places in the design are **demo data**.

---

## 7. Suggested build notes

- Stack suggestion: React Native / Expo (or Flutter). The 402×874 frame maps to iPhone 16 Pro points.
- Build shared components first: IconButton (48 circle), Card, StatusPill, SectionHeader ("সব দেখুন" link), Chip, SlideToConfirm, BottomNav, Timeline item, Avatar stack, Poll.
- Maps: Mapbox/MapLibre with the route and district data in `assets/`.
- To check any value, search the screen ID in `TERRAVA App v3.dc.html` (e.g. `id="S10"`); all styles are inline on the elements.
