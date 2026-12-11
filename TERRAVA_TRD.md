# TERRAVA --- Technical Requirements Document (TRD)

**Product:** TERRAVA\
**Tagline:** Made for the Journey.\
**Document type:** Technical Requirements Document\
**Version:** 1.0\
**Status:** Implementation baseline --- decisions marked TBD require
confirmation before production\
**Prepared:** 11 December 2026\
**Primary platforms:** Android and iOS\
**Supporting platform:** Web-based administration dashboard

------------------------------------------------------------------------

## 1. Document purpose

This document defines the technical requirements, architecture, data
model, API boundaries, security rules, offline behaviour, user
experience requirements, integrations, testing strategy and delivery
phases for TERRAVA.

It is intended to be the engineering blueprint for implementation with
tools such as Codex, Claude Code or a development team. Use it together
with the product requirements and approved UI designs.

This is a **free-first MVP architecture**, not a promise that a globally
available, production-scale travel platform can operate indefinitely at
zero cost. Begin with free/open-source tools and free service tiers only
where their terms permit the intended use. Before commercial launch,
verify every provider's current pricing, usage limits, licences,
data-retention rules and service commitments.

### 1.1 Requirement language

-   **MUST** --- mandatory for the specified release.
-   **SHOULD** --- strongly recommended; deviations need a documented
    reason.
-   **MAY** --- optional or later-phase capability.
-   **MVP** --- first usable release.
-   **Post-MVP** --- later release after the MVP is stable.
-   **TBD** --- decision to make before the affected feature is
    released.

### 1.2 Scope

This TRD covers the mobile app, backend, database, authentication,
destination discovery, recommendations, trips, group collaboration,
maps, location sharing, weather and safety information, SOS, AI
assistant, offline sync, memories, admin dashboard, security, testing
and deployment.

## 2. Product and technical overview

### 2.1 Product vision

TERRAVA is a travel companion that helps people discover destinations,
plan trips, coordinate with travel companions, stay informed and
preserve travel memories in one place. The product is intended for
travellers across countries; it must not be architected around
Bangladesh-only assumptions or data.

### 2.2 Product goals

The system SHOULD:

-   Make destination discovery visually engaging and useful.
-   Help users turn destination ideas into practical itineraries.
-   Allow groups to plan and coordinate shared trips.
-   Provide clear, consent-based live location sharing.
-   Surface relevant weather and safety information with source and
    freshness indicators.
-   Keep essential saved trip information available offline.
-   Provide AI-assisted planning without presenting generated
    information as verified fact.
-   Deliver a polished, accessible and reliable mobile experience.
-   Support future growth without requiring a complete rewrite.

### 2.3 Non-goals for the MVP

The first release will NOT attempt to:

-   Replace emergency services, police, hospitals or official travel
    advisories.
-   Guarantee that an SOS alert reaches another person.
-   Guarantee background GPS tracking on every device or after a user
    force-stops the app.
-   Provide a global authoritative database of every destination, road,
    hospital or emergency service.
-   Provide unrestricted offline maps for every country.
-   Book flights, hotels, transport or paid attractions.
-   Process payments.
-   Operate an unrestricted public social network.
-   Depend on AI for emergency decisions or verified safety
    determinations.
-   Build microservices before actual scale requires them.

### 2.4 Supported platforms

  -----------------------------------------------------------------------
  Platform                MVP requirement         Notes
  ----------------------- ----------------------- -----------------------
  Android                 MUST                    Primary mobile release
                                                  target

  iOS                     SHOULD                  Build and test
                                                  alongside Android;
                                                  store release requires
                                                  Apple developer
                                                  enrolment

  Admin web               MUST                    Restricted access for
                                                  content and operational
                                                  management

  Public marketing        MAY                     Separate from the
  website                                         mobile product
  -----------------------------------------------------------------------

The mobile codebase SHOULD be shared across Android and iOS.
Platform-specific code is permitted for permissions, background
execution, notifications and native integrations.

### 2.5 User roles

  -----------------------------------------------------------------------
  Role                    Description             Main permissions
  ----------------------- ----------------------- -----------------------
  Guest                   Not signed in           View public discovery
                                                  content, subject to
                                                  product policy

  Registered traveller    Standard account        Manage profile, save
                                                  destinations, create
                                                  and join trips

  Trip owner              Creator of a trip       Manage trip, members,
                                                  invitations and
                                                  settings

  Trip leader             Owner or delegated      Edit itinerary, post
                          leader                  updates and manage trip
                                                  coordination

  Trip member             Accepted member         View shared trip
                                                  content, comment and
                                                  use permitted trip
                                                  features

  Moderator               Trusted operational     Review reports and
                          user                    moderate user-generated
                                                  content

  Admin                   Platform operator       Manage destinations,
                                                  content, users, reports
                                                  and settings
  -----------------------------------------------------------------------

A user may be a leader in one trip and a member in another. Trip
permissions MUST be scoped to an individual trip; a global account role
MUST NOT automatically grant trip access.

## 3. Technical decisions

### 3.1 Selected stack

  -----------------------------------------------------------------------
  Layer                   Selected technology     Purpose
  ----------------------- ----------------------- -----------------------
  Mobile framework        React Native            Shared Android/iOS
                                                  application

  Mobile tooling          Expo development builds Native build,
                                                  configuration and
                                                  development workflow

  Language                TypeScript              Type-safe application
                                                  and shared contracts

  Navigation              Expo Router             File-based navigation
                                                  and deep links

  Server-state management TanStack Query          Fetching, caching,
                                                  invalidation and retry

  Local UI state          Zustand                 Small, transient
                                                  client-side state

  Forms and validation    React Hook Form + Zod   Typed forms and input
                                                  validation

  Styling                 React Native            Controlled,
                          StyleSheet + design     maintainable visual
                          tokens                  system

  Animation               React Native Reanimated High-quality motion and
                                                  transitions

  Gestures                React Native Gesture    Swipe, drag and gesture
                          Handler                 interactions

  Bottom sheets           Gorhom Bottom Sheet     Map panels, filters and
                                                  contextual actions

  Icons                   Lucide React Native     Consistent icon system

  Images                  Expo Image              Image loading, caching
                                                  and placeholders

  Local database          Expo SQLite             Offline cache and
                                                  pending-operation queue

  Secure local storage    Expo SecureStore        Session-related secrets
                                                  and small sensitive
                                                  values

  Backend platform        Supabase                Managed backend
                                                  services

  Primary database        PostgreSQL              Relational data

  Geospatial database     PostGIS                 Geographic queries and
                                                  location types

  Authentication          Supabase Auth           Identity and sessions

  Realtime                Supabase Realtime       Trip events and
                                                  collaboration

  File storage            Supabase Storage        User and destination
                                                  media

  Server-side workflows   Supabase Edge Functions Privileged operations
                                                  and provider
                                                  integrations

  Map renderer            MapLibre React Native   Native map rendering

  Map data                OpenStreetMap-derived   Geographic features and
                          data or licensed        tiles
                          provider                

  Weather                 Provider adapter;       Forecast data
                          Open-Meteo may be used  
                          for eligible            
                          non-commercial use      

  Routing                 Provider adapter;       Route and distance
                          OSRM/GraphHopper or     calculation
                          licensed provider       

  AI                      Groq API through a      Travel assistant
                          server-side function    

  Admin dashboard         Next.js + TypeScript    Content and operational
                                                  tools

  Source control          GitHub                  Version control and
                                                  collaboration

  Error monitoring        Sentry or equivalent    Crash and error
                          free tier               reporting, subject to
                                                  plan limits
  -----------------------------------------------------------------------

**Version policy:** Use mutually compatible stable versions available at
implementation time. Pin package versions in the lockfile, document
upgrades and test native builds after dependency changes. Do not blindly
upgrade Expo SDK, React Native, navigation or native modules
independently.

### 3.2 Why React Native + Expo

React Native is selected because one TypeScript-based mobile codebase
can serve Android and iOS; TypeScript can also be used for the Next.js
admin dashboard and server-side functions; and the ecosystem provides
libraries for maps, gestures, animations, local storage, notifications
and device capabilities. It supports a design-led application with
custom layouts, animations and interactive interfaces.

Flutter is also capable of producing excellent interfaces. This
selection is not based on a claim that React Native is universally
faster or visually superior. It is based on the product requirements and
the value of sharing a TypeScript ecosystem across mobile, web and
server-side code.

### 3.3 Why Expo development builds

Use Expo development builds for the actual application workflow. Expo Go
is useful for quick experiments, but it is not the target runtime for a
production application with custom native modules and advanced
location/notification requirements.

The project MUST configure native permissions explicitly, test on
physical Android and iOS devices, use development builds for native
configuration, and keep app/native configuration in source control. Use
EAS Build only if its current free/paid limits suit the project; local
native builds remain an alternative.

### 3.4 Architecture style

Use a **modular monolith**. The mobile app, admin dashboard and backend
functions should be separated by clear modules and service boundaries,
but the MVP should not be split into independent microservices.

This reduces operational complexity, deployments and network boundaries
while keeping a path to extract services later if measured scale or team
boundaries justify it.

### 3.5 High-level architecture

``` mermaid
flowchart TB
    U[Traveller] --> M[React Native + Expo Mobile App]
    A[Admin] --> W[Next.js Admin Dashboard]
    M --> AUTH[Supabase Auth]
    M --> API[Supabase Data API / Edge Functions]
    W --> AUTH
    W --> API
    API --> DB[(PostgreSQL + PostGIS)]
    API --> RT[Supabase Realtime]
    API --> ST[Supabase Storage]
    API --> AI[Groq API]
    API --> WX[Weather Provider]
    API --> MAP[Maps / Geocoding / Routing Providers]
    M --> LOCAL[(Expo SQLite Offline Store)]
    RT --> M
```

#### Trust boundaries

-   The mobile app and admin browser are untrusted clients.
-   Supabase Row Level Security (RLS) is the primary database
    access-control boundary.
-   Privileged provider calls and administrative operations MUST run
    server-side.
-   API secrets MUST NOT be embedded in the mobile bundle or public web
    bundle.
-   AI output and user-generated content MUST be treated as untrusted
    input.

## 4. Product modules and functional requirements

Priority labels: **P0** = required for MVP; **P1** = important next
release; **P2** = later enhancement.

### 4.1 Authentication and onboarding

  -----------------------------------------------------------------------
  ID                      Priority                Requirement
  ----------------------- ----------------------- -----------------------
  AUTH-001                P0                      A user MUST be able to
                                                  register and sign in
                                                  securely.

  AUTH-002                P0                      A user MUST be able to
                                                  sign out.

  AUTH-003                P0                      A user MUST be able to
                                                  recover account access
                                                  through the configured
                                                  method.

  AUTH-004                P0                      The app MUST maintain a
                                                  valid session securely.

  AUTH-005                P0                      Protected screens and
                                                  operations MUST require
                                                  authentication.

  AUTH-006                P0                      The app MUST handle
                                                  expired sessions and
                                                  re-authentication.

  AUTH-007                P1                      Social sign-in MAY be
                                                  added after provider
                                                  configuration and
                                                  testing.

  AUTH-008                P0                      Account deletion MUST
                                                  be available through an
                                                  authenticated workflow.
  -----------------------------------------------------------------------

Initial onboarding flow: welcome → register/sign in → essential profile
information → travel interests/preferences → explain location
permissions when a location feature is activated → explain notification
permissions when useful → Home/Discover. Do not request background
location or notification permission immediately at first launch without
explaining the feature and benefit.

### 4.2 User profile and preferences

Profile fields: `id` (same UUID as authenticated user), `display_name`,
optional `username`, optional `avatar_path`, optional `bio`, optional
`home_country_code`, `preferred_language`, `timezone`, `created_at`,
`updated_at`.

Preferences may include travel interests (nature, culture, food,
history, adventure, beach, city, wildlife and curated categories),
preferred travel pace, budget band, trip duration, accessibility
preferences voluntarily supplied by the user, recommendation frequency
and notification settings.

The system MUST allow users to edit or clear preferences. Do not infer
sensitive personal attributes from travel behaviour.

### 4.3 Destination discovery

  -----------------------------------------------------------------------
  ID                      Priority                Requirement
  ----------------------- ----------------------- -----------------------
  DST-001                 P0                      Users MUST be able to
                                                  browse curated
                                                  destinations.

  DST-002                 P0                      Users MUST be able to
                                                  search destinations by
                                                  name.

  DST-003                 P0                      Users MUST be able to
                                                  filter by destination
                                                  category and country.

  DST-004                 P0                      Destination details
                                                  MUST include a
                                                  description, location
                                                  and media where
                                                  available.

  DST-005                 P0                      Users MUST be able to
                                                  save and unsave
                                                  destinations.

  DST-006                 P1                      Destination pages
                                                  SHOULD show
                                                  best-time-to-visit
                                                  guidance when verified
                                                  content exists.

  DST-007                 P1                      Destination pages
                                                  SHOULD show weather
                                                  with source and
                                                  last-updated time.

  DST-008                 P1                      Nearby attractions and
                                                  transport information
                                                  MAY be shown when
                                                  reliable data is
                                                  available.

  DST-009                 P1                      Users MAY submit
                                                  reviews or ratings,
                                                  subject to moderation
                                                  and anti-abuse
                                                  controls.
  -----------------------------------------------------------------------

A destination record may contain name/slug, country/region,
latitude/longitude, short/full description, categories/tags, cover
image/gallery, best season or months, estimated visit duration, verified
accessibility/safety notes, official information links and publication
status.

Do not publish unverified emergency, safety, transport or access
information as fact. Every time-sensitive field SHOULD have a source
URL, `verified_at` date and responsible editor.

For MVP, use a small curated destination catalogue. A smaller verified
catalogue is preferable to a large catalogue populated with scraped or
inaccurate data. Do not copy images, reviews, map tiles or descriptions
unless their licence permits the intended use. Store attribution and
licence information for third-party content.

### 4.4 Personalized recommendations

Start with a transparent rules-based recommendation engine. Do not make
an external AI call for every Home screen render. Candidate ranking may
consider user-selected interests, preferred trip duration, budget band
if supplied, country/region filters, seasonality where reliable,
previously saved/dismissed destinations and editorial priority.

  -----------------------------------------------------------------------
  ID                      Priority                Requirement
  ----------------------- ----------------------- -----------------------
  REC-001                 P0                      Home MUST show curated
                                                  or rules-based
                                                  destination
                                                  recommendations.

  REC-002                 P0                      Users MUST be able to
                                                  save a recommendation.

  REC-003                 P1                      The system SHOULD
                                                  support monthly
                                                  recommendation
                                                  collections.

  REC-004                 P1                      Users SHOULD be able to
                                                  dismiss a
                                                  recommendation.

  REC-005                 P1                      Recommendation logic
                                                  SHOULD be explainable
                                                  and testable.
  -----------------------------------------------------------------------

If a user has not provided preferences, show editorially curated
destinations rather than pretending results are personalized.

### 4.5 Trip management

Users MUST be able to create a trip, set
title/description/dates/visibility, add destinations, add itinerary
items by day, invite members, accept/decline invitations, view members
and roles, edit/cancel according to permissions and mark a trip
completed.

Trip statuses: `draft`, `upcoming`, `active`, `completed`, `cancelled`.
Status transitions MUST be validated server-side. A trip MUST NOT become
active merely because a device clock says the start date has arrived;
the app may suggest a transition, while the server validates the
operation.

Itinerary item fields: trip ID, day/date, optional start/end time,
title, description, optional destination/place reference, optional
coordinates, sort order, created by and updated at. The UI MUST support
unscheduled items.

  -----------------------------------------------------------------------
  ID                      Priority                Requirement
  ----------------------- ----------------------- -----------------------
  TRIP-001                P0                      Authenticated users
                                                  MUST be able to create
                                                  trips.

  TRIP-002                P0                      Owners MUST be able to
                                                  edit and delete/cancel
                                                  their trips.

  TRIP-003                P0                      Owners MUST be able to
                                                  invite members.

  TRIP-004                P0                      Invitees MUST be able
                                                  to accept or decline
                                                  invitations.

  TRIP-005                P0                      Members MUST see trip
                                                  information permitted
                                                  by their role.

  TRIP-006                P0                      Authorized users MUST
                                                  be able to add, edit
                                                  and reorder itinerary
                                                  items.

  TRIP-007                P0                      Members MUST be able to
                                                  post trip comments.

  TRIP-008                P1                      Leaders SHOULD be able
                                                  to publish trip
                                                  updates.

  TRIP-009                P1                      Owners SHOULD be able
                                                  to transfer ownership
                                                  or assign a leader.

  TRIP-010                P1                      Users SHOULD be able to
                                                  export or share a trip
                                                  summary.
  -----------------------------------------------------------------------

Invitations MUST use random, unguessable tokens, SHOULD expire, and MUST
be revocable by owners. Joining a private trip requires a valid
invitation. The backend MUST validate membership and capacity rules;
never trust a client-side check.

### 4.6 Group collaboration

Group collaboration includes member list/roles, trip comments, leader
announcements, itinerary updates, join/leave events and optional live
location sharing.

Realtime events MUST be scoped to the relevant trip. A user who is not a
current member MUST NOT be able to subscribe to or read private trip
events.

  -----------------------------------------------------------------------
  ID                      Priority                Requirement
  ----------------------- ----------------------- -----------------------
  GRP-001                 P0                      Members MUST be able to
                                                  see the current member
                                                  list.

  GRP-002                 P0                      Members MUST be able to
                                                  post and read trip
                                                  comments.

  GRP-003                 P1                      Leaders SHOULD be able
                                                  to post announcements.

  GRP-004                 P1                      Important trip changes
                                                  SHOULD create an in-app
                                                  notification.

  GRP-005                 P1                      Members SHOULD see who
                                                  made a change and when.
  -----------------------------------------------------------------------

### 4.7 Maps, places and routes

The app must display destination and itinerary markers; show the user's
current location only after permission; show group member locations only
when sharing is active and the viewer is authorized; support map/list
switching; support marker selection and contextual bottom sheets;
provide route previews where a supported routing provider is configured;
and display required attribution.

**Provider distinction:** MapLibre is a map renderer; it does not
automatically provide global map tiles, geocoding or routing.
OpenStreetMap is a data ecosystem, not an unlimited production
tile-hosting service. Separate map rendering, tile/style hosting,
geocoding/search, routing/directions and places/POI data. Each provider
MUST be replaceable through an adapter/configuration layer. Do not use
public demonstration tile or routing endpoints as an assumed production
backend.

  -----------------------------------------------------------------------
  ID                      Priority                Requirement
  ----------------------- ----------------------- -----------------------
  MAP-001                 P0                      The app MUST display a
                                                  map for destination and
                                                  trip locations.

  MAP-002                 P0                      Users MUST be able to
                                                  open a destination from
                                                  its map marker.

  MAP-003                 P1                      The app SHOULD display
                                                  routes when a routing
                                                  provider is configured.

  MAP-004                 P1                      The app SHOULD support
                                                  nearby place discovery
                                                  where licensed data is
                                                  available.

  MAP-005                 P1                      Map attribution MUST be
                                                  visible and compliant
                                                  with provider terms.

  MAP-006                 P1                      Offline map caching MAY
                                                  be supported only where
                                                  the tile provider's
                                                  licence permits it.
  -----------------------------------------------------------------------

### 4.8 Live location sharing

Live location is sensitive and MUST be opt-in.

User flow: user opens trip → explicitly selects "Share my live location"
→ app explains who can see it and for how long → user grants OS
permission → persistent sharing indicator appears → user can stop at any
time → sharing expires or stops when the trip ends unless explicitly
renewed.

Technical requirements:

-   Location sharing MUST be disabled by default.
-   A user MUST explicitly start each sharing session and be able to
    stop it without leaving the trip.
-   Only authorized trip members may view active shared locations.
-   Show last-updated time and accuracy where available; visually
    distinguish stale locations.
-   Use adaptive intervals to balance responsiveness, battery and
    network. An initial test configuration may use approximately 10--30
    seconds while moving and longer while stationary; final values MUST
    be validated on real devices.
-   Handle permission denial, approximate location, disabled GPS,
    background restrictions and network loss.
-   Do not claim continuous tracking when the OS has suspended or
    terminated the app.
-   Raw location history SHOULD have a short, documented retention
    period. Proposed default: delete raw trip-location samples within 24
    hours after the sharing session ends. Longer retention requires a
    clear purpose and disclosure.
-   Do not send precise location data to analytics tools.

**Offline limitation:** Without internet connectivity, a device cannot
deliver live location to remote group members. The app may retain a
local sample and sync later, but MUST label it delayed/stale. Background
behaviour varies by OS, device manufacturer, battery mode and
permissions.

### 4.9 Weather information

Show current conditions and forecast where provider coverage exists;
display provider/source and last-updated time; cache responses for a
configurable period; handle unavailable, stale or incomplete data; do
not present forecasts as guarantees; and do not use weather data as the
sole basis for emergency decisions.

Create a `WeatherProvider` interface. Open-Meteo may be used for
eligible non-commercial development/testing subject to its current
terms. Its free API terms must be checked before commercial use; a
commercial licence or another provider may be required.

### 4.10 Safety information and incident reports

Safety information may include weather alerts,
flood/earthquake/severe-weather notices, road or transport disruption,
local incident reports, official travel advisories and nearby
hospitals/police/other services where verified data exists.

  -----------------------------------------------------------------------
  ID                      Priority                Requirement
  ----------------------- ----------------------- -----------------------
  SAFE-001                P0                      Safety information MUST
                                                  identify source and
                                                  timestamp.

  SAFE-002                P0                      The app MUST
                                                  distinguish official
                                                  information from
                                                  community reports.

  SAFE-003                P1                      Users SHOULD be able to
                                                  submit a location-based
                                                  incident report.

  SAFE-004                P1                      Reports SHOULD enter
                                                  moderation before
                                                  public display.

  SAFE-005                P1                      Users SHOULD be able to
                                                  flag inaccurate or
                                                  harmful reports.

  SAFE-006                P1                      The app SHOULD display
                                                  verified emergency
                                                  service information
                                                  where available.
  -----------------------------------------------------------------------

Community reports MUST NOT be labelled verified official alerts.
Moderators need tools to hide, correct or remove reports.

### 4.11 Emergency / SOS workflow

SOS is a high-risk feature. It is a communication aid, not an
emergency-response service.

MVP flow: user opens trip safety screen → taps SOS → confirmation step
reduces accidental activation → user confirms → backend creates durable
SOS event when connectivity exists → system attempts to notify
authorized trip members and configured emergency contacts according to
consent/settings → app displays state (`sending`, `sent_to_server`,
`notification_attempted`, `acknowledged`, `failed` or `queued_offline`)
→ user can cancel/resolve with audit record.

Requirements:

-   SOS MUST NOT silently activate; explain what data will be shared.
-   Event MUST include creation time, user ID, optional trip ID and most
    recent available location with timestamp/accuracy.
-   Backend MUST persist event before dispatching notification attempts.
-   Notification attempts MUST be retryable and idempotent.
-   Record delivery/acknowledgement states where the provider exposes
    them.
-   UI MUST NOT say "help is on the way" unless an actual responder
    confirms it.
-   Clearly state when offline and the alert has not reached the server.
-   Users MUST be able to configure and remove emergency contacts.
-   Emergency contact details MUST be private to the owner and
    explicitly authorized workflow.
-   Country-specific emergency numbers MUST come from a verified,
    maintained source. Do not guess based only on device locale.
-   SHOULD provide a direct device call action for a verified local
    emergency number, subject to platform rules.
-   SMS fallback requires cellular service and appropriate user
    action/permissions; it cannot be assumed to work without a network.

Push notifications are best-effort. Delivery can be affected by
permissions, connectivity, OS policies, battery restrictions, provider
outages and user settings. The app MUST communicate this limitation
honestly.

### 4.12 AI travel assistant

The assistant helps users explore destinations, draft itineraries,
compare options against user-provided constraints, summarize TERRAVA
destination content and suggest questions to verify before departure.

Architecture: mobile app → authenticated Edge Function → input
validation/rate limit → approved context retrieval → Groq API → output
validation → mobile app. The Groq API key MUST remain server-side.

  -----------------------------------------------------------------------
  ID                      Priority                Requirement
  ----------------------- ----------------------- -----------------------
  AI-001                  P1                      Users SHOULD be able to
                                                  ask travel-planning
                                                  questions.

  AI-002                  P1                      Assistant SHOULD use
                                                  authorized TERRAVA
                                                  destination/trip
                                                  context.

  AI-003                  P1                      Assistant SHOULD return
                                                  structured itinerary
                                                  suggestions when
                                                  requested.

  AI-004                  P0                      Assistant MUST NOT
                                                  invent verified
                                                  sources, prices,
                                                  opening times or
                                                  emergency facts.

  AI-005                  P0                      Assistant MUST
                                                  distinguish suggestions
                                                  from verified
                                                  information.

  AI-006                  P0                      Assistant MUST NOT be
                                                  represented as an
                                                  emergency service.

  AI-007                  P0                      API keys MUST NOT be
                                                  exposed to the client.

  AI-008                  P1                      Requests MUST be
                                                  rate-limited and usage
                                                  monitored.
  -----------------------------------------------------------------------

Treat user messages, retrieved content and external text as untrusted.
Retrieved content cannot override system instructions. Do not use
AI-generated content as an official safety alert. When data is missing,
say so. For current weather, routes, opening hours or travel
restrictions, retrieve current provider data rather than relying on
model memory. Limit input/output tokens, cache safe reusable results and
provide a non-AI fallback when the provider is unavailable.

Illustrative structured itinerary response:

``` json
{
  "title": "Suggested 2-day itinerary",
  "days": [
    {
      "day": 1,
      "items": [
        {
          "title": "Visit the old town",
          "start_time": "09:00",
          "duration_minutes": 120,
          "notes": "Suggested activity; verify local opening information."
        }
      ]
    }
  ],
  "assumptions": ["Travel dates were not provided."],
  "verification_required": ["Opening hours", "Transport availability"]
}
```

This is an illustrative response contract, not a verified itinerary.

### 4.13 Trip memories and sharing

Users SHOULD be able to add photos/captions to completed trips. A memory
may contain places visited, trip dates, notes and user-selected photos.
Users MUST control private/shared visibility; public sharing MUST be
opt-in; the app MUST NOT automatically publish photos or precise
location history; uploads MUST be size/type validated and
access-controlled; users MUST be able to delete their own memories
subject to documented retention/backup behaviour.

A share card may include trip title, selected destination names, date
range, user-selected photos, user-approved summary and TERRAVA branding.
Do not include private member information, live location or precise home
coordinates by default.

# 5. UX, UI and design-system requirements

UI quality is a primary product requirement. The application must not
look like a generic admin template or a collection of default
component-library screens.

## 5.1 Design principles

1.  **Editorial travel aesthetic:** destination imagery and typography
    should feel considered and immersive.
2.  **Clear hierarchy:** users should understand the primary action on
    every screen.
3.  **Low visual noise:** avoid unnecessary borders, badges, gradients
    and decoration.
4.  **Consistent interaction:** buttons, sheets, cards, filters and
    navigation should behave consistently.
5.  **Purposeful motion:** animation should explain state changes or add
    useful feedback, not slow down tasks.
6.  **Accessible by default:** readable type, contrast, touch targets
    and screen-reader labels.
7.  **Content first:** destination photography and useful information
    should lead the experience.

Finalize the exact colour palette, font families, icon weights and
component dimensions in the design system before large-scale screen
implementation.

## 5.2 Design tokens

Create centralized tokens for:

-   Colour roles: background, surface, elevated surface, primary,
    secondary, text, muted text, border, success, warning and danger.
-   Typography: display, heading, body, label, caption and numeric
    styles.
-   Spacing: a consistent base scale.
-   Radius: small, medium, large and pill.
-   Elevation/shadow.
-   Motion duration and easing.
-   Z-index/layer order.
-   Map marker and status styles.

Do not scatter raw colour values, spacing values or font sizes across
screen files.

## 5.3 Core screen inventory

### Mobile screens

  -----------------------------------------------------------------------
  Area                                Screens
  ----------------------------------- -----------------------------------
  Authentication                      Welcome, sign up, sign in, password
                                      recovery

  Onboarding                          Travel interests, preferences,
                                      permission explanations

  Home                                Personalized recommendations,
                                      featured destinations, active trip

  Discover                            Search, category filters,
                                      destination results

  Destination                         Overview, gallery, map, practical
                                      information, save action

  Trips                               Trip list, create trip, join trip

  Trip details                        Overview, itinerary, members,
                                      comments, updates

  Itinerary                           Day view, item editor, reorder
                                      interactions

  Map                                 Destination markers, itinerary
                                      route, group locations

  Safety                              Safety centre, weather information,
                                      emergency contacts

  SOS                                 Confirmation, sending state, status
                                      and resolution

  AI                                  Assistant conversation, itinerary
                                      preview

  Saved                               Saved destinations and saved trip
                                      content

  Memories                            Trip summary, photo gallery, share
                                      card

  Profile                             User details, preferences, settings

  Settings                            Privacy, location sharing,
                                      notifications, language, account
                                      deletion
  -----------------------------------------------------------------------

### Admin screens

-   Admin sign-in.
-   Overview dashboard.
-   Destination list and editor.
-   Destination media manager.
-   Category/tag manager.
-   Review and incident moderation.
-   User lookup and account status.
-   Featured collections and recommendation curation.
-   Operational event/audit log.
-   Provider health and configuration status, without exposing secrets.

## 5.4 Reusable component inventory

Build reusable components before duplicating patterns:

-   `AppHeader`
-   `PrimaryButton`, `SecondaryButton`, `IconButton`
-   `DestinationCard`, `DestinationHero`, `DestinationImageGallery`
-   `TripCard`, `TripMemberAvatar`
-   `ItineraryTimeline`, `ItineraryItem`
-   `MapMarker`, `MapBottomSheet`
-   `FilterChip`, `SearchInput`
-   `WeatherSummary`, `SafetyAlertCard`
-   `LocationSharingIndicator`, `SOSButton`
-   `EmptyState`, `ErrorState`, `LoadingSkeleton`, `OfflineBanner`
-   `PermissionExplanation`, `ConfirmActionSheet`

Every reusable component MUST have documented variants and states.

## 5.5 Motion and interaction

Use Reanimated and Gesture Handler for bottom-sheet expansion/dismissal,
map-to-destination transitions, card selection, itinerary reorder and
image-gallery gestures. Motion MUST be purposeful and brief, must not
block important actions, SHOULD respect reduced-motion preferences, MUST
avoid excessive parallax/animation on low-end devices and MUST be tested
on physical devices.

## 5.6 UI state requirements

Every network-driven screen MUST define initial loading, refreshing,
empty, error, offline, partial-data and success/confirmation states. A
screen MUST NOT remain indefinitely blank when a request fails.

## 5.7 Accessibility

-   Support system font scaling.
-   Provide accessible labels and roles for controls.
-   Maintain adequate colour contrast.
-   Do not communicate status through colour alone.
-   Provide sufficiently large touch targets.
-   Support screen readers for primary journeys.
-   Ensure map actions have accessible list alternatives.
-   Test keyboard navigation in the admin dashboard.
-   Respect reduced-motion preferences where practical.

# 6. Mobile application architecture

## 6.1 Suggested repository structure

``` text
terrava/
├── apps/
│   ├── mobile/
│   │   ├── app/
│   │   │   ├── (auth)/
│   │   │   ├── (onboarding)/
│   │   │   ├── (tabs)/
│   │   │   ├── destination/
│   │   │   ├── trip/
│   │   │   ├── assistant/
│   │   │   └── _layout.tsx
│   │   ├── src/
│   │   │   ├── components/
│   │   │   ├── features/
│   │   │   │   ├── auth/
│   │   │   │   ├── profile/
│   │   │   │   ├── discovery/
│   │   │   │   ├── recommendations/
│   │   │   │   ├── trips/
│   │   │   │   ├── itinerary/
│   │   │   │   ├── maps/
│   │   │   │   ├── location/
│   │   │   │   ├── safety/
│   │   │   │   ├── weather/
│   │   │   │   ├── assistant/
│   │   │   │   └── memories/
│   │   │   ├── services/
│   │   │   ├── hooks/
│   │   │   ├── store/
│   │   │   ├── database/
│   │   │   ├── theme/
│   │   │   ├── types/
│   │   │   └── utils/
│   │   ├── assets/
│   │   ├── app.config.ts
│   │   └── package.json
│   └── admin/
│       ├── app/
│       ├── components/
│       ├── features/
│       ├── lib/
│       └── package.json
├── packages/
│   ├── types/
│   ├── validation/
│   └── shared/
├── supabase/
│   ├── migrations/
│   ├── functions/
│   ├── seed.sql
│   └── config.toml
├── docs/
│   ├── PRD.md
│   ├── TRD.md
│   ├── API.md
│   ├── DATABASE.md
│   ├── SECURITY.md
│   └── RUNBOOK.md
├── .github/
│   └── workflows/
├── README.md
└── package.json
```

This structure is a starting point. Keep modules cohesive and avoid
creating folders that contain only one trivial file without a clear
reason.

## 6.2 State management

Use TanStack Query for server state, caching, mutations and
invalidation; Zustand for transient client/UI state such as selected
filters and temporary sheet state; Expo SQLite for durable offline
records and pending mutations; and SecureStore for secure
session-related values where required by the authentication SDK.

Do not duplicate the same server entity independently in multiple global
stores.

## 6.3 Data access layer

Screens MUST NOT call Supabase directly throughout the UI tree. Use
feature-level services/repositories:

``` text
Screen
  -> Feature hook
      -> Feature service/repository
          -> Supabase client or Edge Function
```

This improves testability, consistent error handling, provider
replacement and separation between screens and database schema.

## 6.4 Error handling

Use a shared error model:

``` ts
type AppError = {
  code: string;
  message: string;
  retryable: boolean;
  correlationId?: string;
};
```

Show user-friendly messages; log technical details without exposing
secrets or unnecessary personal data; retry only safe operations; use
idempotency keys for important event creation; and do not retry invalid
input or authorization failures indefinitely.

# 7. Backend and service architecture

## 7.1 Supabase responsibilities

  -----------------------------------------------------------------------
  Supabase capability                 TERRAVA use
  ----------------------------------- -----------------------------------
  Auth                                Registration, login and sessions

  PostgreSQL                          Core application data

  PostGIS                             Geographic points and proximity
                                      queries

  RLS                                 Per-user and per-trip authorization

  Realtime                            Trip collaboration and location
                                      events

  Storage                             Destination and user media

  Edge Functions                      AI, invitations, SOS dispatch and
                                      external API calls
  -----------------------------------------------------------------------

## 7.2 Backend rules

-   All important authorization MUST be enforced server-side using RLS
    and/or Edge Function checks.
-   Client-side visibility is not a security boundary.
-   Service-role credentials MUST only exist in trusted server
    environments.
-   Privileged operations MUST validate the authenticated user and
    relevant role.
-   External API calls SHOULD pass through provider adapters.
-   Use database migrations for schema changes.
-   Do not manually edit production schema without a migration.
-   Use transactions for multi-step database changes where consistency
    matters.

## 7.3 Edge Function responsibilities

  Function                Responsibility
  ----------------------- ------------------------------------------
  `create-trip-invite`    Create a secure invitation
  `accept-trip-invite`    Validate and accept an invitation
  `send-trip-update`      Validate and publish a leader update
  `create-sos-event`      Persist and dispatch an SOS event
  `acknowledge-sos`       Record an authorized acknowledgement
  `ai-travel-assistant`   Validate, retrieve context and call Groq
  `get-weather`           Call/cache configured weather provider
  `get-route`             Call configured routing provider
  `moderate-report`       Apply moderation actions
  `delete-account`        Coordinate account and data deletion

Function names are logical names; implementation may group related
operations where appropriate.

## 7.4 API conventions

Use a versioned logical API contract even if implementation uses
Supabase Data API, RPC and Edge Functions. Base path for custom
functions: `/api/v1` (logical convention).

Standard response:

``` json
{
  "data": {},
  "error": null,
  "meta": { "request_id": "server-generated-id" }
}
```

Standard error:

``` json
{
  "data": null,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The supplied data is invalid.",
    "details": {}
  },
  "meta": { "request_id": "server-generated-id" }
}
```

Do not expose database stack traces, provider secrets or internal
exception messages to clients.

## 7.5 Logical API inventory

  --------------------------------------------------------------------------------------------
  Method            Logical route                     Purpose           Access
  ----------------- --------------------------------- ----------------- ----------------------
  POST              `/auth/register`                  Register          Public

  POST              `/auth/login`                     Sign in           Public

  GET               `/users/me`                       Read own profile  Authenticated

  PATCH             `/users/me`                       Update own        Authenticated
                                                      profile           

  GET               `/destinations`                   Search/list       Public or
                                                      destinations      authenticated

  GET               `/destinations/:id`               Destination       Public or
                                                      details           authenticated

  GET               `/destinations/recommendations`   Recommendations   Authenticated

  POST              `/destinations/:id/save`          Save destination  Authenticated

  DELETE            `/destinations/:id/save`          Unsave            Authenticated
                                                      destination       

  GET               `/trips`                          List user's trips Authenticated

  POST              `/trips`                          Create trip       Authenticated

  GET               `/trips/:id`                      Trip details      Trip member

  PATCH             `/trips/:id`                      Update trip       Owner/leader

  DELETE            `/trips/:id`                      Cancel/delete     Owner
                                                      trip              

  POST              `/trips/:id/invites`              Create invitation Owner/leader

  POST              `/trip-invites/:code/accept`      Accept invitation Authenticated

  GET               `/trips/:id/itinerary`            Read itinerary    Trip member

  POST              `/trips/:id/itinerary`            Add item          Owner/leader

  PATCH             `/itinerary/:itemId`              Update item       Authorized member

  DELETE            `/itinerary/:itemId`              Delete item       Authorized member

  GET               `/trips/:id/comments`             Read comments     Trip member

  POST              `/trips/:id/comments`             Add comment       Trip member

  POST              `/trips/:id/updates`              Publish update    Owner/leader

  POST              `/trips/:id/location-sessions`    Start location    Self
                                                      sharing           

  DELETE            `/location-sessions/:id`          Stop location     Session owner
                                                      sharing           

  POST              `/trips/:id/sos`                  Create SOS event  Authenticated

  POST              `/sos/:id/acknowledge`            Acknowledge SOS   Authorized recipient

  GET               `/weather`                        Get weather       Public/authenticated

  POST              `/ai/chat`                        Ask assistant     Authenticated

  POST              `/reports`                        Submit incident   Authenticated
                                                      report            

  GET               `/notifications`                  List              Authenticated
                                                      notifications     

  PATCH             `/notifications/:id/read`         Mark notification Owner
                                                      read              
  --------------------------------------------------------------------------------------------

The actual endpoint implementation may use Supabase queries, RPCs or
Edge Functions. The logical contract and authorization rules must remain
consistent.

# 8. Database design

## 8.1 Database conventions

-   Primary keys: UUID.
-   Timestamps: UTC `timestamptz`.
-   User references: `auth.users.id`.
-   Geographic coordinates: PostGIS `geography(Point, 4326)` where
    spatial queries are needed.
-   Use foreign keys and appropriate delete behaviour.
-   Add indexes for common filters, joins and sorting.
-   Use database constraints for invariants that must never be violated.
-   Use `created_at` and `updated_at` on mutable entities.
-   Use soft deletion only where recovery, moderation or audit
    requirements justify it.
-   Store media paths, not arbitrary public URLs, when using managed
    object storage.
-   Avoid duplicate derived values unless there is a documented
    performance reason.

## 8.2 Core tables

### `profiles`

  Column                 Type          Notes
  ---------------------- ------------- -------------------------------
  `id`                   uuid          PK, references auth user
  `display_name`         text          Required
  `username`             text          Optional, unique when present
  `avatar_path`          text          Optional storage path
  `bio`                  text          Optional, length-limited
  `home_country_code`    char(2)       Optional
  `preferred_language`   text          e.g. `en`
  `timezone`             text          IANA timezone
  `created_at`           timestamptz   Required
  `updated_at`           timestamptz   Required

### `user_preferences`

  Column                      Type          Notes
  --------------------------- ------------- ---------------------------
  `user_id`                   uuid          PK/FK to profiles
  `interests`                 text\[\]      Curated interest codes
  `budget_band`               text          Optional controlled value
  `preferred_trip_duration`   text          Optional controlled value
  `travel_pace`               text          Optional controlled value
  `preferred_language`        text          Optional override
  `notification_settings`     jsonb         Validated schema
  `updated_at`                timestamptz   Required

### `destinations`

  Column                    Type                    Notes
  ------------------------- ----------------------- --------------------------------------
  `id`                      uuid                    PK
  `slug`                    text                    Unique
  `name`                    text                    Required
  `country_code`            char(2)                 Required
  `region`                  text                    Optional
  `location`                geography(Point,4326)   Required for map
  `short_description`       text                    Required
  `description`             text                    Optional
  `best_months`             smallint\[\]            Optional; validate 1--12
  `estimated_visit_hours`   numeric                 Optional
  `status`                  text                    `draft`, `published`, `archived`
  `source_metadata`         jsonb                   Attribution and verification details
  `created_at`              timestamptz             Required
  `updated_at`              timestamptz             Required

### `destination_media`

Fields: `id`, `destination_id`, `storage_path` or licensed external
media reference, `alt_text`, `caption`, `sort_order`, `source_name`,
`source_url`, `licence`, `created_at`.

### `destination_categories`

Fields: `id`, `name`, `slug`, `description`.

### `destination_category_map`

Fields: `destination_id`, `category_id`. Use a composite unique
constraint on `(destination_id, category_id)`.

### `saved_destinations`

Fields: `user_id`, `destination_id`, `created_at`. Use a composite
primary key or unique constraint on `(user_id, destination_id)`.

### `destination_reviews`

Fields: `id`, `destination_id`, `user_id`, `rating` (validated range,
e.g. 1--5), `body`, `status` (`pending`, `published`, `hidden`,
`rejected`), `created_at`, `updated_at`. Prevent duplicate active
reviews by the same user for the same destination unless review history
is explicitly supported.

### `trips`

Fields: `id`, `owner_id`, `title`, `description`, `start_date`,
`end_date`, `timezone`, `status`, `visibility`, `cover_path`,
`created_at`, `updated_at`, optional `deleted_at`. Validate
`end_date >= start_date`.

### `trip_members`

Fields: `trip_id`, `user_id`, `role` (`owner`, `leader`, `member`),
`membership_status` (`invited`, `accepted`, `declined`, `removed`,
`left`), `joined_at`, `created_at`, `updated_at`. Enforce one membership
row per `(trip_id, user_id)`. The owner must always have an owner
membership row.

### `trip_invites`

Fields: `id`, `trip_id`, `created_by`, `token_hash`, `expires_at`,
optional `max_uses`, `use_count`, `revoked_at`, `created_at`. Store a
hash of the invitation token, not the raw token. Validate expiry,
revocation and use count server-side.

### `itinerary_items`

Fields: `id`, `trip_id`, `title`, `description`, `item_date`, optional
`start_time`/`end_time`, optional `destination_id`, optional `location`,
`sort_order`, `created_by`, `updated_by`, `created_at`, `updated_at`.

### `trip_comments`

Fields: `id`, `trip_id`, `user_id`, `body`, optional `parent_id` for
future threaded replies, `created_at`, `edited_at`, `deleted_at`.
Validate length and sanitize rendered content; do not accept executable
markup.

### `trip_updates`

Fields: `id`, `trip_id`, `author_id`, `title`, `body`, `created_at`.

### `location_sharing_sessions`

Fields: `id`, `trip_id`, `user_id`, `started_at`, `expires_at`,
`stopped_at`, `status`, `consent_version`. A session MUST belong to a
trip member and the user who started it.

### `live_locations`

Fields: `id`, `session_id`, `user_id`, `trip_id`, `location` (geography
point), `accuracy_m`, `recorded_at`, `received_at`. Keep this table
private. Apply short retention and indexes for latest-location queries.
Do not expose it through public read policies.

### `emergency_contacts`

Fields: `id`, `user_id`, `name`, optional `relationship_label`,
`phone_number`, `country_code`, `is_verified`, `created_at`,
`updated_at`. Phone numbers are private personal data; restrict access
to the owner and explicitly authorized SOS workflows.

### `sos_events`

Fields: `id`, `created_by`, optional `trip_id`, `location`,
`location_accuracy_m`, `location_recorded_at`, optional `message`,
`status`, `created_at`, `resolved_at`.

### `sos_delivery_attempts`

Fields: `id`, `sos_event_id`, optional `recipient_user_id`, optional
`recipient_contact_id`, `channel`, `status`, `attempted_at`, optional
`provider_reference`, optional `error_code`. Do not store provider
secrets or sensitive response payloads.

### `weather_snapshots`

Fields: `id`, `location`, `provider`, `observed_at`, `fetched_at`,
`payload`, `expires_at`. Cache only needed fields where possible and
respect provider terms.

### `incident_reports`

Fields: `id`, `reporter_id`, `category`, `description`, `location`,
optional `occurred_at`, `status`, optional `moderated_by`, optional
`moderated_at`, `source_metadata`, `created_at`.

### `notifications`

Fields: `id`, `user_id`, `type`, `title`, `body`, `payload`, `read_at`,
`created_at`. Never place private information in a push payload that may
be visible on a lock screen; fetch details after authentication.

### `trip_memories`

Fields: `id`, `trip_id`, `user_id`, `title`, `caption`, `media_path`,
`visibility`, `created_at`, `updated_at`.

### `audit_logs`

Fields: `id`, `actor_id`, `action`, `resource_type`, `resource_id`,
`metadata`, `created_at`. Restrict access to authorized administrators.
Do not log passwords, access tokens or unnecessary precise location
data.

## 8.3 Important indexes

At minimum, evaluate indexes for:

-   `destinations(status, country_code)`.
-   `destinations(location)` using an appropriate GiST index.
-   `destinations(slug)` unique.
-   `trip_members(user_id, membership_status)`.
-   `trip_members(trip_id, membership_status)`.
-   `trips(owner_id, start_date)`.
-   `itinerary_items(trip_id, item_date, sort_order)`.
-   `trip_comments(trip_id, created_at)`.
-   `live_locations(session_id, recorded_at DESC)`.
-   `notifications(user_id, read_at, created_at DESC)`.
-   `incident_reports(status, created_at DESC)`.

Use query plans before adding many indexes. Every index adds write and
storage overhead.

## 8.4 Row Level Security policy matrix

RLS MUST be enabled for every table exposed through the client-facing
API.

  --------------------------------------------------------------------------------
  Table                         Read policy             Write policy
  ----------------------------- ----------------------- --------------------------
  `profiles`                    Authenticated user      User updates own profile
                                reads permitted profile 
                                fields                  

  `user_preferences`            Owner only              Owner only

  `destinations`                Published records       Admin only
                                public                  

  `destination_media`           Media for published     Admin only
                                destinations            

  `saved_destinations`          Owner only              Owner only

  `destination_reviews`         Published reviews       Authenticated author
                                public; own pending     creates/updates own review
                                review visible to       
                                author                  

  `trips`                       Owner and accepted      Owner/leader according to
                                members; public trips   field rules
                                only if explicitly      
                                supported               

  `trip_members`                Accepted trip members   Owner/leader or invitation
                                                        workflow

  `trip_invites`                Restricted; never       Owner/leader through
                                expose token hashes     server workflow

  `itinerary_items`             Accepted trip members   Owner/leader or configured
                                                        editor

  `trip_comments`               Accepted trip members   Accepted member creates
                                                        own comment

  `trip_updates`                Accepted trip members   Owner/leader

  `location_sharing_sessions`   Authorized members see  User starts/stops own
                                active session metadata session; server validates

  `live_locations`              Active trip members     Session owner through
                                only, while sharing is  validated workflow
                                active                  

  `emergency_contacts`          Owner and narrowly      Owner
                                scoped server workflow  

  `sos_events`                  Creator and authorized  Server-side
                                recipients              creation/acknowledgement

  `sos_delivery_attempts`       Restricted to event     Server-side only
                                creator/authorized      
                                admin as appropriate    

  `notifications`               Owner only              Server-side creation;
                                                        owner marks read

  `incident_reports`            Moderators and          Authenticated reporter
                                reporter; public only   creates own report
                                after approval          

  `trip_memories`               According to explicit   Owner of memory
                                visibility              

  `audit_logs`                  Authorized admin only   Server-side only
  --------------------------------------------------------------------------------

Policies must be tested with at least two unrelated user accounts and
multiple trip roles. A hidden UI button does not protect a database row.

# 9. Realtime architecture

## 9.1 Realtime use cases

Use realtime for new trip comments, trip announcements, itinerary
changes, member join/leave events, SOS status changes and active group
location updates.

## 9.2 Channel authorization

Use private trip-scoped channels; validate membership before allowing
subscription; revoke access when membership is removed; do not broadcast
to a global channel; keep payloads minimal; and do not include emergency
contact phone numbers in group broadcasts.

## 9.3 Location event strategy

High-frequency GPS samples should not all become permanent database
records.

1.  Device obtains a location sample under an active sharing session.
2.  Client validates timestamp and accuracy.
3.  Client sends an authenticated update to a server-side endpoint or
    authorized realtime channel.
4.  System broadcasts the latest location to authorized trip members.
5.  Database persists a throttled latest snapshot or selected samples
    for recovery.
6.  Old raw samples are deleted according to retention policy.

The exact broadcast/persistence approach must be load-tested against the
selected Supabase plan and current Realtime limits.

## 9.4 Reconnection

When a client reconnects, refresh the session if needed, rejoin only
authorized channels, fetch latest server state, do not replay stale
location samples as current, deduplicate events by stable event ID, and
show reconnecting/stale-data UI.

# 10. Offline-first behaviour and synchronisation

Offline support is core, but not every feature can function without a
network.

## 10.1 Offline capability matrix

  -----------------------------------------------------------------------
  Feature                             Offline behaviour
  ----------------------------------- -----------------------------------
  Saved destinations                  Read cached content

  Saved destination images            Read cached images if previously
                                      downloaded

  Trip overview                       Read last-synced trip data

  Itinerary                           Read cached itinerary

  Emergency contacts                  Read locally cached contacts
                                      protected by device security

  Last trip updates                   Read cached updates with timestamp

  Draft comments                      Save locally and submit when online

  Draft itinerary edits               Queue locally and sync when online

  Live location                       Local sample only; cannot reach
                                      remote members

  Push notifications                  Cannot be delivered through
                                      internet while offline

  AI assistant                        Unavailable unless a separately
                                      designed offline model exists

  Weather refresh                     Unavailable; show last cached data
                                      and timestamp

  SOS                                 Queue locally and clearly show it
                                      has NOT reached the server; provide
                                      direct call action where supported
  -----------------------------------------------------------------------

## 10.2 Local data store

Use Expo SQLite for cached destination records, saved destinations,
cached trip details, itinerary items, recent comments/updates, pending
user operations and sync metadata. Do not store long-lived
authentication secrets in ordinary SQLite tables.

## 10.3 Outbox pattern

Use a local pending-operation queue:

``` text
pending_operations
- id
- operation_type
- entity_type
- entity_id
- payload_json
- created_at
- retry_count
- last_error_code
- status
```

Each queued operation MUST have a stable client-generated ID or
idempotency key.

## 10.4 Synchronisation rules

-   Server state is authoritative for shared entities.
-   Local optimistic updates MUST be visibly reversible if rejected.
-   Retrying a create operation MUST NOT create duplicates.
-   Sync worker MUST use exponential backoff with a maximum retry
    interval.
-   Authorization failures MUST stop retrying and request user action.
-   Conflicts MUST be surfaced when automatic resolution could overwrite
    another user's work.
-   Last-write-wins may be acceptable for simple profile fields.
-   Trip membership, SOS, invitations and permissions require
    server-side validation and explicit state transitions.
-   Do not sync private data to a different signed-in account on the
    same device.

## 10.5 Conflict handling

For itinerary edits, include `updated_at` or a version number;
reject/flag an update if the server version changed since the local copy
was read; offer refresh/reapply rather than silently overwriting another
member's change.

For comments, use unique IDs and append-only creation where possible;
retry with idempotency keys.

For SOS, a queued offline SOS MUST remain visibly unsent until server
acknowledgement. Never label a locally queued event as delivered.

# 11. External integrations and licensing

All integrations MUST be accessed through replaceable adapters. Provider
selection and licence compliance are release gates.

  -----------------------------------------------------------------------
  Capability              Candidate               Technical caution
  ----------------------- ----------------------- -----------------------
  AI                      Groq API                Free-tier limits can
                                                  change; server-side
                                                  key, rate limits and
                                                  fallback required

  Weather                 Open-Meteo              Free API use is subject
                                                  to non-commercial
                                                  terms; verify
                                                  commercial licence
                                                  before commercial
                                                  operation

  Map rendering           MapLibre                Renderer only;
                                                  configure a tile/style
                                                  provider

  Map data                OpenStreetMap-derived   Follow OSM attribution
                          data                    and applicable data
                                                  licence

  Map tiles               Licensed tile provider  Public OSM tile servers
                          or self-hosted tiles    are not unlimited
                                                  production hosting

  Routing                 OSRM / GraphHopper or   Demo/public endpoints
                          licensed provider       are not a production
                                                  SLA

  Geocoding               Licensed geocoding      Follow usage policy,
                          provider or compliant   attribution and caching
                          self-hosted service     restrictions

  Push                    Expo Notifications with Delivery is
                          FCM/APNs configuration  best-effort; test real
                                                  devices and platform
                                                  settings

  Media                   Supabase Storage        Monitor storage, egress
                                                  and upload limits
  -----------------------------------------------------------------------

## 11.1 Provider adapter interfaces

``` ts
interface WeatherProvider {
  getForecast(input: {
    latitude: number;
    longitude: number;
    timezone: string;
  }): Promise<WeatherForecast>;
}

interface RoutingProvider {
  getRoute(input: {
    origin: Coordinate;
    destination: Coordinate;
    mode: "walking" | "cycling" | "driving";
  }): Promise<RouteResult>;
}

interface GeocodingProvider {
  searchPlaces(query: string): Promise<PlaceSearchResult[]>;
}
```

The app should not depend directly on a provider's raw response shape.

## 11.2 Cost controls

-   Cache weather and destination data.
-   Avoid repeated AI calls for identical requests.
-   Limit AI message length and request frequency.
-   Compress images before upload.
-   Use image dimensions appropriate to each screen.
-   Avoid high-frequency database writes for GPS.
-   Monitor storage, bandwidth, database and realtime usage.
-   Set provider quotas/alerts where available.
-   Keep a documented fallback when a free tier reaches its limit.

Free tiers are for development and limited usage, not a guaranteed
production cost model. Before launch, estimate monthly active users, map
tile loads, image egress, AI tokens, realtime connections and database
size.

# 12. Security, privacy and compliance

## 12.1 Authentication and secrets

-   Use the official Supabase client authentication flow.
-   Store session material using the supported secure-storage
    integration.
-   Never embed service-role keys, Groq keys or private provider
    credentials in the app.
-   Separate development, staging and production credentials.
-   Rotate any credential accidentally committed or exposed.
-   Restrict admin access and require strong authentication.

## 12.2 Authorization

-   Enable RLS on all client-exposed tables.
-   Enforce trip membership on every private trip operation.
-   Enforce owner/leader permissions server-side.
-   Validate all Edge Function inputs.
-   Use least privilege for database and storage access.
-   Test direct API access, not only UI flows.

## 12.3 Location privacy

Precise location is sensitive personal data.

-   Request permission only when the user activates a relevant feature.
-   Explain who can see location and for how long.
-   Make sharing opt-in and easy to stop.
-   Show a persistent sharing state.
-   Do not expose location to non-members.
-   Minimize retention.
-   Do not include precise coordinates in analytics or crash reports.
-   Provide a way to review active sharing sessions.
-   Stop sharing when the user revokes consent or the session expires.

## 12.4 Media security

Validate MIME type and file size; generate safe storage paths; use
private buckets for private user media; use signed URLs with limited
validity when private access is needed; prevent users from overwriting
another user's files; apply moderation/reporting for public content; and
strip unnecessary image metadata, including GPS EXIF, before public
sharing where practical.

## 12.5 Data retention and deletion

Create a retention schedule before public launch.

Initial proposed policy:

  -----------------------------------------------------------------------
  Data                                Proposed policy
  ----------------------------------- -----------------------------------
  Raw live location samples           Delete within 24 hours after
                                      sharing session ends

  Active SOS event                    Retain while unresolved and for a
                                      documented audit period after
                                      resolution

  Account profile                     Delete or anonymize after verified
                                      account-deletion workflow

  User media                          Delete when user deletes it,
                                      subject to documented backup
                                      lifecycle

  Audit logs                          Retain only for a defined
                                      operational/security period

  Weather cache                       Expire according to provider
                                      freshness and licence

  AI conversation history             Do not persist by default unless
                                      history is explicitly offered
  -----------------------------------------------------------------------

Exact SOS and audit retention durations are TBD and require
privacy/legal review.

## 12.6 Abuse prevention

Rate-limit sign-in, invitation creation, comments, reports, AI and SOS
endpoints; prevent invitation-code enumeration; validate uploaded
content; provide block/report mechanisms if user-to-user interaction
expands; moderate public incident reports; log administrative actions;
and add protections against repeated false SOS events without blocking
legitimate emergencies.

## 12.7 Security testing baseline

Use OWASP MASVS as a mobile security reference and OWASP ASVS/API
Security guidance for server-side review. At minimum, test broken
object-level authorization, insecure direct object references, RLS
bypass attempts, token leakage, excessive data exposure,
injection/unsafe rendering, file upload abuse, rate-limit bypass,
deep-link abuse, sensitive data in logs, insecure local storage and
realtime channel authorization.

# 13. Non-functional requirements

These are initial engineering targets. Validate them on representative
devices and real networks; they are not provider guarantees.

## 13.1 Performance

  -----------------------------------------------------------------------
  ID                                  Target
  ----------------------------------- -----------------------------------
  NFR-001                             Primary screens SHOULD render
                                      useful content promptly on a
                                      typical mid-range device.

  NFR-002                             Cached destination and trip screens
                                      SHOULD remain usable without a
                                      network.

  NFR-003                             Simple internal API reads SHOULD
                                      target p95 below 800 ms under
                                      agreed test load, excluding
                                      third-party provider latency.

  NFR-004                             Large lists MUST use pagination or
                                      virtualized rendering.

  NFR-005                             Images MUST be resized/compressed
                                      appropriately and lazy-loaded.

  NFR-006                             Animations SHOULD remain smooth on
                                      supported mid-range devices.

  NFR-007                             Location updates MUST be throttled
                                      to control battery and network use.
  -----------------------------------------------------------------------

## 13.2 Reliability

The app MUST recover from network interruption without losing confirmed
server data. Important mutations MUST be idempotent or protected from
duplicate submission. The app MUST show whether a critical action is
pending, accepted or failed. Provider outages MUST degrade only the
affected feature where possible. A weather-provider outage MUST NOT
prevent opening an itinerary. An AI-provider outage MUST NOT prevent
normal trip planning.

## 13.3 Scalability

Use indexed queries and pagination; avoid unbounded realtime
subscriptions; keep location updates separate from ordinary trip
comments; monitor database/query/storage usage; load-test trip channels
and location sharing before larger rollout; and extract services only
when measured load or team needs justify it.

## 13.4 Compatibility

At release, test current supported Android and iOS versions selected for
the Expo SDK, a low/mid-range Android device, a modern Android device, a
physical iPhone, different screen sizes/safe areas, permission denial
and changes in system settings, battery saver/background restrictions,
and slow/intermittent/no-network conditions.

## 13.5 Observability

Capture crashes and unhandled errors; track API/function failures and
latency; track notification dispatch outcomes, offline queue failures
and provider rate-limit responses; use request/correlation IDs; exclude
passwords, access tokens, precise location and emergency-contact details
from logs; and provide a restricted operational dashboard for unresolved
SOS events and moderation queues.

# 14. Testing strategy

## 14.1 Unit tests

Test date/time and timezone handling, trip status transitions,
permission/role checks, recommendation ranking, input validation,
offline queue state transitions, location freshness/accuracy rules, AI
response schema validation and provider adapter transformations.

## 14.2 Integration tests

Test authentication/session refresh, RLS policies for each role, trip
creation and membership, invitation expiry/revocation, itinerary
mutation/conflict detection, comment/update realtime events, storage
access rules, SOS persistence/notification dispatch, weather/routing
provider failure and account deletion.

## 14.3 End-to-end tests

1.  Register → complete onboarding → discover destination.
2.  Save destination → open saved list → view offline.
3.  Create trip → invite member → accept invitation.
4.  Add itinerary → member sees update.
5.  Start location sharing → authorized member sees location → owner
    stops sharing.
6.  Deny location permission → app continues with a clear limitation.
7.  Create SOS online → verify persisted event and delivery attempts.
8.  Create SOS offline → verify queued/unsent status and no false
    success message.
9.  Submit offline comment → reconnect → sync once.
10. Generate AI itinerary → validate structured output and assumptions.
11. Delete account → verify expected data deletion/anonymization.

## 14.4 Security tests

-   User A cannot read User B's private profile fields.
-   A non-member cannot read a private trip.
-   A removed member cannot continue receiving trip realtime events.
-   A trip member cannot access another member's private emergency
    contacts.
-   A user cannot acknowledge an unrelated SOS event.
-   A user cannot upload to another user's private storage path.
-   An ordinary client cannot execute admin operations.
-   No provider secret is present in the mobile or browser bundle.

## 14.5 Device and field tests

Location, maps, offline sync and notifications MUST be tested on
physical devices. Simulators alone are insufficient. Test app
backgrounded, OS-terminated, user force-stopped, GPS disabled,
approximate-only permission, permission revoked while sharing, battery
saver, network switching, extended offline period, device clock/timezone
changed, low storage and push permission denied.

# 15. Deployment and environments

## 15.1 Environments

Maintain separate `development`, `staging` and `production`
environments. Each MUST have separate Supabase credentials, storage
buckets, API keys and data. Never use production user data as casual
development seed data.

## 15.2 Environment variables

Example names only:

``` bash
EXPO_PUBLIC_SUPABASE_URL=
EXPO_PUBLIC_SUPABASE_ANON_KEY=

SUPABASE_SERVICE_ROLE_KEY=
GROQ_API_KEY=
WEATHER_PROVIDER_API_KEY=
ROUTING_PROVIDER_API_KEY=
GEOCODING_PROVIDER_API_KEY=

NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

Only variables explicitly intended for the client may use a public
prefix. Never expose service-role or provider secrets through
`EXPO_PUBLIC_` or `NEXT_PUBLIC_`. Use the currently supported
Expo/Supabase environment configuration approach. Validate required
variables at startup and fail safely when a required secret is missing.

## 15.3 CI/CD

Recommended pipeline:

1.  Install from lockfile.
2.  Run formatting and lint checks.
3.  Run TypeScript type checking.
4.  Run unit tests.
5.  Validate database migrations.
6.  Build the admin dashboard.
7.  Build mobile development/preview artifacts.
8.  Run integration tests against a test project.
9.  Promote to staging.
10. Require manual approval before production release.

Database migrations MUST be reviewed and applied in order. Back up
production data before risky schema changes where the selected plan
supports it.

## 15.4 Release channels

Use development builds for engineering, internal preview builds for
product testing, closed/beta testing for invited users and production
release only after acceptance criteria pass. A release MUST include a
rollback or mitigation plan for backend migrations and provider
configuration changes.

# 16. Delivery roadmap

The roadmap is dependency-based. Do not begin with every advanced
feature at once.

## Phase 0 --- Product and design foundation

Deliverables: finalize MVP scope; confirm design direction/tokens;
create mobile navigation map; design high-fidelity core screens; create
component library; confirm provider licences and development limits; set
up repository, environments and conventions.

Exit criteria: core flows are designed; design tokens/reusable
components are documented; development and staging projects are
configured.

## Phase 1 --- Application foundation

Deliverables: Expo + React Native + TypeScript setup;
navigation/authentication; profile/preferences; Supabase schema and
initial RLS; reusable UI components; error/loading/empty/offline states;
CI checks.

Exit criteria: user can register, sign in, sign out and update profile;
basic RLS tests pass; mobile builds run on physical Android and iOS test
devices.

## Phase 2 --- Destination discovery

Deliverables: destination schema/admin entry; destination list/search;
detail screen; media; save/unsave; rules-based recommendations; map
rendering and attribution.

Exit criteria: user can discover, view and save curated destinations;
content has source/licence metadata; map provider configuration is
replaceable.

## Phase 3 --- Trips and group collaboration

Deliverables: trip creation/editing; invitations; membership and roles;
itinerary builder; comments and leader updates; realtime trip events.

Exit criteria: two test users can create, join and collaborate on a
trip; non-members cannot access private trip data; realtime reconnect
and authorization tests pass.

## Phase 4 --- Offline foundation

Deliverables: SQLite local schema; destination/trip caching;
pending-operation outbox; reconnection/sync worker; conflict handling;
offline status UI.

Exit criteria: saved destinations and trip itineraries are readable
offline; draft comments/edits sync once after reconnection; app
distinguishes queued and confirmed operations.

## Phase 5 --- Safety and location

Deliverables: permission education; consent-based location sessions;
realtime group location; stale-location indicators; weather provider
adapter; safety centre; emergency contacts; SOS persistence and
notification attempts.

Exit criteria: sharing starts/stops explicitly; only authorized members
see locations; SOS state is accurate online/offline; notification
limitations are clear; physical-device battery/background tests pass.

## Phase 6 --- AI and memories

Deliverables: server-side Groq integration; structured itinerary
generation; rate limits/usage monitoring; trip photo uploads; trip
completion summary; shareable trip card.

Exit criteria: AI keys are server-side; invalid AI output is rejected or
safely handled; generated claims are labelled suggestions; private
memories are not publicly accessible.

## Phase 7 --- Beta hardening and launch

Deliverables: security review; accessibility review; performance
profiling; crash/error monitoring; privacy policy and terms; account
deletion; app store assets/release builds; operational runbook.

Exit criteria: all P0 acceptance criteria pass; no known critical
security issue remains; SOS/location/offline tested on physical devices;
provider licensing and launch costs reviewed; support and
incident-handling processes exist.

# 17. MVP acceptance criteria

The MVP is ready for controlled beta when all P0 requirements below
pass.

## Authentication and profile

-   [ ] A user can register, sign in, sign out and recover access.
-   [ ] A user can update profile and preferences.
-   [ ] A user can request account deletion.
-   [ ] Protected data is inaccessible to unauthenticated users.

## Discovery

-   [ ] Published destinations can be browsed and searched.
-   [ ] Destination details show available descriptions, images and
    location.
-   [ ] Users can save and unsave destinations.
-   [ ] Content attribution and publication status are stored.

## Trips

-   [ ] A user can create, edit and cancel a trip.
-   [ ] A user can invite another user.
-   [ ] An invitee can accept or decline.
-   [ ] Trip members can view permitted trip information.
-   [ ] Authorized users can add and edit itinerary items.
-   [ ] Members can post and read trip comments.

## Maps and location

-   [ ] Destination and trip locations display on a map.
-   [ ] Map attribution is visible.
-   [ ] Location permission is requested contextually.
-   [ ] Live sharing is off by default.
-   [ ] A user can start and stop sharing.
-   [ ] Unauthorized users cannot read live locations.
-   [ ] Stale locations are labelled as stale.

## Offline

-   [ ] Saved destinations and trip itineraries can be read offline
    after sync.
-   [ ] Offline drafts are retained locally.
-   [ ] Pending operations sync without duplicate creation.
-   [ ] Offline SOS is never displayed as successfully delivered.

## Safety and SOS

-   [ ] Safety data shows source and timestamp.
-   [ ] Community reports are distinguished from official information.
-   [ ] SOS requires explicit confirmation.
-   [ ] SOS events are persisted before notification attempts.
-   [ ] Failed/queued/attempted states are visible.
-   [ ] The app does not claim emergency help has been dispatched unless
    verified.

## Security and operations

-   [ ] RLS is enabled and tested for all client-exposed tables.
-   [ ] No service-role or AI provider secret exists in the client
    bundle.
-   [ ] Admin routes require authorization.
-   [ ] Upload permissions are tested.
-   [ ] Error monitoring is active.
-   [ ] Production provider terms and limits are reviewed.

# 18. Risks and mitigations

  -----------------------------------------------------------------------
  Risk                    Impact                  Mitigation
  ----------------------- ----------------------- -----------------------
  Free-tier limits change Service interruption or Provider adapters,
                          unexpected cost         usage monitoring,
                                                  fallback plan

  Public map endpoints    Map failure or policy   Use licensed provider
  are overloaded or       violation               or self-hosted tiles
  disallow production use                         

  Weather API             Commercial launch       Obtain licence or
  non-commercial          blocked                 switch provider before
  restriction                                     commercial use

  Background location     Missing or delayed      Clear UX, device
  restrictions            group locations         testing, stale-state
                                                  indicators

  Push notification       SOS or trip alert not   In-app state, retries,
  non-delivery            seen                    acknowledgement, direct
                                                  call option

  Inaccurate              User harm and loss of   Editorial verification,
  destination/safety      trust                   source timestamps,
  content                                         moderation

  AI hallucination        Incorrect itinerary or  Retrieval, validation,
                          travel claim            source labels and
                                                  explicit uncertainty

  RLS misconfiguration    Private user/trip data  Automated policy tests
                          exposure                and security review

  High image/map usage    Cost growth             Image optimisation,
                                                  caching and quotas

  Offline conflict        User changes            Outbox, version checks
                          overwritten             and explicit conflict
                                                  handling

  Overbuilding too early  Slow delivery and       Modular monolith and
                          maintenance burden      phased roadmap
  -----------------------------------------------------------------------

# 19. Open decisions before production

The following decisions are intentionally not hard-coded:

1.  **Brand design tokens:** final colours, fonts, radii and spacing
    values.
2.  **Authentication methods:** email/password, magic link, OTP and/or
    social sign-in.
3.  **Map tile provider:** select based on coverage, licence, usage and
    cost.
4.  **Geocoding provider:** select and test for target countries.
5.  **Routing provider:** select for supported travel modes and
    coverage.
6.  **Weather licence:** confirm commercial rights before commercial
    use.
7.  **Emergency data source:** choose a verified source for
    country-specific emergency numbers and official alerts.
8.  **SOS retention:** confirm legal, privacy and operational retention
    period.
9.  **Location retention:** confirm the proposed 24-hour post-session
    deletion policy.
10. **Supported OS versions:** set at release planning based on Expo SDK
    and target-device data.
11. **Launch geography:** choose initial countries for content
    verification and emergency-data coverage.
12. **Trip visibility:** decide whether public trips exist in MVP or all
    trips remain private/invitation-only.
13. **Reviews:** decide whether user reviews are included in the first
    public release.
14. **Commercial model:** define whether the product remains
    non-commercial during testing and when paid services may be
    introduced.

Do not treat an open decision as permission to use an arbitrary provider
or policy. Record the selected option, date, owner and rationale in an
Architecture Decision Record (ADR).

# 20. Architecture Decision Records (ADR) template

Use one short ADR for every important technical decision.

``` md
# ADR-001: [Decision title]

- Status: Proposed | Accepted | Superseded
- Date:
- Owner:

## Context
What problem or constraint requires a decision?

## Options considered
1. Option A
2. Option B
3. Option C

## Decision
What was selected?

## Consequences
Benefits, trade-offs, costs and risks.

## Review trigger
What future event or measurement should cause this decision to be reconsidered?
```

Suggested initial ADRs:

-   ADR-001: React Native + Expo for mobile.
-   ADR-002: Supabase as the initial backend platform.
-   ADR-003: PostgreSQL + PostGIS for application and geographic data.
-   ADR-004: MapLibre with a replaceable tile provider.
-   ADR-005: SQLite outbox for offline mutations.
-   ADR-006: Consent-based location-sharing sessions.
-   ADR-007: Server-side AI provider integration.

# 21. Definition of done

A feature is not complete merely because its happy path works on one
developer device.

A feature is done only when:

-   Requirements and permissions are documented.
-   UI states are implemented: loading, empty, error, offline and
    success.
-   Inputs are validated on client and server.
-   Authorization is enforced server-side.
-   Relevant RLS and integration tests pass.
-   Accessibility basics are implemented.
-   Analytics/logging do not expose sensitive data.
-   Offline behaviour is documented where applicable.
-   Provider failures are handled.
-   Physical-device testing is complete for native capabilities.
-   Documentation and migrations are updated.
-   Acceptance criteria are checked.

# 22. Recommended implementation order

For a small team or solo developer:

1.  Repository, Expo app, TypeScript and design tokens.
2.  Navigation, authentication and profile.
3.  Supabase migrations and RLS tests.
4.  Destination catalogue and discovery UI.
5.  Saved destinations and local caching.
6.  Trip creation and itinerary.
7.  Invitations, membership and comments.
8.  Realtime trip updates.
9.  Maps and provider adapters.
10. Offline outbox and conflict handling.
11. Location sharing.
12. Safety centre and weather.
13. SOS workflow.
14. AI assistant.
15. Trip memories and share cards.
16. Admin dashboard hardening and production release.

Do not implement every feature simultaneously. Build one complete
vertical slice at a time: UI → data model → service → authorization →
offline/error handling → tests.

# 23. Final technical baseline

The approved starting architecture for TERRAVA is:

-   **Mobile:** React Native + Expo + TypeScript.
-   **UI:** Custom design system using React Native StyleSheet,
    Reanimated and Gesture Handler.
-   **Navigation:** Expo Router.
-   **Server state:** TanStack Query.
-   **Local UI state:** Zustand.
-   **Offline:** Expo SQLite.
-   **Backend:** Supabase.
-   **Database:** PostgreSQL + PostGIS.
-   **Auth:** Supabase Auth.
-   **Realtime:** Supabase Realtime with private, authorized trip
    channels.
-   **Storage:** Supabase Storage.
-   **Server workflows:** Supabase Edge Functions.
-   **Maps:** MapLibre with a separately selected, licensed tile
    provider.
-   **Weather:** Provider adapter; Open-Meteo only within its permitted
    terms.
-   **Routing/geocoding:** Replaceable provider adapters.
-   **AI:** Groq through a server-side function.
-   **Admin:** Next.js + TypeScript.
-   **Architecture:** Modular monolith, free-first, with clear provider
    boundaries.

This baseline supports a polished mobile experience, a shared TypeScript
ecosystem, offline capability and core travel/group features without
introducing unnecessary infrastructure at the beginning.

**Implementation principle:** Build a reliable, beautiful and secure
core first. Add advanced real-time, safety and AI features only when
their permission, privacy, failure and operational behaviours are fully
tested.
