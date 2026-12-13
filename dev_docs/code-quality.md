# Tixora — Code Quality: Audit and Remediation Record

Record of the post-delivery architecture/secrets refactor: how it was audited, what changed per SOLID principle, the exact file operations, the secrets remediation, the recorded test results, and the remaining debt checklist.

---

## 1. Methodology

1. **Read the current tree first.** Every layer was inventoried from the working tree (routers, controllers, services, repositories, domain, frontend `src/api`, pages/components/lib), and the endpoint list was cross-checked against the router declarations rather than trusted from older docs.
2. **Audit against layering and SOLID.** Each module was checked for single responsibilities, leaked dependencies (SQLAlchemy/FastAPI imports in the wrong layer), duplicated knowledge, dead code, and secret handling.
3. **Refactor behind the existing test suites.** Backend unit tests (fake repositories + frozen clock) and integration tests (real PostgreSQL), plus frontend Vitest tests, were used as the safety net; behaviour (routes, codes, pricing, caps) was preserved while structure moved.
4. **Verify secrets by sweep.** Example/env files, the seed, configuration validators, Compose, and frontend bundles were checked so that no real secret value appears in tracked files or build output (see §5).

Scope note: this refactor changed **structure and secret handling only** — no endpoint, error code, business rule, or user-visible behaviour was intentionally altered.

---

## 2. SOLID — before and after

### S — Single Responsibility

**Before:** `app/booking_templates.py` was a god module mixing catalogue data (seat layouts, zones, stands, slots, passes), movie showtime/pricing logic, metadata validation, and availability read-model building. Routers also mixed HTTP declarations with search parsing and schema→DTO translation. `frontend/src/api/client.ts` mixed transport with per-endpoint knowledge in a hand-rolled fetch wrapper.

**After:**

- The god module is split into `app/domain/` by responsibility: `templates.py` (pure catalogue data), `movies.py` (showtimes + uplift pricing), `validation.py` (one validator per category shape), `availability.py` (read model), `_common.py` (shared helpers). `booking_templates.py` is now only a re-export shim.
- Routers are pure route tables; HTTP translation (search date parsing, explicit-null update check, schema→DTO conversion) moved to `app/controllers/`.
- Frontend transport is a single axios `request` helper; endpoints are thin typed wrappers.

### O — Open/Closed

**Before:** adding a category or endpoint meant editing the god module and the routers' internals.

**After:** new categories slot into existing seams without touching callers — catalogue constants in `domain/templates.py`, a validator dispatched from `validate_booking_metadata`, an availability branch in `build_availability`, and the matching frontend template kind/modal. New endpoints follow a fixed recipe (schema → service → repository Protocol + implementation → controller → route table → client function) without modifying existing layers' internals.

### L — Liskov Substitution

**Before:** services depended on concrete repository classes, so unit tests needed hand-kept fakes that could drift from the real contracts (one known drift remains — see §7).

**After:** services depend on `typing.Protocol` contracts in `repositories/base.py` (`UserRepositoryProtocol`, `EventRepositoryProtocol`, `BookingRepositoryProtocol`). Any implementation honouring the contract — SQLAlchemy today, fakes in unit tests — substitutes freely. One residual leak: `FakeEventRepository.count_bookings` always returns 0, which does not faithfully substitute the real implementation (tracked in §7).

### I — Interface Segregation

**Before:** persistence was reached through concrete modules, and `EventSearchFilters` lived inside the events repository module, forcing services/controllers to import a concrete module for a plain query object.

**After:** three narrow Protocols (users/events/bookings) expose only the operations each service needs, and `EventSearchFilters` moved to `repositories/base.py` as a frozen dataclass. The concrete events repository re-exports it for backwards compatibility only.

### D — Dependency Inversion

**Before:** services knew SQLAlchemy/concrete repositories; routers performed service construction concerns inline; datetime usage was scattered, making date rules hard to test.

**After:**

- Services import **no SQLAlchemy** and depend on repository Protocols + injected `Clock`, `PasswordHasher`, and `TokenIssuer`.
- `app/dependencies.py` is the composition root: `get_*_service` providers build services around concrete repositories; `get_*_controller` providers (`get_auth_controller`, `get_event_controller`, `get_booking_controller`) wrap them for the route tables; `get_current_user` resolves tokens **via `AuthService.get_by_id`** rather than touching the database itself.
- Repositories translate `IntegrityError` → `DuplicateRecordError`, so services map persistence conflicts to stable API codes (`EMAIL_ALREADY_EXISTS`, `EVENT_CODE_EXISTS`) without knowing SQLAlchemy existed.
- `Clock` (`SystemClock` / `FrozenClock`) makes all date-dependent rules deterministic under test.

---

## 3. Layering — before and after

### Backend

**Before:**

```text
routers ──► services ──► concrete repositories ──► SQLAlchemy
   │            ▲
   └── booking_templates.py (data + validation + pricing + availability, imported directly)
```

Routers parsed and translated; services were coupled to concrete persistence; category knowledge was centralised in one module.

**After:**

```text
routers (pure route tables)
   ▼
controllers (HTTP translation) ──► services (business rules, Protocols only)
                                     │            │
                                     ▼            ▼
                              domain/ (category   repositories/base.py (Protocols,
                              validation, movies,  DuplicateRecordError)
                              availability)            ▲
                                                       │
                              repositories/ (concrete SQLAlchemy) ──► PostgreSQL
```

### Frontend

**Before:** a hand-rolled `fetch` client in `src/api/client.ts`; poster/metadata helpers with poster-specific naming (`movieArt.ts`, `MoviePoster`); dead exports (`BrandMark`, `formatDate`) lingering in shared modules; a stray hero image under `public/`; `previews/` scratch assets; the page title still carried the template default.

**After:**

```text
pages ──► components (+ booking/, movies/) ──► context (auth/toast)
   │                                                │
   └──────────────► lib/ (format, seatTemplates, eventArt, movieMetadata, bookingLabels)
                            │
                        api/client.ts (axios + ApiError) ──► api/types.ts
```

Dead exports removed, poster assets centralised under `src/assets/posters/` with `SOURCES.md`, transport normalised on axios, and the document title fixed to "Tixora — Event Tickets".

---

## 4. File operations in the refactor

### Created

| Path | Purpose |
|------|---------|
| `backend/app/controllers/__init__.py`, `auth.py`, `events.py`, `bookings.py` | New HTTP-translation layer between routers and services. |
| `backend/app/domain/__init__.py`, `_common.py`, `templates.py`, `movies.py`, `validation.py`, `availability.py` | Split of the former `booking_templates` god module. |
| `frontend/.env.example` | Documents the sole public frontend variable, `VITE_API_URL`. |
| `frontend/src/lib/eventArt.ts` (+ test), `frontend/src/components/DottedWaves.tsx` (+ test), `frontend/src/assets/posters/*` (20 images + `SOURCES.md`) | Poster system and login canvas introduced alongside the migration. |

### Modified (selected, by area)

- **Backend:** `app/routers/{auth,events,bookings}.py` slimmed to route tables delegating to controllers; `app/services/{auth,events,bookings,availability}.py` decoupled from SQLAlchemy onto Protocols; `app/repositories/{base,users,events,bookings}.py` gained the Protocol contracts, `EventSearchFilters`, and `DuplicateRecordError` translation; `app/dependencies.py` gained `get_*_controller` providers; `app/config.py` became fail-fast (see §5); `app/seed.py` lost its demo admin credential default; `app/booking_templates.py` reduced to the re-export shim; `backend/.env.example` rewritten as names/placeholders only.
- **Frontend:** `src/api/client.ts` migrated from hand-rolled fetch to axios with `ApiError` mapping (including `NETWORK_ERROR` and 204 handling); `src/components/Brand.tsx` and `src/lib/format.ts` pruned of dead exports (see Deleted); `src/lib/format.ts` money formatting pinned to INR (`en-IN`); booking components, `HomePage`, `AdminPage`, `LoginPage`, `Layout`, `SearchFilters`, `EventCard`, `EventForm` updated for the axios client, posters, INR pricing and the new login experience; `frontend/index.html` title fixed; `frontend/scripts/screenshots.mjs` switched to environment-only credentials; `frontend/package.json` gained the axios dependency (and lockfile updated).
- **Repo root:** `docker-compose.yml` password guard added (see §5).

### Renamed

| From | To |
|------|----|
| `frontend/src/lib/movieArt.ts` | `frontend/src/lib/movieMetadata.ts` (deterministic movie metadata; naming now reflects that it holds metadata, not artwork — artwork selection lives in `eventArt.ts`). |

### Deleted

- `frontend/public/hero-concert.jpg` — the one-off hero image; the hero is now pure CSS/SVG.
- `frontend/src/components/movies/MoviePoster.tsx` — superseded by the shared `eventArt` poster system.
- `previews/` scratch assets — removed from the tree.
- Dead export `BrandMark` from `frontend/src/components/Brand.tsx` (only `Brand` remains in use).
- Dead export `formatDate` from `frontend/src/lib/format.ts` (only `formatDateTime` and the other live helpers remain).

---

## 5. Secrets remediation

Goal: **no secret has a coded fallback**, and no tracked file or build artefact contains a real secret. Former demo defaults were removed/rejected without being reproduced anywhere in this record.

- **Fail-fast configuration (`backend/app/config.py`):** `DATABASE_URL` and `JWT_SECRET` are required settings with no defaults. `JWT_SECRET` must be at least 32 characters and must not match the placeholder blocklist — the app refuses to start otherwise. `DATABASE_URL` and `ADMIN_PASSWORD` values that look like unfilled template placeholders are likewise rejected. (The test harness injects its own clearly-labelled test-only secret via the environment; that path is intentionally separate from production config.)
- **Seed admin:** the seeded admin password has no coded default. The seed raises an error if asked to create a new admin without `ADMIN_PASSWORD` set in the environment/`.env`.
- **Compose guard (`docker-compose.yml`):** the database password has no default and uses required interpolation — `${POSTGRES_PASSWORD:?...}` — so `docker compose up` aborts with guidance unless the variable is supplied via shell env, a root `.env`, or `--env-file backend/.env`. **Action for local developers: add `POSTGRES_PASSWORD` to your local `backend/.env` (matching the password in `DATABASE_URL`) before running Compose.** Never rely on a default.
- **Screenshot script (`frontend/scripts/screenshots.mjs`):** admin credentials come exclusively from `ADMIN_EMAIL` / `ADMIN_PASSWORD` environment variables; the script fails fast with instructions if they are unset. No credentials are hardcoded.
- **Frontend exposure:** the only frontend environment variable is the public `VITE_API_URL` (documented in `frontend/.env.example`). No secrets are — or may be — shipped to the browser.
- **Build sweep:** the production frontend build output (`dist/`) was swept for secret-shaped strings after the migration with **0 hits**.
- **Gitignore hardening (`.gitignore`):** `.env` and `.env.*` are ignored (with `!.env.example` carved back in) for both apps, alongside Python caches/coverage, `frontend/node_modules/` and `frontend/dist/`, editor/OS noise, and local artefacts. The `.env.example` templates contain variable names and obvious placeholders only, and both now state that the app refuses placeholder secrets.

---

## 6. Recorded test results

As run by the refactor agents on the post-refactor tree:

| Suite | Result |
|-------|--------|
| Backend unit tests (services + fake repositories + frozen clock) | **84 passed** |
| Backend integration tests (FastAPI + real PostgreSQL test DB) | **118 passed** |
| Frontend tests (Vitest + React Testing Library) | **69 passed** |
| Frontend production build (`tsc -b && vite build`) | **OK** |
| Frontend lint (`oxlint`) | **8 pre-existing warnings, 0 errors** (unchanged by the refactor) |

Notes:

- The backend totals (84 + 118) agree with the README test report; the README's frontend tally (61) predates the refactor — the post-refactor run recorded **69**.
- Integration tests run against a real, separate PostgreSQL test database truncated between tests (not an in-memory substitute), including the threaded last-seat oversell test.

---

## 7. Remaining debt and TODO checklist

- [ ] **Add `POSTGRES_PASSWORD` to your local `backend/.env`** (matching `DATABASE_URL`) before any `docker compose up` — Compose intentionally refuses to start without it.
- [ ] Migrate the JWT secret setting to `SecretStr` so the value is masked in logs/reprs and cannot leak via accidental printing.
- [ ] Add a generic 500 exception handler in `main.py` so unhandled errors return the standard `{error:{code,message}}` envelope instead of the server default.
- [ ] **Token storage (XSS note):** the access token lives in `localStorage` (`AuthContext`), which is readable by any script running on the page origin. Acceptable for this assessment scope; a production hardening step would move to an `HttpOnly` cookie session or a short-lived in-memory token with refresh.
- [ ] No rate limiting exists on auth (or any) endpoints — the PRD lists it as a nice-to-have; add throttling before any public deployment.
- [ ] `FakeEventRepository.count_bookings` in `backend/tests/unit/fakes.py` always returns 0 and therefore does not faithfully substitute the real repository — the delete-guard rule (`EVENT_HAS_BOOKINGS`) is only truly exercised by integration tests. Make the fake count actual bookings.
- [ ] Large pages without page-level tests: `HomePage` (434 lines), `MovieBookingModal`, and `AdminPage` carry much of the orchestration logic in the component; component tests cover the booking templates and modals' children, but full page-flow tests would de-risk further refactors.
- [ ] Category knowledge is duplicated between backend (`app/domain/`) and frontend (`seatTemplates.ts`, `bookingLabels.ts`, `eventArt.ts`, chip lists in `HomePage`/`AdminPage`) — e.g. zone/stand/slot/pass labels and caps exist on both sides. A shared catalogue (or codegen) would eliminate drift risk.
- [ ] No single-event `GET /api/events/{id}` endpoint exists (by design/constraint — see `architecture.md` §11); revisit only with route-ordering care.
- [ ] Docker packaging covers PostgreSQL only — containerising the API/SPA (with migrations + seed entrypoints) remains future work.
- [ ] Refresh the top-level `README.md`: it still describes the pre-refactor layout (god module, fetch client) and an older frontend test tally, and its setup section predates the fail-fast secret rules. `dev_docs/` is currently the accurate reference.
- [ ] `prompts/` transcript retained intentionally per PRD AI-usage policy (raw session export, credentials/personal data redacted as the PRD permits) — do not delete; re-check redaction before any public release.
