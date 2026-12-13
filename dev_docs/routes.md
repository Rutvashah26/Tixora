# Tixora — Routes, Logic and Contracts

Reference for every backend endpoint (13 in total, including health), the validation and booking logic behind them, the error-code inventory, search semantics, and the frontend route/API surface. Layering background is in [`architecture.md`](./architecture.md).

All endpoints are mounted under `/api` in `app/main.py`. Every error uses the envelope:

```json
{ "error": { "code": "EVENT_CODE_EXISTS", "message": "An event with code X already exists" } }
```

Auth column key: **none** = public; **Token** = any authenticated user (`get_current_user`); **Admin** = admin only (`require_admin`).

---

## 1. Endpoint table (all 13)

| # | Method | Path | Auth | Layer chain |
|---|--------|------|------|-------------|
| 1 | POST | `/api/auth/register` | none | router → `AuthController` → `AuthService` → `UserRepository` |
| 2 | POST | `/api/auth/login` | none | router → `AuthController` → `AuthService` → `UserRepository` |
| 3 | GET | `/api/events` | Token | router → `EventController` → `EventService` → `EventRepository` |
| 4 | GET | `/api/events/search` | Token | router → `EventController` → `EventService` → `EventRepository` |
| 5 | POST | `/api/events` | Admin | router → `EventController` → `EventService` → `EventRepository` |
| 6 | PUT | `/api/events/{event_id}` | Admin | router → `EventController` → `EventService` → `EventRepository` |
| 7 | DELETE | `/api/events/{event_id}` | Admin | router → `EventController` → `EventService` → `EventRepository` |
| 8 | GET | `/api/events/{event_id}/availability` | Token | router → `EventController` → `AvailabilityService` → `EventRepository` + `BookingRepository` |
| 9 | POST | `/api/events/{event_id}/add-seats` | Admin | router → `EventController` → `EventService` → `EventRepository` |
| 10 | POST | `/api/events/{event_id}/book` | Token | router → `BookingController` → `BookingService` → `EventRepository` + `BookingRepository` |
| 11 | GET | `/api/bookings/me` | Token | router → `BookingController` → `BookingService` → `BookingRepository` |
| 12 | POST | `/api/bookings/{booking_id}/cancel` | Token | router → `BookingController` → `BookingService` → `BookingRepository` + `EventRepository` |
| 13 | GET | `/api/health` | none | declared inline in `app/main.py` (no controller/service) |

> **Route-order gotcha:** in `routers/events.py`, `GET /events/search` is registered **before** the templated routes. FastAPI matches in declaration order — if a `/{event_id}` route ever shadowed it, `search` would be parsed as an event id. There is intentionally **no single-event `GET /events/{id}`** endpoint.

---

## 2. Per-endpoint detail

### 2.1 Auth

**POST `/api/auth/register`** — 201 `UserOut`

- Request `RegisterRequest`: `{ name, email, password }`.
- Logic: email trimmed + lowercased; duplicate email → 409 `EMAIL_ALREADY_EXISTS` (pre-check, and a lost race surfaces as `DuplicateRecordError` → same 409); role is always forced to `user` (registration can never self-assign admin); password stored only as a bcrypt hash.
- Errors: 400 `VALIDATION_ERROR` (bad name/email/password), 409 `EMAIL_ALREADY_EXISTS`.

**POST `/api/auth/login`** — 200 `{ token, user }` (`AuthResponse`)

- Request `LoginRequest`: `{ email, password }`.
- Logic: lookup by normalised email + bcrypt verify; **any** failure (unknown email or wrong password) returns the same generic 401.
- Errors: 400 `VALIDATION_ERROR`, 401 `INVALID_CREDENTIALS`.

### 2.2 Events

**GET `/api/events`** (list upcoming) — 200 `EventOut[]`

- Only events with `dateTime > now` (injected clock), ordered `dateTime` ascending. Past events are excluded **here** (but included by search — see §5).

**GET `/api/events/search`** — 200 `EventOut[]`

- Query params: `q`, `name`, `venue`, `category`, `from`, `to`, `minPrice`, `maxPrice` (all optional, combined conjunctively, ordered by `dateTime` ascending). Full semantics in §5.
- Errors: 400 `VALIDATION_ERROR` (unparseable date, negative price — FastAPI query validation), 400 `INVALID_DATE_RANGE` / `INVALID_PRICE_RANGE` (service-level range checks), 401.

**POST `/api/events`** (create, Admin) — 201 `EventOut`

- Request `EventCreateRequest` (all fields required). Duplicate `code` → 409 `EVENT_CODE_EXISTS` (pre-check + `DuplicateRecordError` translation).

**PUT `/api/events/{event_id}`** (update, Admin) — 200 `EventOut`

- Request `EventUpdateRequest` (all fields optional — partial). Explicitly-provided `null` values are rejected by the controller with 400 `VALIDATION_ERROR` ("Provided fields cannot be null"). Changing `code` to another event's code → 409 `EVENT_CODE_EXISTS`; keeping its own code is allowed. Missing event → 404 `EVENT_NOT_FOUND`. Note the admin UI deliberately omits `seatsAvailable` from edits (inventory changes go through add-seats), though the API still accepts a valid value.

**DELETE `/api/events/{event_id}`** (Admin) — 204 (empty body)

- Blocked with 409 `EVENT_HAS_BOOKINGS` if **any** booking exists for the event — confirmed **or cancelled** (`count_bookings` counts all booking rows). This is the implemented behaviour, slightly stricter than "confirmed only" (see `prd.md`). Missing event → 404.

**GET `/api/events/{event_id}/availability`** — 200 `AvailabilityOut`

- Returns the live read model: `template` (the category), `seatsAvailable`, `soldSeats`, `zones[]`, `stands[]` (with nested `tiers[]`), `timeSlots[]`, `passTypes[]`, and for movies `shows[]` (next 7 days × 3 slots). Only **confirmed** bookings count, so cancelling immediately frees capacity. Per-category construction is in §4. Missing event → 404 `EVENT_NOT_FOUND`.

**POST `/api/events/{event_id}/add-seats`** (Admin) — 200 `EventOut`

- Request `{ seats }` — a positive whole number (`StrictInt gt=0`). Increments `seatsAvailable`. Missing event → 404.

### 2.3 Bookings

**POST `/api/events/{event_id}/book`** — 201 `BookingOut`

- Request `BookingRequest`: `{ tickets, metadata? }`. `tickets` must be a whole number ≥ 1 (`StrictInt` — decimals/strings/null are rejected by schema validation before any logic runs).
- Logic chain (all in `BookingService.book`):
  1. Load event `FOR UPDATE` → 404 `EVENT_NOT_FOUND` if missing.
  2. Build a `BookingContext` (now, event datetime, confirmed bookings' metadata).
  3. `validate_booking_metadata(category, metadata, tickets, context)` — category rules run **before** any seat change.
  4. Started check: for movie bookings the booked showtime decides; otherwise `event.dateTime <= now` → 400 `EVENT_ALREADY_STARTED`.
  5. Pricing: `unit_price` = event price (+ movie format uplift when a `showId` is present); `total_price = (unit_price × tickets)` quantised to 2dp and **snapshotted** on the booking — later price edits never change it.
  6. Atomic `decrement_seats` (conditional UPDATE) → `None` means insufficient → 409 `INSUFFICIENT_SEATS`, seats untouched.
  7. Insert the confirmed booking (with normalised metadata, or `null` when omitted).
- Errors: 400 `VALIDATION_ERROR` (schema), 400 category codes (§6), 400 `EVENT_ALREADY_STARTED`, 401, 404, 409 `INSUFFICIENT_SEATS`.

**GET `/api/bookings/me`** — 200 `BookingOut[]` (newest first)

- The current user's bookings only, each embedding an `EventSummary`. `metadata` echoes the stored booking metadata or `null`.

**POST `/api/bookings/{booking_id}/cancel`** — 200 `BookingOut`

- Logic: load `FOR UPDATE` → 404 `BOOKING_NOT_FOUND`; not the owner → 403 `FORBIDDEN`; already cancelled → 409 `BOOKING_ALREADY_CANCELLED` (seats are never restored twice); started check (booked show start for movies → 409 `SHOW_ALREADY_STARTED`; otherwise event start → 409 `EVENT_ALREADY_STARTED`); then set `status=cancelled`, stamp `cancelled_at`, restore seats to the event counter exactly once, and save. Availability counts confirmed bookings only, so category capacity frees up immediately too.

### 2.4 Health

**GET `/api/health`** — 200 `{ "status": "ok" }`, declared directly in `main.py` (no auth, no layers).

---

## 3. Validation rules (schema level)

| Schema | Fields and rules |
|--------|------------------|
| `RegisterRequest` | `name` trimmed, 1–100 chars; `email` valid email format; `password` 8–72 chars **and** ≤ 72 UTF-8 bytes (bcrypt limit). |
| `LoginRequest` | `email` valid format; `password` 1–72 chars. |
| `EventCreateRequest` | `code` trimmed 1–50; `name`/`venue` trimmed 1–200; `category` must be a valid `EventCategory`; `dateTime` normalised to aware UTC; `ticketPrice` decimal ≥ 0, max 10 digits, 2 decimal places; `seatsAvailable` strict int ≥ 0. |
| `EventUpdateRequest` | Same constraints per field, all optional; omissions mean "unchanged", explicit nulls are rejected by the controller. |
| `AddSeatsRequest` | `seats` strict int > 0. |
| `BookingRequest` | `tickets` strict int ≥ 1 (rejects `1.5`, `"2"`, `null`, missing); `metadata` optional JSON object. |
| Search query | `from`/`to` ISO-8601 (blank = unbounded; naive treated as UTC); `minPrice`/`maxPrice` decimals ≥ 0. |

Schema failures surface as 400 `VALIDATION_ERROR` with the first field error as the message (central handler in `main.py`).

---

## 4. Availability and booking logic per category

`metadata` is optional for backwards compatibility (quantity-only booking). When present it **must** be an object whose `template` equals the event category, or the request is rejected with `BOOKING_TEMPLATE_MISMATCH`. Validation always runs before seat deduction, so a rejected request never mutates inventory. The single `seats_available` counter is decremented for every successful booking regardless of category; category caps below are additional template-level limits computed from confirmed bookings, and availability "remaining" values are clamped by the counter (`min(capacity − used, seatsAvailable)`).

Pricing context: prices are Indian rupees (₹), displayed with `en-IN` INR formatting. `totalPrice = unitPrice × tickets`, snapshotted at booking time. Only movies adjust the unit price (format uplifts below); for every other category `unitPrice` is simply the event's `ticketPrice`.

### 4.1 Movies (`theatre` category, presented as "Movies")

- **Dispatch:** the `theatre` category is presented to users as **Movies** (frontend label, hero, chips). No `showId` + seat metadata keeps the legacy theatre seat-map behaviour for older clients.
- **Showtimes:** 3 slots per day — 10:30 AM (Standard, +0.00), 3:15 PM (Dolby Atmos, +2.50), 8:30 PM (LUXE, +5.00) — over a rolling **7-day window** including today. `showId` format: `YYYY-MM-DDTHH:MM`.
- **Capacity:** 60 seats per show (per-show, computed from that show's confirmed bookings), additionally clamped by the event counter. Each show keeps its own sold-seat set, so the same seat can be sold for a later show. `fastFilling` when 1–10 seats remain.
- **Ticket cap:** 10 per booking (theatre seat-layout limit). Seats must be valid theatre labels (rows A–H across Orchestra / Grand Circle / Royal Balcony), unique within the booking, not already sold for that show, and exactly `tickets` long if supplied.
- **Normalised metadata:** `showId`, `showDate`, `showTime`, `showStart`, `format`, `screen` ("Screen 1") are stamped by the validator.
- **Errors:** `INVALID_SHOW_ID`, `INVALID_SHOW_TIME`, `SHOW_OUTSIDE_BOOKING_WINDOW`, `SHOW_ALREADY_STARTED`, `SHOW_SOLD_OUT`, plus the generic seat errors (§6).

### 4.2 Comedy (`comedy`)

- **Layout:** Front-Row Tables `FRONT-1..16` and Standard Rows `STD-1..70`.
- **Ticket cap:** 6 per booking.
- **Front-row rule:** if any selected seat is a `FRONT-…` seat, the ticket count must be **even and ≤ 4** (2 or 4) — otherwise `FRONT_ROW_EVEN_REQUIRED`.
- Seats follow the generic seat rules (valid label, unique, not taken, count matches `tickets`).

### 4.3 Concert (`concert`)

- **Metadata:** `zone` required — one of `fan_pit` (20), `ga_floor` (100), `vip_lounge` (20), `seated_balcony` (60).
- **Fan Pit** needs `standingOnly: true` acknowledgement, else `STANDING_ACK_REQUIRED`.
- Zone capacity is enforced against confirmed bookings for that zone (`ZONE_CAPACITY_EXCEEDED`).

### 4.4 Sports (`sports`)

- **Metadata:** `stand` required (`north`, `south`, `east`, `west`) + `tier` required per stand (`lower` / `upper`, capacity 20 each).
- **Ticket cap:** 8 per booking (`TICKET_LIMIT_EXCEEDED`).
- Stand/tier capacity enforced against confirmed bookings (`STAND_CAPACITY_EXCEEDED`).

### 4.5 Festival / Exhibition (`festival`, `exhibition`)

- **Metadata:** `timeSlot` required — `morning` (10 AM–1 PM, cap 20), `afternoon` (1–4 PM, cap 20), `evening` (4–8 PM, cap 20), `all-day` (cap 30).
- A slot that has already started (slot start on the event day ≤ now) is rejected (`TIME_SLOT_STARTED`); capacity errors are `TIME_SLOT_CAPACITY_EXCEEDED`.

### 4.6 Conference (`conference`)

- **Metadata:** `passType` required (`general`, `keynote`, `student`) and `attendeeName` required (non-blank); `organization` is optional and passed through.
- **Ticket cap:** 20 per booking. No capacity pool — passes are types, not inventory (the event counter still governs).

### 4.7 Theatre without a show (legacy path)

`theatre` metadata without `showId` validates against the theatre seat layout only (10-ticket cap, seat rules) and uses the base price — the behaviour older clients depend on.

---

## 5. Search semantics

`GET /api/events/search` (controller parses → `EventSearchFilters` → repository):

| Param | Semantics |
|-------|-----------|
| `q` | Free text: substring match (`ILIKE %q%`) against event **name OR venue**, case-insensitive. Blank/absent = unbounded. |
| `name` | Substring match on name only. |
| `venue` | Substring match on venue only. |
| `category` | Exact match against the 7-value enum. |
| `from` / `to` | Inclusive `dateTime >= from` / `dateTime <= to` bounds (ISO-8601; `Z` accepted; naive treated as UTC). |
| `minPrice` / `maxPrice` | Inclusive price bounds (`ticketPrice >= minPrice` / `<= maxPrice`). |

All supplied filters combine conjunctively (AND). Results are ordered by `dateTime` ascending. Unlike the upcoming list, **search does not exclude past events** — the home page's date inputs block past dates in the UI, and the admin panel relies on search-with-no-filters to list everything.

Service-level range validation: `from > to` → 400 `INVALID_DATE_RANGE`; `minPrice > maxPrice` → 400 `INVALID_PRICE_RANGE`. Unparseable bounds → 400 `VALIDATION_ERROR` from the controller's ISO parser.

The SPA drives search live: `SearchFilters` debounces input changes (350 ms) and folds the URL `category` param into every search; "Available only" is a client-side filter on `seatsAvailable > 0` applied on top of the returned list.

---

## 6. Error-code inventory

Status is determined by the `AppError` subclass that raises the code, so the same code can appear with different statuses in different operations (noted where relevant). All booking-metadata validation errors are `ValidationError` → **400** unless stated.

### 6.1 Framework / generic

| Code | Status | Source |
|------|--------|--------|
| `VALIDATION_ERROR` | 400 | Schema validation handler; controller date parsing; explicit-null update check |
| `BAD_REQUEST` | 400 | Starlette HTTP exception mapping (base `AppError` default) |
| `UNAUTHORIZED` | 401 | Missing/invalid/expired token, unknown token subject |
| `FORBIDDEN` | 403 | Non-admin on admin routes; cancelling another user's booking |
| `NOT_FOUND` | 404 | Starlette HTTP exception mapping |
| `METHOD_NOT_ALLOWED` | 405 | Starlette HTTP exception mapping |
| `CONFLICT` | 409 | Starlette HTTP exception mapping / base conflict default |
| `ERROR` | varies | Fallback code for unmapped HTTP errors (backend) and missing envelope codes (frontend) |

### 6.2 Domain codes

| Code | Status | Meaning |
|------|--------|---------|
| `INVALID_CREDENTIALS` | 401 | Login failed (unknown email or wrong password — deliberately indistinguishable) |
| `EMAIL_ALREADY_EXISTS` | 409 | Registration with an already-registered email |
| `EVENT_NOT_FOUND` | 404 | Event id does not exist |
| `BOOKING_NOT_FOUND` | 404 | Booking id does not exist |
| `EVENT_CODE_EXISTS` | 409 | Create/update would duplicate an event `code` |
| `EVENT_HAS_BOOKINGS` | 409 | Delete blocked: the event has bookings (any status) |
| `INVALID_DATE_RANGE` | 400 | Search `from` after `to` |
| `INVALID_PRICE_RANGE` | 400 | Search `minPrice` above `maxPrice` |
| `EVENT_ALREADY_STARTED` | 400 on book / 409 on cancel | Event start time has passed |
| `INSUFFICIENT_SEATS` | 409 | Atomic seat decrement failed (counter too low) |
| `BOOKING_ALREADY_CANCELLED` | 409 | Cancel attempted on an already-cancelled booking |
| `SHOW_ALREADY_STARTED` | 400 (book validation) / 409 (cancel) | The booked/selected movie showtime has started |

### 6.3 Booking-metadata codes (all 400)

| Group | Codes |
|-------|-------|
| Shape | `INVALID_BOOKING_METADATA`, `BOOKING_TEMPLATE_MISMATCH` |
| Seats (theatre/comedy) | `TICKET_LIMIT_EXCEEDED`, `SEAT_COUNT_MISMATCH`, `INVALID_SEAT_LABEL`, `DUPLICATE_SEAT`, `SEAT_ALREADY_BOOKED`, `FRONT_ROW_EVEN_REQUIRED` |
| Movies | `INVALID_SHOW_ID`, `INVALID_SHOW_TIME`, `SHOW_OUTSIDE_BOOKING_WINDOW`, `SHOW_ALREADY_STARTED`, `SHOW_SOLD_OUT` |
| Concert | `ZONE_REQUIRED`, `INVALID_ZONE`, `STANDING_ACK_REQUIRED`, `ZONE_CAPACITY_EXCEEDED` |
| Sports | `STAND_REQUIRED`, `INVALID_STAND`, `TIER_REQUIRED`, `INVALID_TIER`, `STAND_CAPACITY_EXCEEDED` |
| Festival/Exhibition | `TIME_SLOT_REQUIRED`, `INVALID_TIME_SLOT`, `TIME_SLOT_STARTED`, `TIME_SLOT_CAPACITY_EXCEEDED` |
| Conference | `PASS_TYPE_REQUIRED`, `INVALID_PASS_TYPE`, `ATTENDEE_NAME_REQUIRED` |

### 6.4 Frontend-only codes

| Code | Status | Meaning |
|------|--------|---------|
| `NETWORK_ERROR` | 0 | Transport failure in the axios client (no response received) — "Cannot reach the API. Is the backend running?" |

---

## 7. Frontend routes, guards and pages

Defined in `frontend/src/App.tsx` under a shared `<Layout>`:

| Path | Page | Guard | Notes |
|------|------|-------|-------|
| `/login` | `LoginPage` | Public (redirects to `/` if already authenticated) | Minimal Tixora-only header; `DottedWaves` canvas behind the card. |
| `/register` | `RegisterPage` | Public | On success the SPA logs in immediately. |
| `/` (index) | `HomePage` | `ProtectedRoute` | Hero + live search + category chips (URL `?category=`) + event grid + booking modals. |
| `/bookings` | `MyBookingsPage` | `ProtectedRoute` | Own bookings, newest first, with search + cancel. |
| `/admin` | `AdminPage` | `ProtectedRoute adminOnly` | Stats, category filter chips, CRUD, add-seats, guarded delete. |
| `*` | — | — | Redirects to `/` (replace). |

`ProtectedRoute` behaviour: unauthenticated → redirect `/login` preserving the intended path in location state (login returns there); authenticated non-admin on an admin route → redirect `/`. These guards are UX only — the backend re-checks authentication and role on every request.

Booking modal dispatch (`components/BookingModal.tsx`): fetches `GET /events/{id}/availability` with loading-skeleton and error-with-retry states, then renders `MovieBookingModal` for `theatre`, otherwise dispatches by `bookingTemplateKind`: `seatmap` → `SeatMapBookingModal` (comedy), `zone` → `ZoneStandBookingModal` (concert/sports), `timeslot` → `TimeSlotBookingModal` (festival/exhibition), `standard` → `StandardBookingModal` (conference / fallback).

---

## 8. Frontend API functions

`frontend/src/api/client.ts` (axios). All functions are typed and return promises; tokens are passed explicitly and attached as `Authorization: Bearer <token>`.

| Function | Endpoint | Notes |
|----------|----------|-------|
| `registerUser({name,email,password})` | POST `/auth/register` | Returns `User` (no token — caller logs in next). |
| `loginUser({email,password})` | POST `/auth/login` | Returns `{ token, user }`. |
| `listEvents(token)` | GET `/events` | Upcoming events. |
| `searchEvents(token, filters)` | GET `/events/search` | Drops empty/undefined params; used by search and by Admin (empty filters = all events). |
| `fetchAvailability(token, eventId)` | GET `/events/{id}/availability` | Powers every booking modal. |
| `createEvent(token, input)` | POST `/events` | Admin. |
| `updateEvent(token, eventId, partial)` | PUT `/events/{id}` | Admin. |
| `deleteEvent(token, eventId)` | DELETE `/events/{id}` | Admin; resolves on 204. |
| `addSeats(token, eventId, seats)` | POST `/events/{id}/add-seats` | Admin; sends `{ seats }`. |
| `bookTickets(token, eventId, tickets, metadata?)` | POST `/events/{id}/book` | Omits `metadata` entirely when not supplied (quantity-only booking). |
| `listMyBookings(token)` | GET `/bookings/me` | Newest first. |
| `cancelBooking(token, bookingId)` | POST `/bookings/{id}/cancel` | — |

**`ApiError` mapping:** HTTP failures become `ApiError(status, code, message)` with `code`/`message` read from the backend `{error:{...}}` envelope (`ERROR` fallback). Transport failures (no response) become `ApiError(0, "NETWORK_ERROR", …)`. A **204** response is treated as success resolving to `undefined` (no body parsing). Pages check `instanceof ApiError` to surface `message` in toasts/banners, and `HomePage` additionally reacts to specific codes (`INSUFFICIENT_SEATS`, `SEAT_ALREADY_BOOKED`, `ZONE_CAPACITY_EXCEEDED`, `STAND_CAPACITY_EXCEEDED`, `TIME_SLOT_CAPACITY_EXCEEDED`, `TIME_SLOT_STARTED`) by remounting the booking modal with fresh availability.
