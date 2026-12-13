# Tixora — Product Requirements

Product requirements derived from `PRD_Event_Ticket_Booking_System.md` (the Incubyte TDD Kata PRD, v1.0), annotated with how the implemented system compares. For what is actually built today, see [`features.md`](./features.md); for contracts see [`routes.md`](./routes.md).

---

## 1. Product summary

**Tixora** is a full-stack event ticket booking system. Users browse upcoming events, search and filter them, book tickets, view their bookings, and cancel their own bookings before an event starts. Admins manage the event catalogue and seat inventory. The project is judged as much on process (TDD, clean code, transparent AI usage) as on the finished product.

The PRD's core loop:

```text
Register → Log in → Browse upcoming events → Search/filter → Book tickets
→ View my bookings → Cancel (before start)        Admin: create/edit/delete events, add seats
```

---

## 2. Personas and roles

| Role | Capabilities |
|------|--------------|
| **Guest** (unauthenticated) | Register, log in. Sees only the auth pages; everything else redirects to login. |
| **User** (registered) | Browse and search events, book tickets, view own bookings, cancel own bookings (before the event/show starts, exactly once). |
| **Admin** | Everything a user can do, plus create, update and delete events and add seats. |

The PRD does not specify how a user becomes an admin. Implemented decision: a `role` field on the user (`user` default, `admin`), with admins created only via the seed script (`ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD` env vars). **Registration can never self-assign admin** — `AuthService.register` always forces the `user` role.

---

## 3. Goals and non-goals

### Goals

- Deliver a RESTful backend with JWT authentication, a persistent database, and strictly enforced business rules.
- Deliver a responsive React + Tailwind single-page application that consumes the API.
- Demonstrate Red–Green–Refactor in the commit history, especially for backend logic.
- Document everything, including a mandatory "My AI Usage" section and raw AI chat history (`prompts/`).

### Non-goals (PRD)

- Real payment processing.
- Email or SMS notifications.
- Seat maps or seat selection (only ticket counts are tracked).
- Multi-tenant organisations or refund workflows.

The seat-map non-goal has since been **exceeded** by the implemented product (see §9) — it remains the PRD's stated scope, not the current one.

---

## 4. Functional requirements

### 4.1 Authentication (FR-A)

| ID | Requirement |
|----|-------------|
| **FR-A1** | `POST /api/auth/register` creates a user with name, email, password. Duplicate emails are rejected (409); invalid input is 400. The password hash is never returned. |
| **FR-A2** | `POST /api/auth/login` verifies credentials and returns a JWT plus the user profile. Invalid credentials return 401 with a generic message (no user-enumeration leak). |
| **FR-A3** | Protected endpoints require `Authorization: Bearer <token>`. Missing, expired or invalid tokens return 401; insufficient role returns 403. |

### 4.2 Events (FR-E)

| ID | Requirement |
|----|-------------|
| **FR-E1** | `POST /api/events` (Admin) creates an event. A duplicate event code is rejected (409) with a clear error; all fields are validated. |
| **FR-E2** | `GET /api/events` lists upcoming events only (`dateTime` in the future), sorted by date ascending. |
| **FR-E3** | `GET /api/events/search` filters by any combination of name (partial, case-insensitive), venue, category, date range (`from`, `to`) and price range (`minPrice`, `maxPrice`). The route is registered before `/:id` routes. |
| **FR-E4** | `PUT /api/events/:id` (Admin) updates event details. Changing the code to one used by a different event is rejected (409); keeping its own code is allowed. |
| **FR-E5** | `DELETE /api/events/:id` (Admin) deletes an event (see the bookings rule in §5). |
| **FR-E6** | `POST /api/events/:id/add-seats` (Admin) with body `{ "seats": n }`. Seats must be a positive whole number; increases `seatsAvailable`. |

### 4.3 Bookings (FR-B)

| ID | Requirement |
|----|-------------|
| **FR-B1** | `POST /api/events/:id/book` with `{ "tickets": n }` decrements seats and creates a confirmed booking with a total-price snapshot and timestamp. |
| **FR-B2** | `GET /api/bookings/me` lists the logged-in user's bookings (with event summary), newest first. |
| **FR-B3** | `POST /api/bookings/:id/cancel` cancels the caller's own booking only. |

### 4.4 Admin and My Bookings (frontend requirements)

- **Admin panel:** add, edit and delete events; add seats; visible only to admins (backend remains the source of truth).
- **My Bookings:** list with event, tickets, total, booked date and status; "Cancel" shown only on confirmed bookings for events not yet started, behind a confirmation dialog.
- **Home/search:** grid of upcoming events (name, venue, category, date/time, price, seats left); search/filter by name, venue, category, date range and price range with reset and an empty state.
- **Book flow:** a ticket-count chooser (1 to seats left) with live total; disabled when sold out or the event has started, with a clear label.
- **Route guards:** unauthenticated users go to login; non-admins cannot reach admin pages.

---

## 5. Business rules

### 5.1 PRD business rules (BR-1 – BR-12)

| ID | Rule | Expected result |
|----|------|-----------------|
| BR-1 | Event code unique across events, on create and update | 409 with a clear message (`EVENT_CODE_EXISTS`) |
| BR-2 | Tickets must be a whole number ≥ 1 | 400; seats unchanged |
| BR-3 | Tickets must not exceed seats available | 400/409 (`INSUFFICIENT_SEATS`); seats unchanged |
| BR-4 | Missing, zero, negative, decimal or non-numeric ticket values are invalid | 400; seats unchanged |
| BR-5 | Past events (date/time already passed) cannot be booked | 400/409 (`EVENT_ALREADY_STARTED`) |
| BR-6 | A booking stores user, event, tickets, totalPrice, bookedAt, status | Verified in DB |
| BR-7 | `totalPrice` = ticket price at time of booking × tickets; later price edits do not change it | Verified (price snapshot) |
| BR-8 | Only the booking's owner can cancel | 403 for others (404 if not found) |
| BR-9 | Cancel only before the event starts | 400/409 after start |
| BR-10 | Cancel sets status to cancelled and returns tickets to seats available | Seats restored |
| BR-11 | A booking cannot be cancelled twice | 409; seats not restored twice |
| BR-12 | Add-seats and event management are admin only | 403 for users |

### 5.2 Implemented clarifications and extensions

- **Seat atomicity:** seat decrement is a single conditional SQL `UPDATE … WHERE seats_available >= n … RETURNING` inside the request transaction, so simultaneous bookings for the last seat cannot oversell (covered by a threaded integration test).
- **Cancel rules:** owner-only, before the event (or the booked movie showtime) starts, exactly once; seats are restored to the single event counter and category capacity frees immediately because availability counts confirmed bookings only.
- **Delete-with-bookings:** deletion is blocked with 409 `EVENT_HAS_BOOKINGS` whenever **any** booking exists for the event — **including cancelled bookings**. The PRD proposed blocking when confirmed bookings exist; the implemented behaviour is deliberately stricter (cancelled bookings block too) to keep booking history referentially intact. Foreign keys are also `ON DELETE RESTRICT` at the database level.
- **Unique codes and emails:** event `code` and user `email` are unique (DB index + service pre-check); uniqueness races surface as the same stable 409 codes. Emails are normalised to lowercase; registration always creates a plain `user`.
- **Pricing:** all money is Indian rupees. Prices are stored as decimals, `totalPrice` is snapshotted at booking time (`unitPrice × tickets`), and the UI formats amounts as INR (`en-IN`). For movies the unit price includes a per-format uplift (Standard +0.00, Dolby Atmos +2.50, LUXE +5.00). Later event price edits never rewrite existing bookings.
- **Category booking metadata (extension beyond the PRD):** optional per-booking metadata (seats, zone, stand/tier, time slot, pass type, movie showtime/caps) validated before any seat change — see `routes.md` §4. Omitting metadata preserves the PRD's quantity-only behaviour.
- **Time semantics:** event datetimes are stored and compared in UTC; `dateTime <= now` counts as started; sold-out events remain listed but are not bookable; cinema showtimes are venue wall-clock times.

---

## 6. Non-functional requirements

| Area | PRD requirement | Implemented status |
|------|-----------------|--------------------|
| Credential storage | Passwords hashed with bcrypt | Yes — bcrypt (`BCRYPT_ROUNDS`, default 12); hashes never serialised |
| Secrets | JWT secret from environment; no secrets committed | Yes — required env vars, fail-fast placeholder rejection, `.gitignore` hardening (see `code-quality.md`). Frontend exposes only the public `VITE_API_URL`. |
| Input validation | Validation on every endpoint; parameterised queries via ORM | Yes — Pydantic schemas + ORM queries throughout |
| CORS | Configured for the frontend origin | Yes — `CORS_ORIGINS` setting |
| Rate limiting | Rate limiting on auth endpoints (nice to have) | **Not implemented yet** (tracked debt) |
| Code quality | Clear comments, meaningful names, no dead code | Refactored for layering; known residual debt is listed in `code-quality.md` |
| Reproducibility | `.env.example`, migrations and seed data | Yes — Alembic migrations `0001`/`0002`, idempotent seed |
| Testing | Unit tests per business rule with fakes + injected clock; integration tests against a real test DB; frontend component tests; 90%+ backend service coverage target | Yes — see `code-quality.md` for the recorded run results |
| Performance assumptions | Not specified beyond responsiveness | Single PostgreSQL instance; availability computed from confirmed bookings per request; no caching layer. Fine at assessment/demo scale; the per-event availability query is the main scaling consideration. |

---

## 7. Process requirements (from the PRD)

- **TDD workflow:** Red (failing test committed) → Green (minimum implementation) → Refactor, with Conventional Commit prefixes and small, frequent commits.
- **AI usage transparency:** co-author trailer on every commit where AI helped; a detailed "My AI Usage" section in the README; raw, unedited AI chat exports in `prompts/` (redacting credentials/personal data is allowed; summarising is not). The `prompts/` transcript is retained per this policy.
- **Deliverables:** working backend + database + frontend, README with setup/screenshots/test report, migrations and seed data.

---

## 8. Acceptance criteria (PRD §15)

1. A user can register, log in and see upcoming events.
2. Search returns correct results for every filter and combinations of them.
3. Booking decreases seats, stores the correct price snapshot, and is rejected for invalid counts, over-capacity requests and past events, leaving seats unchanged.
4. Cancellation works only for the owner, only before the event starts, only once, and restores seats.
5. Admin-only actions are blocked for normal users, in both API and UI.
6. Duplicate event codes are rejected on create and update with a clear error.
7. Tests pass, coverage is high, and the commit history shows TDD.

---

## 9. PRD vs implemented reality

The implemented system intentionally **supersedes** parts of the PRD. Known divergences:

| Area | PRD says | Implemented reality |
|------|----------|---------------------|
| Backend stack | Node.js + TypeScript + Express, Prisma ORM, Zod validation, Jest + Supertest | **FastAPI (Python) + SQLAlchemy 2 + Pydantic**, pytest (unit + integration). The PRD's Node table is superseded; the layered design (routes → services → repositories) and rule coverage are carried over. Frontend tests remain Vitest + React Testing Library as specified. |
| Database | PostgreSQL **or** SQLite; real DB, separate test DB | PostgreSQL (local on 5432 or Docker on 5433), Alembic migrations, separate truncated test database. |
| Categories | 4 categories: concert, conference, sports, theatre | **7 categories**: comedy, concert, conference, exhibition, festival, sports, theatre. |
| Theatre presentation | "Theatre" category | The `theatre` category is presented to users as **Movies**, with a 7-day × 3-showtime board, per-show seat maps and format price uplifts (₹). |
| Seat maps | Explicit **non-goal**: "Seat maps or seat selection (only ticket counts are tracked)" | **Exceeded**: full seat selection exists for movies and comedy, plus zone/stand/tier/slot/pass selection for the other categories — all as optional booking metadata over the original quantity-only core. |
| Booking payload | `{ "tickets": n }` only | Quantity-only bookings still work unchanged; optional category `metadata` (with `template` matching the category) unlocks the extended flows and a live `GET /events/{id}/availability` endpoint that the PRD contract did not include. |
| Delete rule | Proposed: block deletion with 409 if **confirmed** bookings exist | Implemented: blocked if **any** booking exists, including cancelled ones (stricter; keeps history intact). |
| Pricing display | Generic ticket price | Indian rupees throughout: ₹ seed prices, INR formatting, movie uplifts +2.50 / +5.00. (`totalPrice` remains a snapshot: unit price × tickets.) |
| Rate limiting | Nice-to-have NFR | **Not implemented.** |
| Packaging | Docker Compose (if Postgres) | Compose runs **PostgreSQL only**; there is no Docker packaging for the API or SPA yet. |
| README currency | — | The top-level `README.md` predates parts of the refactor (it still describes the pre-split `booking_templates` module, a fetch-based client, and an earlier test tally). `dev_docs/` is the post-refactor source of truth; treat README setup/test-report sections cautiously. |

---

## 10. Open ambiguities carried forward

- How an admin is created was unspecified in the PRD — resolved via the seed script (see §2). There is still no admin-promotion UI or API.
- Reducing seats via event update: the API validates `seatsAvailable >= 0`; the admin UI edits descriptive fields only and uses the dedicated add-seats action for inventory increases.
- No payments, notifications, refunds, multi-tenancy, refresh tokens, or single-event GET endpoint exist (see `architecture.md` §11).
