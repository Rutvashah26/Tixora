# Tixora — Event Ticket Booking System

A full-stack Event Ticket Booking System, branded **Tixora**, built test-first from the Incubyte TDD Kata PRD.

Users browse upcoming events, search and filter them, book tickets, and cancel their own
bookings. Admins manage events and seat inventory. The backend enforces every business rule;
the React SPA mirrors those rules in the UI.

- **Backend:** Python 3.14 · FastAPI · SQLAlchemy 2 · PostgreSQL · JWT · bcrypt
- **Frontend:** React 19 · TypeScript · Vite · Tailwind CSS 4 · lucide-react
- **Backend tests:** pytest (unit + integration against a real PostgreSQL test database)
- **Frontend tests:** Vitest + React Testing Library

---

## Contents

1. [Features](#features)
2. [Architecture](#architecture)
3. [Local setup](#local-setup)
4. [API](#api)
5. [Screenshots](#screenshots)
6. [Business rules and assumptions](#business-rules-and-assumptions)
7. [Testing](#testing)
8. [TDD process](#tdd-process)
9. [My AI Usage](#my-ai-usage)
10. [Deliverables checklist](#deliverables-checklist)

---

## Features

| Area | What works |
|------|------------|
| Auth | Register, log in, JWT bearer auth, role-based access (`user` / `admin`), bcrypt password hashing |
| Events | Admin create / update / delete, unique event codes, upcoming list sorted by date, add seats |
| Search | One name-or-venue query (partial, case-insensitive) that refreshes live as you type, plus category, date range (past dates blocked) and min/max price |
| Booking | Live availability per category: cinema showtimes + seat maps, comedy seat maps, concert zones, sports stands + tiers, festival/exhibition time slots, conference passes, plus quantity-only fallback, live total, low-seat warning, atomic seat decrement, price snapshot |
| My bookings | Newest-first list with event summary, seat/zone/stand/slot/pass metadata badges, status and cancellation |
| Cancellation | Owner only, before the event (or booked cinema show) starts, exactly once, seats and category capacity restored |
| UX | Light editorial theme (warm paper, Instrument Serif accents, Inter) with a movie-first layout, category chips, atmospheric hero, responsive mobile-first design, loading skeletons, toasts, inline validation, empty/error states and accessible dialogs |

---

## Architecture

```
backend/
  app/
    routers/        HTTP layer: parse request, call service, shape response
    services/       Business rules (AuthService, EventService, BookingService, AvailabilityService)
    repositories/   All SQLAlchemy access behind Protocols (dependency inversion)
    models.py       SQLAlchemy models
    schemas.py      Pydantic request/response models (camelCase JSON)
    errors.py       Typed domain errors mapped to HTTP in one place
    booking_templates.py Category layouts, zones/stands/slots/passes, metadata and availability
    security.py     bcrypt hashing and JWT issue/verify
    clock.py        Injected clock (SystemClock / FrozenClock) for date rules
    dependencies.py FastAPI dependency wiring + auth/role guards
  migrations/       Alembic migrations
  tests/unit/       Fast, fake-repository tests (business rules)
  tests/integration/ Endpoint tests against a real PostgreSQL test DB

frontend/
  src/api/          Fetch client and shared types (including availability)
  src/context/      Auth and toast providers
  src/components/   Layout, guards, event card, search, dialogs and booking modal orchestrator
  src/components/booking/ Shared seat picker, actions, ticket stepper and category booking templates
  src/components/movies/ Movie poster art, showtime board and the three-step movie booking flow
  src/pages/        Login, Register, Home, My bookings, Admin
  src/lib/          Formatting, seat layouts, metadata labels and availability helpers
```

Request flow: **router → service → repository → PostgreSQL**. Services never import FastAPI;
repositories never contain business rules; domain errors are translated to the PRD's JSON error
shape by a single exception handler.

### Error shape

Every error returns:

```json
{ "error": { "code": "EVENT_CODE_EXISTS", "message": "An event with code X already exists" } }
```

---

## Local setup

### 1. PostgreSQL role and databases

Run once as the PostgreSQL superuser (replace the password if you like, then mirror it in `.env`):

```sql
CREATE ROLE ticket_app LOGIN PASSWORD 'ticket_app_pw';
CREATE DATABASE ticket_booking OWNER ticket_app;
CREATE DATABASE ticket_booking_test OWNER ticket_app;
```

On Windows:

```powershell
psql -U postgres -h 127.0.0.1 -c "CREATE ROLE ticket_app LOGIN PASSWORD 'ticket_app_pw';"
psql -U postgres -h 127.0.0.1 -c "CREATE DATABASE ticket_booking OWNER ticket_app;"
psql -U postgres -h 127.0.0.1 -c "CREATE DATABASE ticket_booking_test OWNER ticket_app;"
```

Alternatively, run the bundled container on **port 5433** and point both URLs at it:

```bash
docker compose up -d
```

### 2. Backend

```powershell
cd backend
py -3.14 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
alembic upgrade head
python -m app.seed
uvicorn app.main:app --reload
```

- API: <http://127.0.0.1:8000>
- Interactive docs: <http://127.0.0.1:8000/docs>
- Seeded admin: `admin@example.com` / `AdminPass123!` (from `.env`)
- Seeded demo events: 17 upcoming events across all seven categories

### 3. Frontend

```powershell
cd frontend
npm install
npm run dev
```

The SPA runs at <http://localhost:5173> and calls `http://127.0.0.1:8000/api` by default.
Override with `VITE_API_URL` if needed. The backend's CORS origin list is controlled by
`CORS_ORIGINS` in `.env`.

### Environment variables

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | Application database |
| `TEST_DATABASE_URL` | Real database used by integration tests (truncated between tests) |
| `JWT_SECRET` | HMAC signing secret (never commit a real one) |
| `JWT_ALGORITHM` | Defaults to `HS256` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Token lifetime |
| `BCRYPT_ROUNDS` | Work factor (tests use 4 for speed) |
| `CORS_ORIGINS` | Comma-separated allowed origins |
| `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD` | Seed admin account |

---

## API

| Method | Path | Auth | Success | Key errors |
|--------|------|------|---------|------------|
| POST | `/api/auth/register` | none | 201 | 400, 409 |
| POST | `/api/auth/login` | none | 200 | 400, 401 |
| POST | `/api/events` | Admin | 201 | 400, 401, 403, 409 |
| GET | `/api/events` | Token | 200 | 401 |
| GET | `/api/events/search` | Token | 200 | 400, 401 |
| PUT | `/api/events/:id` | Admin | 200 | 400, 403, 404, 409 |
| DELETE | `/api/events/:id` | Admin | 204 | 403, 404, 409 |
| POST | `/api/events/:id/book` | Token | 201 | 400, 404, 409 |
| GET | `/api/events/:id/availability` | Token | 200 | 401, 404 |
| POST | `/api/events/:id/add-seats` | Admin | 200 | 400, 403, 404 |
| GET | `/api/bookings/me` | Token | 200 | 401 |
| POST | `/api/bookings/:id/cancel` | Token | 200 | 403, 404, 409 |

Example — book two tickets (the original payload still works):

```bash
curl -X POST http://127.0.0.1:8000/api/events/<event-id>/book \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"tickets": 2}'
```

Optional category metadata — `template` must match the event category. Omitting `metadata` keeps the
original quantity-only behaviour for every category, which is what old clients still send.

```bash
curl -X POST http://127.0.0.1:8000/api/events/<event-id>/book \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "tickets": 2,
    "metadata": { "template": "theatre", "seats": ["B4", "B5"] }
  }'
```

The booking response (and `/api/bookings/me`) echoes the stored `metadata`, or `null` when the
request omitted it. `GET /api/events/:id/availability` powers the modal and returns live
`soldSeats`, `zones`, `stands` (with nested `tiers`), `timeSlots`, `passTypes` and — for the
Movies category — a `shows` board for the next seven days. Availability counts confirmed
bookings only, so cancelling immediately frees inventory.

| Category | Template | Selection | Limits |
|----------|----------|-----------|--------|
| Movies | `theatre` | Three shows a day (10:30 AM, 3:15 PM, 8:30 PM) for seven days, each with its own seat map and format price | 10 tickets per booking; 60 seats per show; started shows and days outside the week are rejected |
| Comedy | `comedy` | Front-Row Tables `FRONT-1..16`, Standard Rows `STD-1..70` | 6 tickets; front-row tables need 2 or 4 |
| Concert | `concert` | `zone`: `fan_pit`, `ga_floor`, `vip_lounge`, `seated_balcony` | One zone per booking; Fan Pit needs `standingOnly: true` |
| Sports | `sports` | `stand` (north/south/east/west) + `tier` (lower/upper) | 8 tickets; tier capacity 20 |
| Festival | `festival` | `timeSlot`: `morning`, `afternoon`, `evening`, `all-day` | Slot capacity 20 (all-day 30); started slots rejected |
| Exhibition | `exhibition` | Same `timeSlot` contract as festivals | Same slot rules |
| Conference | `conference` | `passType` (`general`, `keynote`, `student`) + `attendeeName` | 20 tickets; `organization` optional |
| Anything else | the category value | Quantity stepper + optional `note` | Falls back to the plain quantity flow |

Cinema showtimes are wall-clock times at the venue. A `showId` is `YYYY-MM-DDTHH:MM` (for example
`2026-12-13T20:30`), and each show keeps its own sold-seat set, so the same physical seat can be
sold again for a later show. Prices come from the event price plus the format uplift: Standard +$0,
Dolby Atmos +$2.50, LUXE +$5. Requests that omit `showId` keep the legacy theatre seat-map behaviour
for older clients.

Example payloads:

```json
{"tickets": 2, "metadata": {"template": "theatre", "showId": "2026-12-13T20:30", "seats": ["B4", "B5"]}}
{"tickets": 2, "metadata": {"template": "concert", "zone": "fan_pit", "standingOnly": true}}
{"tickets": 2, "metadata": {"template": "sports", "stand": "north", "tier": "upper"}}
{"tickets": 2, "metadata": {"template": "festival", "timeSlot": "evening"}}
{"tickets": 1, "metadata": {"template": "conference", "passType": "student", "attendeeName": "Ada Lovelace"}}
```

Metadata validation happens before seats are deducted, so rejected requests never change
inventory. `totalPrice` is always `ticketPrice × tickets`; metadata never changes pricing.

---

## Screenshots

Captured from the running SPA against the seeded PostgreSQL database
(`frontend/scripts/screenshots.mjs`, Playwright + Microsoft Edge).

| Sign in | Events grid |
|---------|-------------|
| <img src="docs/screenshots/01-login.png" alt="Light editorial sign-in page" width="420"> | <img src="docs/screenshots/02-home.png" alt="Effortless Event Booking hero with category chips and live search" width="420"> |

| Movie showtimes | Cinema seat map |
|-----------------|-----------------|
| <img src="docs/screenshots/11-showtimes.png" alt="Seven-day showtime board with formats, per-show prices and started shows disabled" width="420"> | <img src="docs/screenshots/03-booking-modal.png" alt="Per-show cinema seat map with ticket counter and live total" width="420"> |

| After booking | My bookings |
|---------------|-------------|
| <img src="docs/screenshots/04-home-after-booking.png" alt="Seats reduced and success toast after booking" width="420"> | <img src="docs/screenshots/05-my-bookings.png" alt="My bookings list with movie poster, showtime and seat badges" width="420"> |

| Admin panel |
|-------------|
| <img src="docs/screenshots/06-admin.png" alt="Admin event management table in the light theme" width="720"> |

| Combined name-or-venue search |
|-------------------------------|
| <img src="docs/screenshots/08-search-results.png" alt="Searching by name returns matching events" width="720"> |

| Delete confirmation |
|---------------------|
| <img src="docs/screenshots/09-delete-confirm.png" alt="Admin is asked to confirm before an event is deleted" width="720"> |

| No matching events |
|--------------------|
| <img src="docs/screenshots/10-empty-state.png" alt="Empty state with a Reset filters button" width="720"> |

| Mobile layout |
|---------------|
| <img src="docs/screenshots/07-mobile-home.png" alt="Mobile events layout" width="320"> |

---

## Business rules and assumptions

| ID | Rule | Implementation |
|----|------|----------------|
| BR-1 | Event code unique on create and update | Service check + DB unique index; 409 `EVENT_CODE_EXISTS` |
| BR-2/4 | Tickets whole number ≥ 1, reject decimals/strings/null/missing | Pydantic `StrictInt` + `ge=1`; 400, seats untouched |
| BR-3 | Tickets cannot exceed seats | Atomic conditional `UPDATE ... WHERE seats_available >= n`; 409 `INSUFFICIENT_SEATS` |
| BR-5 | Past events cannot be booked | `dateTime <= now` rejected with 400 `EVENT_ALREADY_STARTED` |
| BR-6/7 | Booking stores user/event/tickets/totalPrice/bookedAt/status; price snapshot | `total_price` computed from the price at booking time; later edits do not touch it |
| BR-8 | Only the owner can cancel | Ownership checked in the service; 403 for others |
| BR-9 | Cancel only before the event starts | Injected clock comparison; 409 after start |
| BR-10/11 | Cancel sets status, restores seats once | Row lock + status guard; double cancel is 409 |
| BR-12 | Admin-only management | `require_admin` dependency; 403 for normal users |
| BR-13 | Optional category booking metadata | Nullable JSON `booking_metadata`; template/category, seat/zone/stand/tier/slot/pass validation before seat deduction; 400 with a specific code on failure |
| BR-14 | Live availability | `GET /api/events/:id/availability` reports sold seats, zone/stand/tier/slot remaining capacity, whether a slot has started and a seven-day cinema showtime board with per-show seats and prices |

Decisions for the PRD's ambiguities:

- **Deleting events with bookings:** blocked with `409 EVENT_HAS_BOOKINGS` whenever any booking
  exists (confirmed or cancelled). This is slightly stricter than "confirmed bookings only" and
  keeps booking history referentially intact.
- **Seat changes via update:** the admin UI edits event details without touching inventory; seats
  are increased through the dedicated add-seats action. The API still validates
  `seatsAvailable >= 0` if an admin sends it explicitly.
- **Concurrency:** seat decrement is a single conditional SQL `UPDATE ... RETURNING`, so two
  simultaneous bookings for the last seat cannot oversell. Covered by a threaded integration test
  against PostgreSQL.
- **Time zones:** event datetimes are stored and compared in UTC, and the SPA renders them in the
  browser's local time zone. Cinema showtimes are venue wall-clock times (`showId` carries no
  offset); the backend builds their start time in the cinema's local timezone so "started" checks
  match the times shown on the board.
- **Event starting exactly now:** treated as started (`dateTime <= now`).
- **Sold-out events:** still listed, but the Book button is disabled with a clear "Sold out" label.
- **Booking metadata:** optional for backward compatibility. When present, the template must match
  the event category and the category-specific rules apply (unique seat per ticket, stand + tier,
  zone capacity, valid unstarted slot, conference pass + attendee). Validation runs before any seat
  is deducted, so rejected requests never mutate inventory.
- **Clock:** services receive a `Clock`; tests use a `FrozenClock`, so date rules never flake.

---

## Testing

### Backend

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
pytest                                   # all tests
pytest tests/unit -q                     # fast unit tests only
pytest --cov=app --cov-report=term-missing --cov-report=xml
```

Integration tests use a **real PostgreSQL** database (`TEST_DATABASE_URL`) and truncate tables
before every test. They are not mocked with in-memory storage.

Coverage areas:

- **Unit:** AuthService, EventService, BookingService with fake repositories and a frozen clock —
  every BR-1 … BR-14 rule, including category ticket caps, seat double-booking, zone/stand/slot
  capacity and cancellation release.
- **Integration:** every endpoint, auth/role failures, validation edge cases (0, -1, 1.5, `"2"`,
  null, missing), exact sell-out, over-capacity, past events, double cancel, cancelling another
  user's booking, price edits after booking, duplicate codes on create/update, live availability,
  and concurrent bookings for the last seat.
- **Frontend:** disabled Book states, availability loading/retry, all four booking templates,
  cinema showtime window and seat maps, comedy seat maps, concert standing acknowledgement,
  sports stand/tier, time slots, conference passes, metadata badges, admin-only navigation,
  date/availability helpers, and debounced search-as-you-type.

<!-- TEST-REPORT -->

### Test report

Last verified run: **2026-12-13** · Python 3.14 · Node 24 · PostgreSQL 19.

| Suite | Tests | Result |
|-------|-------|--------|
| Backend unit (services + fake repositories) | 84 | ✅ 84 passed |
| Backend integration (FastAPI + real PostgreSQL) | 118 | ✅ 118 passed |
| Frontend (Vitest + React Testing Library) | 61 | ✅ 61 passed |
| **Total** | **263** | **✅ all green** |

```
tests/integration/test_auth.py ............ 16
tests/integration/test_bookings.py ......... 53
tests/integration/test_events.py ........... 49
tests/unit/test_auth_service.py ............. 7
tests/unit/test_booking_service.py ......... 61
tests/unit/test_event_service.py ........... 11
tests/unit/test_movie_availability.py ....... 5
```

Backend statement coverage (`pytest --cov=app`): **93% across all of `app/`** (96% when the
one-off CLI seed script is excluded), with the business-rule services at **93–98%**:

| Module | Coverage |
|--------|----------|
| `app/services/auth.py` | 93% |
| `app/services/availability.py` | 94% |
| `app/services/events.py` | 95% |
| `app/services/bookings.py` | 98% |
| `app/booking_templates.py` | 97% |
| `app/repositories/events.py` | 100% |
| `app/repositories/users.py` | 100% |
| `app/security.py` | 100% |
| **All of `app/`** | **93%** |

The integration suite includes a threaded test that fires two simultaneous bookings for the last
seat and asserts exactly one succeeds (`confirmed`) and the other gets `INSUFFICIENT_SEATS`.

### Manual test script

1. Register a user, confirm you land on the events grid.
2. Search by name or venue, narrow by category and date range, then reset.
3. Book 2 tickets from a plain event; verify seats left drop by 2 and the total matches price × tickets.
4. Open a movie, choose a day and showtime, pick specific seats, and verify sold seats are disabled and released after cancellation. Repeat with a comedy event's front-row tables and standard rows.
5. Try a concert Fan Pit (standing acknowledgement), sports stand/tier, festival time slot and conference pass; verify each modal and its server-side constraints.
6. Change the event price as admin; verify your booking total is unchanged.
7. Cancel a booking; verify seats/zones/slots return and the button disappears.
8. Sign in as the seeded admin; create, edit, add seats to and delete an event.
9. Try a user-only action in the UI/API and confirm it is blocked.

---

## TDD process

The repository history follows Red → Green → Refactor with Conventional Commits:

- `test: … (red)` — failing specifications committed first.
- `feat: …` — the minimum implementation that makes them pass.
- `refactor: …` — cleanup with the suite still green.

AI co-authorship trailers are attached to every commit where AI contributed.

---

## My AI Usage

**Tools used:** OpenCode with the DeepSeek V4.1 Flash Free model, working directly in the
repository (reading the PRD, writing tests and implementation, running the suites, and creating
commits).

**How it was used:**

- Translated the PRD into an executable specification: layered architecture, error contract,
  business-rule table and test matrix.
- Generated the initial failing tests (red), then implemented services/repositories until green.
- Built the React SPA (routing, auth context, search, booking modal, bookings, admin panel) and
  its component tests.
- Generated Alembic migrations, seed script and this documentation.

**Reflection:** AI accelerated the mechanical work — boilerplate, test scaffolding, repetitive
UI — while the human reviewer remained responsible for the requirements, the architectural
choices, and accepting each change. The most valuable use was executing the PRD's edge-case list
(ticket `1.5`, `"2"`, double cancel, concurrent last seat) as real tests rather than prose.
The main risk is over-confidence: generated code still needs review and a running database to
prove it behaves as specified.

Raw, unedited session export: [`prompts/2026-12-12-build-session.md`](prompts/2026-12-12-build-session.md)
(full transcript of this build session, with only credentials, personal details and local paths
redacted as the PRD permits).

---

## Deliverables checklist

- [x] Backend, database migrations, seed data
- [x] React SPA
- [x] Unit + integration + frontend tests
- [x] README with setup, API, assumptions and AI usage
- [x] `prompts/` folder for raw AI exports
- [x] AI co-author trailers on commits
- [x] Screenshots in `docs/screenshots/`
- [ ] Public repository / Git bundle
