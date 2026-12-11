# TicketHub frontend

React 19 + TypeScript + Vite + Tailwind CSS 4 single-page app for the Event Ticket Booking
System. See the [root README](../README.md) for the full project documentation.

## Commands

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # type-check + production build
npm test         # Vitest + React Testing Library (run once)
npm run test:watch
npm run lint     # oxlint
```

The app calls `http://127.0.0.1:8000/api` by default. Override it with `VITE_API_URL`:

```bash
# .env.local
VITE_API_URL=http://127.0.0.1:8000/api
```

The backend must be running and must allow the dev origin via its `CORS_ORIGINS` setting.

## Structure

```
src/
  api/          fetch client, shared TypeScript types
  components/   layout, guards, event card, booking modal, dialogs, fields
  context/      AuthContext (JWT in localStorage) and ToastContext
  lib/          formatting and booking-availability helpers
  pages/        Login, Register, Home, My bookings, Admin
  test/         Vitest setup
scripts/
  screenshots.mjs  Playwright capture used for docs/screenshots
```

## Behaviour notes

- The Book button is disabled for sold-out and already-started events.
- The booking modal clamps tickets to `1..seatsAvailable` and shows a live total.
- Cancel is offered only for confirmed bookings of events that have not started.
- Admin routes are guarded in the UI; the API enforces the same role check.
