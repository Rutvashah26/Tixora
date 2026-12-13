# Tixora — Implemented Features Catalogue

What the post-refactor system actually does, feature by feature. Contracts and error codes are in [`routes.md`](./routes.md); product intent and PRD divergences are in [`prd.md`](./prd.md).

---

## 1. Auth and onboarding

- **Register** (`/register`): name/email/password with inline validation. Duplicate emails are rejected (409). Registration always creates a plain `user` — admin can never be self-assigned. On success the SPA immediately logs the new user in and lands on the events grid.
- **Log in** (`/login`): email/password; generic error message on any credential failure (no enumeration). Success stores the JWT + user profile in `localStorage` (`AuthContext`) and returns the user to their originally intended page.
- **Session handling:** every API call carries `Authorization: Bearer <token>`; tokens expire after ~60 minutes with no refresh flow (re-login required). Sign-out clears local storage client-side.
- **Guards:** unauthenticated users are redirected to `/login`; non-admins are redirected away from `/admin`. Backend role checks remain authoritative.

## 2. Login experience

- **Minimal header:** on the login route only, the layout collapses to a centred Tixora wordmark — no nav links, no sign-out chrome.
- **`DottedWaves` canvas (login only):** a decorative rolling dot-wave backdrop (two summed travelling sine waves per dot, colour blended trough→crest, `aria-hidden`, pointer-events-none). It honours `prefers-reduced-motion` (one static frame) and pauses when off-screen or the tab is hidden. The mask fades only the outermost edges so the violet shade stays **even across the whole page** — no empty white oval behind the card — blending with the lavender/peach page gradients.
- The sign-in card itself is a glass panel with field-level validation, a form-level error alert, and a toast on failure.

## 3. Events discovery (Home)

- **Hero:** large editorial headline ("Effortless Event Booking, Smarter Nights Out" — Instrument Serif italic accent), a **typewriter** subline ("Find your next night out — pick your seats and book in seconds.") that types/deletes/loops but renders statically under `prefers-reduced-motion`, a layered misty-mountain SVG scene, and inline venue wordmarks along the foot of the hero.
- **Search:** a connected pill search bar — one "Name or venue" query (partial, case-insensitive) plus from/to dates and min/max price — with a black Search CTA, a reset action, and a live result count.
  - **Debounced live search:** typing or changing any filter refreshes results after ~350 ms without pressing Search.
  - Past dates are blocked in the date inputs (`min` = today; `to` clamped to ≥ `from`), and price bounds clamp each other.
- **Availability toggle:** an "All events / Available only" segmented control above the search pill; "Available only" filters out sold-out events client-side.
- **Category chips:** filter chips (All Events, Concerts, Sports, Movies, Conferences, Comedy, Festivals, Exhibitions) sit **below the "Upcoming events" heading**, reflected in the `?category=` URL parameter and folded into every search.
- **Event cards:** poster banner, category badge, event code, name, venue, date/time (movies show "Showtimes daily · next 7 days"), **INR price** (movies prefixed "from"), and seats-left status with low-seat highlighting ("Only N seats left" under 20). The CTA reads "Showtimes" for movies, "Book tickets" otherwise, and is disabled with clear labels when sold out ("Sold out") or ended ("Event ended").
- **Perks row:** instant confirmation / transparent pricing / easy cancellation cards above the grid.
- **States:** skeleton grid while loading, error banner with retry, and an empty state ("No events match your filters" with a **Reset filters** button, or "No upcoming events").

## 4. Event posters (`eventArt`)

Every event gets artwork via `lib/eventArt.ts` (`eventPoster(event)`), also credited in `src/assets/posters/SOURCES.md`:

- **Resolution order:** specific event (normalised name substring match, e.g. contains "doomsday", "coldplay", "rann utsav") → category poster → generic "other" artwork. Admin-created variants of named events still match their poster.
- **Assets:** 20 images in `src/assets/posters/` — 14 specific (Avengers: Doomsday, Dune: Part Three, Eetha, Ramayana, Pushpa 2, Stree 2, Mughal-e-Azam, Sunidhi Chauhan, Aditya Gadhvi, Coldplay, Kapil Sharma, Zakir Khan, India vs Australia T20, Rann Utsav) and 6 generic fallbacks (concert, conference, comedy, sports, exhibition, other). Sources are documented per file in `SOURCES.md` (Wikipedia posters, Wikimedia Commons, Unsplash) with a note to replace files with licensed artwork as needed.
- **Letterbox presentation:** cards show the poster in full with `object-contain` over a blurred, enlarged (scaled, low-opacity) copy of itself filling the banner — portrait movie posters are never cropped while landscape artwork still fills the frame.
- **Reuse:** the same `eventPoster` feeds the movie booking modal header and the My Bookings list thumbnails, so artwork is consistent across discovery → booking → bookings.

Related deterministic movie dressing: `lib/movieMetadata.ts` derives a plausible certificate, runtime, genre set and tagline from the movie title (hash-based, same title → same metadata).

## 5. Booking flows per category

`BookingModal` loads live availability, then dispatches by category. The backend re-validates everything; the UI mirrors caps and hints for fast feedback. All flows share a ticket stepper, live total (INR), and confirm/cancel actions, and quantity-only booking (no metadata) remains available for every category.

| Category | Component | Metadata keys | Caps / capacities | Key errors surfaced |
|----------|-----------|---------------|-------------------|---------------------|
| **Movies** (`theatre`) | `components/movies/MovieBookingModal.tsx` | `template`, `showId`, `seats[]` (validator stamps `showDate`, `showTime`, `showStart`, `format`, `screen`) | 3-step flow (details → showtime → seats); 7-day × 3-show board; 60 seats/show; 10 tickets/booking; formats Standard +0.00, Dolby Atmos +2.50, LUXE +5.00 (₹ uplifts); started shows disabled; `fastFilling` ≤ 10 left | `SHOW_OUTSIDE_BOOKING_WINDOW`, `SHOW_ALREADY_STARTED`, `SHOW_SOLD_OUT`, seat errors |
| **Comedy** | `booking/SeatMapBookingModal.tsx` | `template`, `seats[]` | Front-Row Tables `FRONT-1..16` (crowd-work zone) + Standard Rows `STD-1..70`; 6 tickets max; **front-row seats require an even count of 2 or 4** | `FRONT_ROW_EVEN_REQUIRED`, `SEAT_ALREADY_BOOKED`, `TICKET_LIMIT_EXCEEDED` |
| **Concert** | `booking/ZoneStandBookingModal.tsx` (zone branch) | `template`, `zone`, `standingOnly?` | Zones: Fan Pit 20, GA Floor 100, VIP Lounge 20, Seated Balcony 60; Fan Pit requires standing-only acknowledgement; one zone per booking | `ZONE_REQUIRED`, `INVALID_ZONE`, `STANDING_ACK_REQUIRED`, `ZONE_CAPACITY_EXCEEDED` |
| **Sports** | `booking/ZoneStandBookingModal.tsx` (stand branch) | `template`, `stand`, `tier` | Stands north/south/east/west × tiers lower/upper, 20 per stand-tier; 8 tickets max; seats assigned together in the chosen block | `STAND_REQUIRED`, `INVALID_STAND`, `TIER_REQUIRED`, `INVALID_TIER`, `STAND_CAPACITY_EXCEEDED` |
| **Festival / Exhibition** | `booking/TimeSlotBookingModal.tsx` | `template`, `timeSlot` | Slots morning/afternoon/evening (cap 20) + all-day (cap 30); started slots disabled/rejected | `TIME_SLOT_REQUIRED`, `INVALID_TIME_SLOT`, `TIME_SLOT_STARTED`, `TIME_SLOT_CAPACITY_EXCEEDED` |
| **Conference** | `booking/StandardBookingModal.tsx` (conference branch) | `template`, `passType`, `attendeeName`, `organization?` | Passes: general / keynote / student; attendee name required; 20 tickets max | `PASS_TYPE_REQUIRED`, `INVALID_PASS_TYPE`, `ATTENDEE_NAME_REQUIRED`, `TICKET_LIMIT_EXCEEDED` |
| **Fallback (any other)** | `booking/StandardBookingModal.tsx` (general branch) | `template`, `note?` | Quantity stepper + optional note | §6 in `routes.md` |

Notes:

- In the movie flow, changing the show resets seat selection and ticket count; the ticket cap is `min(10, seatsAvailable, show.remaining)`.
- Sold seats/zones/slots from availability are rendered disabled; booking failures with stale-inventory codes remount the modal with fresh availability.
- After a successful booking: success toast, modal closes, event list reloads with decremented seats.

## 6. My Bookings

- Newest-first list of the signed-in user's bookings, each with event poster, name/venue, tickets, INR total, booked-at date, and a status badge (Confirmed / Confirmed · event started / Confirmed · show started / Cancelled).
- **Search box** filters client-side across event name, venue, booking id and event code, with a "N of M bookings" count.
- **Theme panel:** bookings render inside the landing-hero panel treatment, matching the home page's light editorial theme.
- **Metadata chips:** stored booking metadata is summarised into chips — seats, movie show (date · time · format), zone, stand · tier, time slot, pass type, attendee and organisation where present (`lib/bookingLabels.ts`). Quantity-only bookings show a plain/general-admission treatment.
- **Cancel:** shown only on confirmed bookings whose event (or booked show) has not started; behind a confirmation dialog. On success the booking updates in place, seats are released, and a toast confirms ("Booking cancelled and seats released").

## 7. Admin panel

- **Stats strip:** totals derived from the loaded catalogue (e.g. total seats, low-seat event count), above the management table.
- **Category filter chips** (All, Concerts, Sports, Movies, Conferences, Comedy, Festivals, Exhibitions) filter the admin list **in place** client-side — movies remain labelled "Movies" while filtering on the `theatre` category value.
- **CRUD:** create/edit via `EventForm` in a modal (edit deliberately omits seat inventory); duplicate-code and validation errors surface as toasts.
- **Add seats:** a dedicated modal accepting a positive whole number, with inline validation and toast feedback.
- **Delete guard:** deletion asks for confirmation first, and the backend blocks it (409 `EVENT_HAS_BOOKINGS`) whenever any booking exists for the event — confirmed or cancelled. The admin list loads via search-with-no-filters, so past events are manageable too.
- The nav link and `/admin` route are admin-only in the UI; `require_admin` enforces it server-side regardless.

## 8. Seed catalogue

`python -m app.seed` (from `backend/`, with `.env` configured) creates the admin (from `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD` — required to create a *new* admin) and **18 India-focused demo events** priced in ₹, across all seven categories.

December 2026 highlights:

| Event | Category | Date (IST) | Venue |
|-------|----------|-----------|-------|
| Avengers: Doomsday | theatre (Movies) | 17 Dec 2026 | PVR Cinemas, Ahmedabad |
| Dune: Part Three | theatre (Movies) | 18 Dec 2026 | INOX IMAX, Ahmedabad |
| Sunidhi Chauhan Live | concert | 19 Dec 2026 | Karnavati University Ground, Ahmedabad |
| Coldplay — Music of the Spheres | concert | 26 Dec 2026 | Narendra Modi Stadium, Ahmedabad |

The rest of the catalogue mixes relative-date events (conferences, the India–Australia T20, ISL football, comedy by Kapil Sharma and Zakir Khan, Rann Utsav, a handloom expo, and more film/theatre titles) with fixed-date Ahmedabad-headlined shows (Aditya Gadhvi, Eetha, Ramayana).

**Idempotent upsert:** demo events are keyed by `code`. Missing events are inserted; existing ones have their descriptive fields refreshed (name, venue, category, date, price) and seat inventory reset to **seed total minus already-booked (non-cancelled) tickets**, so re-seeding after renames/repricing never oversells or wipes bookings. The admin is likewise only created when missing.

## 9. Empty, error and loading states

- **Events:** `SkeletonGrid` while loading; `ErrorBanner` with a Try again action on failure (also toasted); `EmptyState` with Reset filters when filters match nothing.
- **Booking modal:** pulsing skeleton placeholders while availability loads; an error panel with the API message and a Try again button; stale-inventory booking errors refresh availability instead of leaving the user against dead state.
- **My Bookings / Admin:** error banners with retry, empty states when there is nothing to show, and inline form errors (add-seats amount, login/register fields).
- **Globally:** every API failure surfaces its backend message via toast and/or banner; a dead backend shows the client's `NETWORK_ERROR` guidance ("Cannot reach the API…").

## 10. Toasts and feedback conventions

- `ToastContext.push(message, tone)` renders bottom-positioned toasts (success = dark, error = rose, info = light), auto-dismissing after ~4.5 s, announced via `aria-live="polite"`.
- Used consistently for: sign-in success/failure, booking success/failure, cancellation, event create/update/delete, add-seats, and load failures.
- Dialogs: shared `Modal` (booking, forms, add-seats) and `ConfirmDialog` (cancel booking, delete event) with labelled controls and keyboard-visible focus.

## 11. Responsive and accessibility notes

- Mobile-first Tailwind layout: single-column grids collapse cleanly upward (`sm:` two-column, `lg:` three-column catalogue); the hero search pill stacks on small screens; category chips scroll horizontally.
- The header collapses nav labels to icons on small screens and hides the user-name pill below `md`.
- Booking modals are size-capped and scroll-safe on small viewports; seat maps/buttons carry descriptive labels.
- Motion respects `prefers-reduced-motion` (typewriter renders statically, dotted waves draw one frame, caret animation disabled), focus rings are visible via `:focus-visible`, and status/toast regions use ARIA roles (`role="alert"`, `aria-live`, `aria-pressed` on chips/toggles).
