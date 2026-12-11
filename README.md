# Event Ticket Booking System

A full-stack Event Ticket Booking System built test-first from the Incubyte TDD Kata PRD.

- **Backend:** Python 3.14, FastAPI, SQLAlchemy 2, PostgreSQL, JWT auth, bcrypt
- **Frontend:** React + Vite + Tailwind CSS
- **Tests:** pytest (unit + integration against a real PostgreSQL test database), Vitest + React Testing Library

> This README is expanded in the final documentation phase (setup, API, screenshots,
> test report, assumptions, AI usage).

## Repository layout

```
backend/            FastAPI application, migrations, tests
frontend/           React SPA
prompts/            Raw AI chat exports (assessment requirement)
docker-compose.yml  Optional PostgreSQL container (host port 5433)
```

## Quick start (backend)

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
alembic upgrade head
python -m app.seed
uvicorn app.main:app --reload
```

The API is served at `http://127.0.0.1:8000`, with interactive docs at `/docs`.
