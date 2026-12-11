# Product Requirements Document: Event Ticket Booking System

Incubyte TDD Kata | Full-stack assessment | Version 1.0

---

## 1. Overview

### 1.1 Purpose
Build a full-stack Event Ticket Booking System where users browse, search and book tickets for events, and admins manage events and seat inventory. The project is judged as much on **process** (TDD, clean code, Git history, transparent AI usage) as on the finished product.

### 1.2 Goals
- Deliver a RESTful backend with JWT authentication, a persistent database, and strictly enforced business rules.
- Deliver a responsive React + Tailwind single-page application that consumes the API.
- Demonstrate Red-Green-Refactor in the commit history, especially for backend logic.
- Document everything, including a mandatory "My AI Usage" section and raw AI chat history.

### 1.3 Non-goals
- Real payment processing.
- Email or SMS notifications.
- Seat maps or seat selection (only ticket counts are tracked).
- Multi-tenant organisations or refund workflows.

---

## 2. Users and Roles

| Role  | Capabilities |
|-------|--------------|
| Guest | Register, log in |
| User  | Browse and search events, book tickets, view own bookings, cancel own bookings |
| Admin | Everything a user can do, plus create, update and delete events and add seats |

Note: the spec does not say how a user becomes an admin.
Decision: a `role` field (`user` default, `admin`) on the user, with admins created via a seed script. Registration must never allow self-assigning admin.

---

## 3. Technology Decisions

| Layer | Choice | Reason |
|-------|--------|--------|
| Backend | Node.js + TypeScript + Express | Fast tests, easy layering |
| Database | PostgreSQL or SQLite (file) | A real DB is required; in-memory is not accepted |
| ORM | Prisma | Migrations, typed models |
| Auth | JWT (jsonwebtoken) + bcrypt | Token-based auth as required |
| Validation | Zod | Clear, structured error messages |
| Backend tests | Jest + Supertest | Unit and integration tests |
| Frontend | React (Vite) + Tailwind CSS + HTML5/CSS3 | Mandated |
| Frontend tests | Vitest + React Testing Library | Component tests |
| Tooling | ESLint, Prettier, Docker Compose (if Postgres) | Consistency |

Tests run against a separate **test database** (a real DB, reset between tests), not an in-memory mock.

---

## 3.1 Data Model

### User
| Field | Type | Notes |
|-------|------|-------|
| id | UUID / int, PK | |
| name | string | required |
| email | string | unique, lowercase |
| passwordHash | string | bcrypt, never returned |
| role | enum (user, admin) | default user |
| createdAt | datetime | |

### Event
| Field | Type | Notes |
|-------|------|-------|
| id | UUID / int, PK | unique ID (required) |
| code | string | UNIQUE event code (required) |
| name | string | required |
| venue | string | required |
| category | enum | concert, conference, sports, theatre |
| dateTime | datetime (UTC) | required |
| ticketPrice | decimal | >= 0 |
| seatsAvailable | integer | >= 0 |
| createdAt / updatedAt | datetime | |

### Booking
| Field | Type | Notes |
|-------|------|-------|
| id | UUID / int, PK | |
| userId | FK to User | |
| eventId | FK to Event | |
| tickets | integer | >= 1 |
| totalPrice | decimal | snapshot: ticket price at booking time x tickets |
| bookedAt | datetime | |
| status | enum (confirmed, cancelled) | |
| cancelledAt | datetime, nullable | optional but useful |

---

## 4. Functional Requirements

### 4.1 Authentication
- **FR-A1** `POST /api/auth/register`: create a user with name, email, password. Reject duplicate emails (409) and invalid input (400). Never return the password hash.
- **FR-A2** `POST /api/auth/login`: verify credentials, return a JWT and user profile. Invalid credentials return 401 with a generic message.
- **FR-A3** Protected endpoints require `Authorization: Bearer <token>`. Missing, expired or invalid tokens return 401. Insufficient role returns 403.

### 4.2 Events
- **FR-E1** `POST /api/events` (Admin): create an event. Rejects a duplicate event code (409) with a clear error. Validates all fields.
- **FR-E2** `GET /api/events`: list upcoming events only (dateTime in the future), sorted by date ascending.
- **FR-E3** `GET /api/events/search`: filter by any combination of name (partial, case-insensitive), venue, category, date range (`from`, `to`) and price range (`minPrice`, `maxPrice`). Register this route before `/:id` routes.
- **FR-E4** `PUT /api/events/:id` (Admin): update details. Changing the code to one used by a different event is rejected (409). Keeping its own code is allowed.
- **FR-E5** `DELETE /api/events/:id` (Admin): delete an event. See section 8 for the decision on events with bookings.
- **FR-E6** `POST /api/events/:id/add-seats` (Admin): body `{ "seats": 50 }`. Seats must be a positive whole number; increases `seatsAvailable`.

### 4.3 Bookings
- **FR-B1** `POST /api/events/:id/book`: body `{ "tickets": 2 }`. On success, decrement seats and create a confirmed booking with total price snapshot and timestamp.
- **FR-B2** `GET /api/bookings/me`: list the logged-in user's bookings (with event summary), newest first.
- **FR-B3** `POST /api/bookings/:id/cancel`: cancel own booking only.

---

## 5. Business Rules (all must be test-covered)

| ID | Rule | Expected result |
|----|------|-----------------|
| BR-1 | Event code must be unique across events, on create and update | 409 with clear message |
| BR-2 | Tickets must be a whole number >= 1 | 400; seats unchanged |
| BR-3 | Tickets must not exceed seats available | 400/409; seats unchanged |
| BR-4 | Missing, zero, negative, decimal or non-numeric ticket values are invalid | 400; seats unchanged |
| BR-5 | Past events (date/time already passed) cannot be booked | 400/409 |
| BR-6 | A booking stores user, event, tickets, totalPrice, bookedAt, status | verified in DB |
| BR-7 | totalPrice = ticket price at time of booking x tickets; later price edits do not change it | verified |
| BR-8 | Only the booking's owner can cancel | 403 for others (404 if not found) |
| BR-9 | Cancel only before the event starts | 400/409 after start |
| BR-10 | Cancel sets status to cancelled and returns tickets to seats available | seats restored |
| BR-11 | A booking cannot be cancelled twice | 409; seats not restored twice |
| BR-12 | Add-seats and event management are admin only | 403 for users |

---

## 6. API Contract Summary

| Method | Path | Auth | Success | Key errors |
|--------|------|------|---------|------------|
| POST | /api/auth/register | none | 201 | 400, 409 |
| POST | /api/auth/login | none | 200 | 400, 401 |
| POST | /api/events | Admin | 201 | 400, 401, 403, 409 |
| GET | /api/events | Token | 200 | 401 |
| GET | /api/events/search | Token | 200 | 400, 401 |
| PUT | /api/events/:id | Admin | 200 | 400, 403, 404, 409 |
| DELETE | /api/events/:id | Admin | 204 | 403, 404 |
| POST | /api/events/:id/book | Token | 201 | 400, 404, 409 |
| POST | /api/events/:id/add-seats | Admin | 200 | 400, 403, 404 |
| GET | /api/bookings/me | Token | 200 | 401 |
| POST | /api/bookings/:id/cancel | Token | 200 | 403, 404, 409 |

All errors use one consistent JSON shape:

```json
{ "error": { "code": "EVENT_CODE_EXISTS", "message": "An event with code X already exists" } }
```

---

## 7. Frontend Requirements

| Screen | Requirements |
|--------|--------------|
| Register / Login | Forms with inline validation, error display, token stored and attached to requests |
| Home / Dashboard | Grid of upcoming events: name, venue, category, date/time, price, seats left |
| Search and filter | Name, venue, category, date range, price range; reset; empty state |
| Book | "Book" button opens a ticket-count chooser (1 to seats left) with live total; DISABLED if sold out or event started, with a clear label |
| My Bookings | List with event, tickets, total, booked date, status; "Cancel" shown only on confirmed bookings for events not yet started; confirmation dialog |
| Admin panel | Add, edit and delete events; add seats; visible only to admins |
| UX | Responsive (mobile first), loading skeletons, toasts, error states, accessible forms |

Route guards: unauthenticated users go to login; non-admins cannot reach admin pages (the backend remains the source of truth).

---

## 8. Ambiguities and Proposed Decisions

Document these in the README as assumptions.

- **Deleting events with bookings:** block deletion with a 409 if confirmed bookings exist (or cancel them first). Pick one and test it.
- **Reducing seats via update:** seatsAvailable must never go negative; prefer add-seats for increases.
- **Concurrency:** seat decrement must be atomic, e.g. `UPDATE ... WHERE seatsAvailable >= n` inside a transaction, so simultaneous bookings cannot oversell. Add a test for this.
- **Time zones:** store UTC, compare against server UTC now, display in the user's local time.
- **Event starts exactly now:** treat `dateTime <= now` as started.
- **Sold-out events:** still listed, but not bookable.
- **Time source:** inject a clock into services so date rules are deterministic in tests.

---

## 9. Architecture

Layered design following SOLID:

- **Routes / Controllers:** HTTP only (parse, call service, shape response).
- **Services:** business rules (AuthService, EventService, BookingService).
- **Repositories:** all database access behind interfaces (dependency inversion).
- **Middleware:** authentication, role authorization, validation, central error handler.
- **Domain errors:** typed errors (ValidationError, ConflictError, ForbiddenError, NotFoundError) mapped to HTTP codes in one place.
- **Clock abstraction** for date logic.

Suggested structure:

```
repo/
  backend/
    src/ (routes, controllers, services, repositories, middleware, errors, config)
    tests/ (unit, integration)
  frontend/
    src/ (api, components, pages, hooks, context)
  prompts/            # raw AI chat exports
  README.md
  docker-compose.yml  # only if using Postgres
```

---

## 10. Development Process and Phases

| Phase | Focus | Output |
|-------|-------|--------|
| 0. Setup | New repo, tooling, DB, test harness | Green empty test run |
| 1. Auth | Register/login, JWT, role middleware (TDD) | Auth endpoints + tests |
| 2. Events | CRUD, unique code, upcoming list, add-seats (TDD) | Event endpoints + tests |
| 3. Search | Combined filters (TDD) | Search endpoint + tests |
| 4. Bookings | Book, atomic seats, price snapshot, my bookings (TDD) | Booking endpoints + tests |
| 5. Cancellation | Ownership, time and double-cancel rules (TDD) | Cancel endpoint + tests |
| 6. Hardening | Coverage review, concurrency test, error format, refactor | High coverage report |
| 7. Frontend | Auth, events, search, booking, bookings, admin UI | Working SPA |
| 8. Polish and docs | Responsive design, screenshots, README, test report | Complete README |
| 9. Delivery | prompts/ folder, final checks, submit; optional deploy | Repo link or bundle |

### TDD workflow per feature
1. **Red:** commit a failing test (`test: ...`).
2. **Green:** commit the minimum code to pass (`feat: ...`).
3. **Refactor:** commit cleanup with tests still green (`refactor: ...`).

Use Conventional Commit prefixes. Keep commits small and frequent.

---

## 11. Testing Strategy

- **Unit tests:** services with fake repositories and a fake clock; each business rule BR-1 to BR-12.
- **Integration tests:** Supertest against the real test DB for each endpoint, including auth failures and role checks.
- **Edge cases:** tickets of 0, -1, 1.5, "2", null, missing; tickets equal to seats (sells out exactly); tickets seats+1; event one second in the past; double cancel; cancelling another user's booking; price change after booking; duplicate code on update vs self-update; concurrent bookings for the last seat.
- **Frontend tests:** disabled Book button states, ticket chooser limits, conditional Cancel button, admin-only visibility.
- **Coverage target:** 90%+ on backend services, with the report included in the README.

---

## 12. Non-Functional Requirements

- Passwords hashed with bcrypt; JWT secret from environment variables; no secrets committed.
- Input validation on every endpoint; parameterized queries via ORM.
- CORS configured for the frontend origin; rate limiting on auth endpoints (nice to have).
- Clear code comments, meaningful names, no dead code.
- Reproducible setup using `.env.example`, migrations and seed data.

---

## 13. AI Usage Policy Compliance

- Add a co-author trailer to EVERY commit where AI helped. Put two blank lines at the end of the message, then:

```
Co-authored-by: AI Tool Name <AI@users.noreply.github.com>
```

- README must contain a detailed **"My AI Usage"** section: tools used, how they were used, and a reflection on impact.
- Place raw, unedited AI chat exports in `prompts/` (every session). Redacting credentials, personal info and local paths is allowed; summarising or editing is not.
- Be ready to discuss AI usage in the interview.

---

## 14. Deliverables Checklist

- [ ] New public Git repo or verified Git bundle (`git bundle create <name>.bundle --all`, then `git bundle verify <name>.bundle`)
- [ ] Commit history showing Red-Green-Refactor
- [ ] Working backend, database and frontend
- [ ] README: project explanation, local setup for backend and frontend, screenshots, My AI Usage, test report
- [ ] `prompts/` folder with complete raw AI history
- [ ] AI co-author trailers on relevant commits
- [ ] (Bonus) Live deployment link

---

## 15. Acceptance Criteria

1. A user can register, log in and see upcoming events.
2. Search returns correct results for every filter and combinations of them.
3. Booking decreases seats, stores the correct price snapshot, and is rejected for invalid counts, over-capacity requests and past events, leaving seats unchanged.
4. Cancellation works only for the owner, only before the event starts, only once, and restores seats.
5. Admin-only actions are blocked for normal users, in both API and UI.
6. Duplicate event codes are rejected on create and update with a clear error.
7. Tests pass, coverage is high, and the commit history shows TDD.

---

## 16. Risks

| Risk | Mitigation |
|------|------------|
| Overselling under concurrency | Atomic conditional update and a concurrency test |
| Date logic flakiness | Injected clock, UTC everywhere |
| Weak TDD evidence | Always commit the failing test first |
| Missing AI trailers or prompt exports | Checklist item before every commit and at submission |
| Reusing earlier assessment code | Fresh repo, own implementation |
