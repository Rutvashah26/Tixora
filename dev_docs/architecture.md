# Tixora — Architecture

Developer documentation for the **post-refactor** working tree. This file describes the system as it exists now, after the layering and domain-split refactor. For endpoint details see [`routes.md`](./routes.md); for product intent see [`prd.md`](./prd.md); for the refactor record see [`code-quality.md`](./code-quality.md).

> Secret-handling note: this document refers to environment-variable **names** only. No secret values, demo passwords, or former default values are reproduced.

---

## 1. System overview

Tixora is a full-stack event ticket booking system:

- Guests register and log in.
- Authenticated users browse upcoming events, search/filter them, inspect live availability, book tickets (with category-specific booking metadata), view their bookings, and cancel them before the event/show starts.
- Admins create, update and delete events and add seats.

The backend is the source of truth for every business rule. The React SPA mirrors those rules for UX (disabled buttons, hints, caps), but the API re-validates everything.

### Ports and processes

| Process | Port | Notes |
|---------|------|-------|
| Vite dev server (frontend) | 5173 | Default Vite port; no custom port is configured in `frontend/vite.config.ts`. CORS default allows this origin. |
| FastAPI API (backend) | 8000 | Run with `uvicorn app.main:app`. Interactive docs at `/docs`. Base path for the SPA is `/api`. |
| PostgreSQL (local install) | 5432 | The default described in `backend/.env.example` examples. |
| PostgreSQL (Docker) | 5433 on the host, 5432 in the container | `docker-compose.yml` publishes `5433:5432` so Docker and a local install can coexist. Point `DATABASE_URL` / `TEST_DATABASE_URL` at 5433 when using Docker. |

Docker Compose in this repo runs **PostgreSQL only** — there is no Docker packaging for the API or the SPA yet.

---

## 2. Repository tree

```text
Ticket booking/
├── backend/
│   ├── app/
│   │   ├── main.py               # create_app(): FastAPI app, CORS, exception handlers, router mounting, /api/health
│   │   ├── config.py             # Settings (pydantic-settings), fail-fast env validation
│   │   ├── db.py                 # engine + SessionLocal
│   │   ├── models.py             # SQLAlchemy models: User, Event, Booking (3 tables)
│   │   ├── schemas.py            # Pydantic request/response schemas (camelCase JSON)
│   │   ├── errors.py             # AppError hierarchy mapped to HTTP in one place
│   │   ├── security.py           # PasswordHasher (bcrypt) + TokenIssuer (PyJWT HS256)
│   │   ├── clock.py              # Clock Protocol, SystemClock, FrozenClock
│   │   ├── dependencies.py       # FastAPI dependency wiring (get_* providers, auth guards)
│   │   ├── seed.py               # Idempotent demo seed (admin + 18 Indian events)
│   │   ├── booking_templates.py  # Compatibility re-export shim (see §4.6)
│   │   ├── routers/              # Pure route tables (auth.py, events.py, bookings.py)
│   │   ├── controllers/          # HTTP translation layer (auth.py, events.py, bookings.py)
│   │   ├── services/             # Business rules (auth, events, bookings, availability)
│   │   ├── repositories/         # base.py Protocols + concrete SQLAlchemy repos
│   │   └── domain/               # Category booking domain split (see §4.6)
│   ├── migrations/               # Alembic (versions/0001_initial.py, 0002_booking_metadata.py)
│   ├── tests/
│   │   ├── unit/                 # Service tests with fake repositories + FrozenClock
│   │   └── integration/          # Endpoint tests against a real PostgreSQL test DB
│   ├── .env.example              # Backend env template (names/placeholders only)
│   └── pyproject.toml
├── frontend/
│   ├── src/
│   │   ├── main.tsx, App.tsx     # Entry point and route table
│   │   ├── index.css             # Tailwind CSS v4 theme tokens + component classes
│   │   ├── api/                  # client.ts (axios) + types.ts
│   │   ├── components/           # Layout, guards, cards, dialogs, search, feedback
│   │   ├── components/booking/   # Category booking templates and shared controls
│   │   ├── components/movies/    # MovieBookingModal (3-step flow)
│   │   ├── context/              # AuthContext, ToastContext
│   │   ├── lib/                  # format, seatTemplates, eventArt, movieMetadata, bookingLabels
│   │   ├── pages/                # Login, Register, Home, MyBookings, Admin
│   │   └── assets/posters/       # 20 poster images + SOURCES.md credits
│   ├── scripts/screenshots.mjs   # Playwright screenshot helper (env-only credentials)
│   ├── .env.example              # Frontend env template (VITE_API_URL only)
│   └── index.html                # Title: "Tixora — Event Tickets"
├── docker-compose.yml            # PostgreSQL 17 only (host port 5433)
├── docs/screenshots/             # README screenshots
├── prompts/                      # Raw AI session transcript (retained per PRD policy)
├── PRD_Event_Ticket_Booking_System.md
├── README.md
└── dev_docs/                     # This documentation set (5 files)
```

---

## 3. Request flow at a glance

```text
Browser (React SPA, :5173)
  │
  │  axios client (src/api/client.ts), Authorization: Bearer <token> per call
  ▼
FastAPI routers (app/routers/)            — pure route tables, no logic
  ▼
Controllers (app/controllers/)            — HTTP translation only
  ▼
Services (app/services/)                  — business rules, repository Protocols only
  ▼
Repositories (app/repositories/)          — concrete SQLAlchemy implementations
  ▼
PostgreSQL (:5432 local / :5433 Docker)   — users / events / bookings tables

Domain rules for categories live in app/domain/ and are called by services.
Errors bubble up as AppError and are rendered once in app/main.py as
{ "error": { "code": ..., "message": ... } }.
```

---

## 4. Backend layers (post-refactor)

### 4.1 Routers — pure route tables

`app/routers/{auth,events,bookings}.py` declare paths, methods, auth dependencies, request/response models and query parameters, then **delegate immediately** to a controller. They contain no business logic, no parsing beyond FastAPI's own parameter conversion, and no database access.

- `auth.router` — `prefix="/auth"`, mounted under `/api`.
- `events.router` — `prefix="/events"`, mounted under `/api`.
- `bookings.router` — no prefix; its paths are absolute (`/events/{id}/book`, `/bookings/me`, `/bookings/{id}/cancel`), mounted under `/api`.

Route-order gotcha: `GET /events/search` is declared **before** any `/{event_id}`-style route in `routers/events.py`, so the literal segment `search` is never captured as an event id. Keep that ordering when adding routes (there is currently no single-event `GET` — see §10).

### 4.2 Controllers — HTTP translation

`app/controllers/` holds thin translation classes with no DB access:

| Controller | Responsibilities |
|------------|------------------|
| `AuthController` | Register/login payloads → `AuthService`; wraps results in `UserOut` / `AuthResponse`. |
| `EventController` | Search query-string parsing (ISO-8601 `from`/`to` parsing to aware UTC, blank = unbounded, invalid → `VALIDATION_ERROR`); request-schema → service-DTO conversion (`EventData`, `EventUpdateData`); the "provided fields cannot be null" check on partial updates; availability read delegation. |
| `BookingController` | Booking payload → `BookingService.book/cancel/list_mine`; wraps results in `BookingOut`. |

Controllers never import repositories or SQLAlchemy. They depend on service classes only.

### 4.3 Services — business rules, no SQLAlchemy

`app/services/` implements every business rule and talks **only to repository Protocols**:

| Service | Rules owned |
|---------|-------------|
| `AuthService` | Email normalisation (strip + lowercase), duplicate-email rejection, bcrypt hashing via injected `PasswordHasher`, credential verification with a generic `INVALID_CREDENTIALS` error, token issue via injected `TokenIssuer`, `get_by_id` (used to resolve tokens to users). |
| `EventService` | Unique event code on create/update, upcoming list (via injected `Clock`), search range validation (`INVALID_DATE_RANGE`, `INVALID_PRICE_RANGE`), partial update semantics, delete guard (`EVENT_HAS_BOOKINGS`), add-seats. |
| `BookingService` | Category metadata validation before any seat change, started-event/show checks, unit-price computation (including movie format uplifts), atomic seat decrement (`INSUFFICIENT_SEATS`), booking creation, ownership/double-cancel/time rules on cancel, seat restoration. |
| `AvailabilityService` | Builds the live availability read model (event + confirmed bookings → `build_availability` in the domain layer); `EVENT_NOT_FOUND` when missing. |

Hard rule of the layer: **no SQLAlchemy imports in services** (verified in the current tree — services import repository Protocols from `app.repositories.base`, models, errors, clock and domain helpers only). Services raise typed `AppError` subclasses with stable API codes.

Services receive a `Clock` (see §5.4) so all date rules are deterministic under test.

### 4.4 Repositories — Protocol contracts + SQLAlchemy implementations

`app/repositories/base.py` defines the contracts services depend on (dependency inversion):

- `UserRepositoryProtocol`, `EventRepositoryProtocol`, `BookingRepositoryProtocol` (`typing.Protocol`).
- `EventSearchFilters` — a frozen dataclass of optional search criteria, defined here (not in the concrete repo) so services/controllers never import a concrete repository module just to build a query object.
- `DuplicateRecordError` — the repository layer's translation of a database uniqueness (`IntegrityError`) violation. Concrete repositories raise it instead of leaking SQLAlchemy exceptions; services map it to stable API conflicts (`EMAIL_ALREADY_EXISTS`, `EVENT_CODE_EXISTS`).

Concrete implementations:

| Module | Implementation notes |
|--------|----------------------|
| `repositories/users.py` | `get_by_email`, `get_by_id`, `add` (flush; `IntegrityError` → `DuplicateRecordError`). |
| `repositories/events.py` | `get`, `get_for_update` (`SELECT … FOR UPDATE`), `get_by_code`, `add`/`save` (same translation), `delete`, `list_upcoming(now)`, `search(filters)` (conjunctive filters, `ILIKE` substring for text, ordered by `date_time` ascending), `count_bookings`, `decrement_seats` (single conditional `UPDATE … WHERE seats_available >= n RETURNING`), `restore_seats` (conditional-free increment `RETURNING`). `EventSearchFilters` is re-exported here for backwards compatibility; canonical definition is in `base.py`. |
| `repositories/bookings.py` | `add`, `get`, `get_for_update`, `save`, `list_for_user` (newest first: `booked_at desc, id desc`), `list_confirmed_metadata` (confirmed bookings' metadata + ticket counts for one event — the input to all availability/capacity maths). |

### 4.5 Database — models, migrations, engine conventions

**Models** (`app/models.py`, 3 tables):

| Table | Key fields and constraints |
|-------|----------------------------|
| `users` | `id` UUID PK; `name`; `email` unique + indexed; `password_hash` (never serialised); `role` enum (`user`/`admin`, stored as string values, `native_enum=False`); `created_at`. |
| `events` | `id` UUID PK; `code` unique + indexed; `name`, `venue`; `category` enum (7 values, stored as strings); `date_time` (UTC, indexed); `ticket_price` `Numeric(10,2)`; `seats_available`; `created_at`/`updated_at`. Check constraints: `seats_available >= 0`, `ticket_price >= 0`. |
| `bookings` | `id` UUID PK; `user_id` FK → `users.id` `ON DELETE RESTRICT`; `event_id` FK → `events.id` `ON DELETE RESTRICT`; `tickets`; `total_price` `Numeric(10,2)` (price snapshot at booking time); nullable JSON `booking_metadata`; `booked_at`; `status` enum (`confirmed`/`cancelled`); nullable `cancelled_at`. Check constraints: `tickets >= 1`, `total_price >= 0`. |

Enums (`UserRole`, `EventCategory`, `BookingStatus`) are `str` enums persisted by value (`values_callable`), column length 20.

**Migrations** (`backend/migrations/versions/`):

- `0001_initial.py` — creates `users`, `events`, `bookings` with indexes and check constraints.
- `0002_booking_metadata.py` — adds the nullable `booking_metadata` JSON column to `bookings`.

**Engine/session conventions** (`app/db.py`):

- One module-level `engine = create_engine(settings.database_url, pool_pre_ping=True, future=True)`.
- `SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False, future=True)`.
- Per-request sessions come from the `get_db` dependency in `dependencies.py`: yield a session, **commit on success, roll back on exception, always close**.
- Repositories `flush()` but never commit — transaction boundaries belong to the request scope. Atomicity for the last seat comes from the conditional `UPDATE … RETURNING` in `decrement_seats`, plus row locks (`get_for_update`) where the service reads-then-writes.

### 4.6 Domain split — the old `booking_templates` god-file

Category booking behaviour used to live in one large `app/booking_templates.py`. It is now split by responsibility under `app/domain/`:

| Module | Responsibility |
|--------|----------------|
| `domain/templates.py` | Pure catalogue data: frozen dataclasses and constants — seat layouts (`THEATRE_LAYOUT`, `COMEDY_LAYOUT`, `SEAT_LAYOUTS`), concert `CONCERT_ZONES`, sports `SPORTS_STANDS`, `TIME_SLOTS` (festival/exhibition), `CONFERENCE_PASSES`. No validation or pricing logic. |
| `domain/movies.py` | Cinema showtimes presented under the `theatre` category: the 3 daily slots, 7-day window, per-show capacity, show parsing (`YYYY-MM-DDTHH:MM`), `booking_start`, and format-uplift pricing (`booking_unit_price`: Standard +0.00, Dolby Atmos +2.50, LUXE +5.00). |
| `domain/validation.py` | `validate_booking_metadata` and one validator per category shape (seats, movie showtime, zone, stand/tier, time slot, conference pass), plus `BookingContext` (now, event datetime, existing confirmed bookings). Validators run **before** any seat is decremented. |
| `domain/availability.py` | `build_availability(event, existing, now)` — builds the availability read model per category (sold seats, zones, stands/tiers, time slots, pass types, movie shows board). |
| `domain/_common.py` | Small internal helpers: `as_utc`, `cinema_timezone`, and `invalid(message, code)` which builds a `ValidationError` with a stable code. |

`app/booking_templates.py` remains as a **re-export shim**: it imports the public names from `app.domain.*` and exposes them unchanged (`__all__` included), so existing imports such as `from app.booking_templates import build_availability` keep working. New code should import from `app.domain` directly.

Detailed per-category rules (caps, capacities, error codes) are in [`routes.md`](./routes.md).

---

## 5. Cross-cutting concerns

### 5.1 Schemas — camelCase JSON

`app/schemas.py` uses a shared `APIModel` base with `alias_generator=to_camel`, `populate_by_name=True`, `from_attributes=True`. Python fields are snake_case; JSON is camelCase (`dateTime`, `ticketPrice`, `seatsAvailable`, `totalPrice`, `bookingMetadata`, …). The frontend mirrors this in `frontend/src/api/types.ts`.

Notable shapes:

- Requests: `RegisterRequest`, `LoginRequest`, `EventCreateRequest`, `EventUpdateRequest` (all fields optional), `AddSeatsRequest`, `BookingRequest` (`tickets` + optional free-form `metadata` dict).
- Responses: `UserOut`, `AuthResponse` (`token` + `user`), `EventOut`, `EventSummary` (embedded in bookings), `BookingOut` (its `metadata` field maps to the model's `booking_metadata` column via validation/serialization aliases), and the availability family (`AvailabilityOut`, `ZoneAvailabilityOut`, `TierAvailabilityOut`, `StandAvailabilityOut`, `TimeSlotAvailabilityOut`, `PassTypeOut`, `MovieShowOut`).

Datetime inputs are normalised to aware UTC by field validators.

### 5.2 Errors — one hierarchy, one shape

`app/errors.py` defines `AppError` (base, carries `status_code`, `code`, `message`) and subclasses `ValidationError` (400), `AuthenticationError` (401), `ForbiddenError` (403), `NotFoundError` (404), `ConflictError` (409). Any error can override its code per-instance.

`app/main.py` registers three exception handlers that all render the same envelope:

```json
{ "error": { "code": "EVENT_CODE_EXISTS", "message": "An event with code X already exists" } }
```

1. `AppError` → its own status/code/message.
2. FastAPI `RequestValidationError` → 400 `VALIDATION_ERROR` with a message built from the first validation error (`field: message`).
3. Starlette HTTP exceptions → status-mapped codes (`BAD_REQUEST`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `METHOD_NOT_ALLOWED`, `CONFLICT`, otherwise `ERROR`).

There is currently **no generic 500 handler** — unhandled exceptions propagate to the server default (tracked as debt in [`code-quality.md`](./code-quality.md)).

### 5.3 Security — bcrypt + PyJWT HS256

`app/security.py`:

- `PasswordHasher` wraps `bcrypt`: `hashpw` with a per-password salt at the configured rounds (default 12, tests use fewer), `checkpw` for verification (malformed hashes simply fail verification).
- `TokenIssuer` issues PyJWT tokens signed with `JWT_SECRET` using the configured algorithm (**HS256** by default): payload `sub` (user id), `role`, `iat`, `exp` (now + TTL, default 60 minutes). `decode` requires `sub` and `exp`, and converts any `PyJWTError` to `401 UNAUTHORIZED`.

There are **no refresh tokens**: login returns one access token; expiry means logging in again. Logout is client-side (the SPA discards its stored token).

Password rules live in the schemas: registration requires 8–72 characters and at most 72 UTF-8 bytes (bcrypt's input limit); the hash is never returned in any response.

### 5.4 Clock Protocol

`app/clock.py` defines `Clock` (a `Protocol` with `now()`), `SystemClock` (aware UTC now), and `FrozenClock` (fixed time with `advance`/`set`, used by unit tests). Services and the token issuer depend on the Protocol, so date rules (upcoming list, started checks, expiry, availability windows) are deterministic in tests without monkeypatching.

### 5.5 Config — fail-fast, required env

`app/config.py` loads settings via `pydantic-settings` from the environment / `backend/.env` (`extra="ignore"`, case-insensitive). Behaviour:

- `DATABASE_URL` is **required** (no coded default) and placeholder-looking values are rejected at startup.
- `JWT_SECRET` is **required**, minimum 32 characters, and placeholder/blocklisted development values are rejected at startup. Former demo defaults were removed/rejected — the app refuses to start without a real secret.
- `ADMIN_PASSWORD` may be empty at import time (so importing the app does not depend on a seed-only credential), but the seed refuses to create a new admin without it, and placeholder-looking values are rejected.
- Non-secret defaults exist for `JWT_ALGORITHM` (HS256), `ACCESS_TOKEN_EXPIRE_MINUTES` (60), `BCRYPT_ROUNDS` (12), `CORS_ORIGINS` (the local Vite origin), and the admin display name/email used by the seed.

Full variable tables are in §8.

### 5.6 Dependency wiring

`app/dependencies.py` is the composition root. Request-scoped providers:

| Provider | Builds |
|----------|--------|
| `get_db` | Session (commit on success / rollback on error / close). |
| `get_clock` | `SystemClock()` (tests override with `FrozenClock`). |
| `get_password_hasher` | `PasswordHasher(rounds=settings.bcrypt_rounds)`. |
| `get_token_issuer` | `TokenIssuer(secret, algorithm, ttl, clock)` from settings. |
| `get_*_service` | `AuthService`, `EventService`, `BookingService`, `AvailabilityService` wired with concrete repositories + clock/hasher/tokens. |
| `get_auth_controller` / `get_event_controller` / `get_booking_controller` | Controllers around the services; `get_event_controller` injects both `EventService` and `AvailabilityService`. |

Guards:

- `get_current_user` — resolves the bearer token to a user **via `AuthService.get_by_id`** (no direct DB access in the dependency): missing token → 401; undecodable token → 401 (`TokenIssuer.decode`); non-UUID `sub` → 401; unknown user → 401.
- `require_admin` — `get_current_user` plus a role check (`user` → 403 `FORBIDDEN`).

---

## 6. Frontend structure

React 19 + TypeScript + Vite + Tailwind CSS v4, React Router. The SPA is a thin, honest mirror of the API: availability-driven booking modals, inline hints, and toasts, while the backend remains authoritative.

### 6.1 API client (`src/api/`)

- `client.ts` — an **axios** instance (`baseURL` from `VITE_API_URL`, falling back to the local API default `http://127.0.0.1:8000/api`). A single internal `request<T>` helper adds `Content-Type: application/json` when a body is present and `Authorization: Bearer <token>` when a token is passed (tokens are passed explicitly per call — there is no axios interceptor). Responses with status **204 resolve to `undefined`**. Failures are normalised to `ApiError { status, code, message }`: HTTP errors take `code`/`message` from the backend error envelope (`ERROR` fallback); transport failures become `ApiError(0, "NETWORK_ERROR", "Cannot reach the API…")`. Typed functions wrap every endpoint (`registerUser`, `loginUser`, `listEvents`, `searchEvents`, `fetchAvailability`, `createEvent`, `updateEvent`, `deleteEvent`, `addSeats`, `bookTickets`, `listMyBookings`, `cancelBooking`).
- `types.ts` — TypeScript mirrors of the backend schemas (camelCase already matches), including `Category`, `Booking`, `EventAvailability`, `MovieShow`, `BookingMetadata` and `EventFilters`.

### 6.2 Components

| Area | Contents |
|------|----------|
| `components/` | `Layout` (header/nav; login route gets a minimal centred Tixora-only header), `Brand`, `ProtectedRoute` (auth/admin guards), `EventCard`, `SearchFilters`, `EventForm`, `Field`, `Modal`, `ConfirmDialog`, `Feedback` (skeletons/empty/error), `BookingModal` (orchestrator: fetches availability, dispatches per category, loading/error-with-retry states), `DottedWaves` (canvas background, login page only). |
| `components/booking/` | Shared booking controls: `SeatPicker`, `TicketStepper`, `BookingActions`, plus templates `SeatMapBookingModal` (comedy), `ZoneStandBookingModal` (concert zones + sports stands/tiers), `TimeSlotBookingModal` (festival/exhibition), `StandardBookingModal` (conference passes; general-admission fallback). |
| `components/movies/` | `MovieBookingModal` — the 3-step flow (Movie details → Showtime → Seats) for the `theatre` category presented as **Movies**. |

### 6.3 Context, pages, lib

- `context/AuthContext.tsx` — holds `{ token, user }`, persisted in `localStorage` (token + user JSON); `signIn` logs in directly, `signUp` registers then logs in, `signOut` clears storage. Exposes `isAuthenticated` / `isAdmin`.
- `context/ToastContext.tsx` — `push(message, tone)` toasts (success/error/info, auto-dismiss ~4.5s, `aria-live`).
- `pages/` — `LoginPage`, `RegisterPage`, `HomePage` (hero + search + category chips + grid + booking), `MyBookingsPage`, `AdminPage`.
- `lib/format.ts` — date/time formatting, INR money formatting (`en-IN`, `currency: "INR"`), started/sold-out/bookable helpers, datetime-local conversions, `categoryLabel` (`theatre` → "Movies").
- `lib/seatTemplates.ts` — frontend seat layouts mirroring the backend templates (theatre + comedy sections/rows), `bookingTemplateKind` dispatch, seat label helpers.
- `lib/eventArt.ts` — poster selection: specific-event match (normalised name substring) > category poster > generic "other". See [`features.md`](./features.md) for the artwork system.
- `lib/movieMetadata.ts` — deterministic pseudo-metadata per movie title (certificate, runtime, genres, tagline; hash-derived, no randomness). Renamed from `movieArt.ts` during the refactor.
- `lib/bookingLabels.ts` — human labels for stored metadata (zones, stands, tiers, slots, passes, show summaries) used by My Bookings chips.

### 6.4 Assets and styling

- `src/assets/posters/` — 20 poster JPGs plus `SOURCES.md` crediting each file's source (Wikipedia posters, Wikimedia Commons, Unsplash).
- `src/index.css` — Tailwind v4 (`@import "tailwindcss"`, `@tailwindcss/vite` plugin). Theme tokens live in `@theme`: colours `--color-ink`, `--color-ink-deep`, `--color-accent`; fonts `--font-sans` (Inter) and `--font-editorial` (Instrument Serif). Repeated component classes (`.btn-primary`, `.btn-ghost`, `.glass-card`/`glass-panel`, `.category-chip*`, `.field-input`, `.nav-link`, hero/typewriter styles) are defined in `@layer components` alongside base body/selection/focus styles and `prefers-reduced-motion` handling.

### 6.5 Frontend conventions

The frontend follows Airbnb-style JavaScript/React conventions as a style target — PascalCase component files/exports, camelCase functions and hooks (`useAuth`, `useToast`), typed props interfaces, small single-purpose components, and named exports from `lib/`. Linting currently runs via oxlint (`npm run lint`); there is no Airbnb ESLint config enforcing the style mechanically (see [`code-quality.md`](./code-quality.md)).

---

## 7. Data and auth flows

### 7.1 Booking data flow (text diagram)

```text
HomePage ── click "Book tickets" / "Showtimes" ──▶ BookingModal (event, token)
BookingModal ── GET /events/{id}/availability ──▶ AvailabilityService
                                                     └─ domain.build_availability(event, confirmed metadata, now)
BookingModal ── dispatches by category ──▶ MovieBookingModal | SeatMap | ZoneStand | TimeSlot | Standard
User picks seats/zone/slot/pass + tickets ──▶ onConfirm(tickets, metadata)
HomePage ── POST /events/{id}/book { tickets, metadata } ──▶ BookingController
  └─ BookingService.book:
       1. event = events.get_for_update(event_id)      (row lock; 404 if missing)
       2. context = confirmed metadata for the event
       3. validate_booking_metadata(category, metadata, tickets, context)
            └─ rejects BEFORE any seat change
       4. started checks (event dateTime, or booked show start for movies)
       5. unit_price (base, or base + movie format uplift); total = unit × tickets (snapshot)
       6. events.decrement_seats (atomic conditional UPDATE; None → INSUFFICIENT_SEATS)
       7. bookings.add(confirmed booking with metadata + total_price)
  └─ get_db commits on success; HomePage reloads the list and toasts success.
     On stale-inventory errors (INSUFFICIENT_SEATS, SEAT_ALREADY_BOOKED,
     *_CAPACITY_EXCEEDED, TIME_SLOT_STARTED) the modal is remounted with fresh
     availability (booking-retry counter) so the user sees current state.

Cancel: MyBookingsPage → POST /bookings/{id}/cancel → BookingService.cancel
  (owner check, status guard, started check, restore seats once, save cancelled).
```

### 7.2 Auth flow (end-to-end)

```text
Register:  RegisterPage → POST /auth/register { name, email, password }
           → AuthController → AuthService.register (normalise email, duplicate check,
             bcrypt hash, role forced to "user") → 201 UserOut (no password hash)
           → SPA immediately logs in with the same credentials.

Login:     LoginPage → POST /auth/login { email, password }
           → AuthService.login (lookup by normalised email, bcrypt verify;
             any failure → generic 401 INVALID_CREDENTIALS)
           → TokenIssuer.issue(user): HS256 JWT { sub: userId, role, iat, exp }
           → 200 { token, user } → AuthContext persists token + user in localStorage.

Requests:  api/client.ts attaches "Authorization: Bearer <token>" per call.
           → get_current_user: Bearer present? → TokenIssuer.decode (401 on failure)
             → sub parsed as UUID (401 on failure) → AuthService.get_by_id (401 if gone)
           → require_admin additionally demands role == "admin" (403 otherwise).

Guards:    ProtectedRoute redirects unauthenticated users to /login (preserving the
           target in location state) and non-admins away from /admin to "/".
           Backend checks remain authoritative even if the UI is bypassed.

Expiry:    access tokens live ~60 minutes; there is no refresh flow — an expired
           token surfaces as a 401 and the user signs in again. Sign-out clears
           localStorage client-side.
```

---

## 8. Environment variables

Names only — never commit values. Copy the `.example` file in each app and fill in real values locally.

### 8.1 Backend (`backend/.env`)

| Variable | Required | Purpose |
|----------|----------|---------|
| `DATABASE_URL` | Yes (fail-fast) | Application PostgreSQL connection string. Placeholder-looking values are rejected. |
| `TEST_DATABASE_URL` | For integration tests | Separate real database truncated between tests (never used by the running app). |
| `POSTGRES_PASSWORD` | Only for Docker Compose | Password the `<db>` service must use; consumed by `docker-compose.yml` (see §9). Must match the password embedded in the URLs above. **Add it to your local `backend/.env` before running Compose.** |
| `JWT_SECRET` | Yes (fail-fast, ≥ 32 chars) | HS256 signing secret. Placeholder/blocklisted values are rejected. |
| `JWT_ALGORITHM` | No (default HS256) | JWT signing algorithm. |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | No (default 60) | Access-token lifetime. |
| `BCRYPT_ROUNDS` | No (default 12) | bcrypt work factor (tests lower it for speed). |
| `CORS_ORIGINS` | No (default: local Vite origin) | Comma-separated allowed origins. |
| `ADMIN_NAME` | No | Display name for the seeded admin. |
| `ADMIN_EMAIL` | No | Email for the seeded admin. |
| `ADMIN_PASSWORD` | Required by the seed | Password for a newly created seeded admin; no coded default. |

### 8.2 Frontend (`frontend/.env`)

| Variable | Required | Purpose |
|----------|----------|---------|
| `VITE_API_URL` | No | Base URL of the backend API. This is the **only** frontend env var — it is public by design (safe to expose to the browser), and `client.ts` falls back to the local API default when unset. |

---

## 9. Docker Compose (PostgreSQL only)

`docker-compose.yml` defines a single `db` service:

- Image `postgres:17`, restart `unless-stopped`, named volume for data persistence.
- Host port **5433** → container 5432 (coexists with a local PostgreSQL on 5432).
- Database/user are fixed in the file (`ticket_booking` / `ticket_app`); the password is **not**: `POSTGRES_PASSWORD` uses the required-interpolation guard `${POSTGRES_PASSWORD:?...}` — Compose aborts with an explanatory error if it is unset.

Workflow:

```bash
docker compose --env-file backend/.env up
```

The `--env-file backend/.env` flag feeds `POSTGRES_PASSWORD` from your backend env file (alternatively set it in your shell or a root `.env`). The value must match the password in `DATABASE_URL` / `TEST_DATABASE_URL`, and when using Docker both URLs should target host port 5433. The API, migrations, and seed are **not** containerised — run them on the host as usual.

---

## 10. Extension points

### 10.1 Add a new event category

1. Add the value to `EventCategory` in `backend/app/models.py` (values persist as strings, so a new value needs no enum-type migration — but verify with a migration review).
2. Add catalogue data in `backend/app/domain/templates.py` (layout/zones/stands/slots/passes as applicable).
3. Add a validator in `backend/app/domain/validation.py` and dispatch it from `validate_booking_metadata`; add its availability shape in `backend/app/domain/availability.py` (`build_availability`) and, if needed, a new response schema in `schemas.py`.
4. Frontend: extend the `Category` union in `src/api/types.ts`; add the template kind/layout in `lib/seatTemplates.ts` and a booking modal under `src/components/booking/` wired into `BookingModal` dispatch; add human labels in `lib/bookingLabels.ts`; add a category poster (and `SOURCES.md` entry) picked up by `lib/eventArt.ts`; add labels in `lib/format.ts` / chip lists in `HomePage` and `AdminPage` if desired.
5. Add seed events in `backend/app/seed.py` and tests at every layer.

### 10.2 Add a new endpoint

1. Define/extend request/response schemas in `backend/app/schemas.py` (camelCase via `APIModel`).
2. Add the business rule to the relevant service in `backend/app/services/` (repository Protocols only; raise `AppError` subclasses with stable codes).
3. If persistence is needed, extend the Protocol in `repositories/base.py` **and** the concrete SQLAlchemy repository; translate `IntegrityError` to `DuplicateRecordError`.
4. Add a controller method in `backend/app/controllers/` (HTTP translation only) and a dependency provider in `dependencies.py` if wiring changes.
5. Add the route to the pure route table in `backend/app/routers/` (mind route ordering, e.g. `/search` before `/{id}`) with the right auth dependency (`get_current_user` / `require_admin`).
6. Add a typed function in `frontend/src/api/client.ts` (and types in `types.ts`), then unit + integration tests.

### 10.3 Add a new page

1. Create the page component under `frontend/src/pages/`.
2. Register the route in `frontend/src/App.tsx` under `<Layout>`, wrapped in `ProtectedRoute` (or `ProtectedRoute adminOnly`) as appropriate; remember the catch-all `*` redirect.
3. Add navigation in `components/Layout.tsx` if the page should be reachable from the header.
4. Reuse `Feedback` (skeletons/empty/error), `ToastContext`, and the axios client for data; add component tests alongside the page.

---

## 11. Known constraints

- **No single-event GET.** There is no `GET /api/events/{id}`; clients use the list/search endpoints for event data and `GET /api/events/{id}/availability` for per-event live state. (This is also why `/search` must stay ordered before `/{id}` routes.)
- **No refresh tokens.** Login returns one access token (~60 minutes). Expiry requires re-login; sign-out is purely client-side.
- **One seat counter per event.** `events.seats_available` is the single inventory counter, decremented/restored atomically regardless of category. Category capacities (zones, stands, slots, per-show seats) are *template caps* computed from confirmed bookings and clamped by the counter in availability responses — a booking can therefore be rejected by a category cap even when the counter still has seats, and vice versa.
- **Metadata is optional for backwards compatibility.** Omitting `metadata` keeps the original quantity-only booking for every category; when present, `metadata.template` must match the event category and all category rules apply.
- **Category knowledge is duplicated** between backend (`app/domain/`) and frontend (`seatTemplates.ts`, `bookingLabels.ts`, `eventArt.ts`) — keep them in sync when changing templates (see debt list in [`code-quality.md`](./code-quality.md)).
- **Cinema times are wall-clock.** Movie `showId`s carry venue-local times with no offset; the backend builds show starts in the server's local timezone (`cinema_timezone()`), while event datetimes are stored/compared in UTC and rendered in browser-local time.
- **Docker is database-only.** No app containers, no bundled migrations/seed in Compose.
