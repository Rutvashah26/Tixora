"""Seed the database with an admin account and demo events.

Usage (from the backend directory, with the virtualenv active):

    python -m app.seed

Idempotent: the admin is only created when missing. Demo events are
keyed by their code — missing ones are inserted, existing ones have
their descriptive fields (name, venue, category, date, price) refreshed
and seat inventory reset to the seed total minus already-booked
tickets. Re-running the seed therefore picks up renamed/repriced demo
events without wiping bookings or overselling them.

Demo catalogue is India-focused: Ahmedabad-headlined concerts and
movies for the December 2026 season, plus year-round Indian events.
All prices are in Indian rupees (₹).
"""

from datetime import datetime, timedelta, timezone
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db import engine, SessionLocal
from app.models import Base, Booking, BookingStatus, Event, EventCategory, User, UserRole
from app.security import PasswordHasher

IST = timezone(timedelta(hours=5, minutes=30))


def _ist(year: int, month: int, day: int, hour: int = 19, minute: int = 0) -> datetime:
    """A wall-clock time in India (IST), returned timezone-aware."""

    return datetime(year, month, day, hour, minute, tzinfo=IST)


def seed() -> None:
    settings = get_settings()
    Base.metadata.create_all(engine)

    hasher = PasswordHasher(rounds=settings.bcrypt_rounds)
    admin_email = settings.admin_email.strip().lower()

    with SessionLocal() as session:
        _seed_admin(session, settings, hasher, admin_email)
        _seed_events(session)
        session.commit()

    print(f"Admin ready: {admin_email}")
    print(f"Demo events ready. JWT secret source: environment/.env")


def _seed_admin(session: Session, settings, hasher: PasswordHasher, admin_email: str) -> None:
    existing = session.scalar(select(User).where(User.email == admin_email))
    if existing is not None:
        if existing.role != UserRole.admin:
            existing.role = UserRole.admin
        return
    if not settings.admin_password:
        raise RuntimeError(
            "ADMIN_PASSWORD must be set in the environment or .env "
            "to create the seeded admin (see .env.example)"
        )
    session.add(
        User(
            name=settings.admin_name,
            email=admin_email,
            password_hash=hasher.hash(settings.admin_password),
            role=UserRole.admin,
        )
    )


def _seed_events(session: Session) -> None:
    now = datetime.now(timezone.utc)
    demo_events = [
        {
            "code": "EVT-ROCK-001",
            "name": "Sunidhi Chauhan Live",
            "venue": "Karnavati University Ground, Ahmedabad",
            "category": EventCategory.concert,
            "date_time": _ist(2026, 12, 19, 19),
            "ticket_price": Decimal("1499.00"),
            "seats_available": 1500,
        },
        {
            "code": "EVT-TECH-002",
            "name": "India AI & Tech Conference",
            "venue": "Bengaluru International Exhibition Centre, Bengaluru",
            "category": EventCategory.conference,
            "date_time": now + timedelta(days=30),
            "ticket_price": Decimal("2999.00"),
            "seats_available": 150,
        },
        {
            "code": "EVT-DERBY-003",
            "name": "India vs Australia T20",
            "venue": "Narendra Modi Stadium, Ahmedabad",
            "category": EventCategory.sports,
            "date_time": now + timedelta(days=7),
            "ticket_price": Decimal("999.00"),
            "seats_available": 500,
        },
        {
            "code": "EVT-PLAY-004",
            "name": "Pushpa 2: The Rule",
            "venue": "PVR Cinemas, Hyderabad",
            "category": EventCategory.theatre,
            "date_time": now + timedelta(days=21),
            "ticket_price": Decimal("350.00"),
            "seats_available": 80,
        },
        {
            "code": "EVT-NEON-005",
            "name": "Aditya Gadhvi Live",
            "venue": "Sabarmati Riverfront, Ahmedabad",
            "category": EventCategory.concert,
            "date_time": _ist(2026, 12, 21, 19),
            "ticket_price": Decimal("999.00"),
            "seats_available": 1200,
        },
        {
            "code": "EVT-CUP-006",
            "name": "Indian Super League: Mumbai City FC vs Mohun Bagan",
            "venue": "DY Patil Stadium, Navi Mumbai",
            "category": EventCategory.sports,
            "date_time": now + timedelta(days=18),
            "ticket_price": Decimal("749.00"),
            "seats_available": 320,
        },
        {
            "code": "EVT-HAMLET-007",
            "name": "Stree 2",
            "venue": "INOX Cinemas, Mumbai",
            "category": EventCategory.theatre,
            "date_time": now + timedelta(days=25),
            "ticket_price": Decimal("280.00"),
            "seats_available": 18,
        },
        {
            "code": "EVT-SUMMIT-008",
            "name": "Startup India Summit",
            "venue": "Jio World Centre, Mumbai",
            "category": EventCategory.conference,
            "date_time": now + timedelta(days=38),
            "ticket_price": Decimal("4999.00"),
            "seats_available": 140,
        },
        {
            "code": "EVT-COMEDY-009",
            "name": "Kapil Sharma Live",
            "venue": "Shanmukhananda Hall, Mumbai",
            "category": EventCategory.comedy,
            "date_time": now + timedelta(days=10),
            "ticket_price": Decimal("1299.00"),
            "seats_available": 60,
        },
        {
            "code": "EVT-OPERA-010",
            "name": "Mughal-e-Azam — The Musical",
            "venue": "Grand Theatre, Mumbai",
            "category": EventCategory.theatre,
            "date_time": now + timedelta(days=60),
            "ticket_price": Decimal("1200.00"),
            "seats_available": 8,
        },
        {
            "code": "EVT-STANDUP-011",
            "name": "Zakir Khan — Stand-Up Special",
            "venue": "India Habitat Centre, New Delhi",
            "category": EventCategory.comedy,
            "date_time": now + timedelta(days=12),
            "ticket_price": Decimal("899.00"),
            "seats_available": 40,
        },
        {
            "code": "EVT-FEST-012",
            "name": "Rann Utsav Festival",
            "venue": "Dhordo, Kutch, Gujarat",
            "category": EventCategory.festival,
            "date_time": now + timedelta(days=40),
            "ticket_price": Decimal("1999.00"),
            "seats_available": 300,
        },
        {
            "code": "EVT-EXPO-013",
            "name": "India Handloom & Craft Expo",
            "venue": "Pragati Maidan, New Delhi",
            "category": EventCategory.exhibition,
            "date_time": now + timedelta(days=33),
            "ticket_price": Decimal("299.00"),
            "seats_available": 200,
        },
        {
            "code": "EVT-MOVIE-014",
            "name": "Avengers: Doomsday",
            "venue": "PVR Cinemas, Ahmedabad",
            "category": EventCategory.theatre,
            "date_time": _ist(2026, 12, 17, 10, 30),
            "ticket_price": Decimal("350.00"),
            "seats_available": 150,
        },
        {
            "code": "EVT-MOVIE-015",
            "name": "Dune: Part Three",
            "venue": "INOX IMAX, Ahmedabad",
            "category": EventCategory.theatre,
            "date_time": _ist(2026, 12, 18, 10, 30),
            "ticket_price": Decimal("400.00"),
            "seats_available": 120,
        },
        {
            "code": "EVT-MOVIE-016",
            "name": "Eetha",
            "venue": "Cinepolis, Ahmedabad",
            "category": EventCategory.theatre,
            "date_time": _ist(2026, 12, 19, 10, 30),
            "ticket_price": Decimal("250.00"),
            "seats_available": 100,
        },
        {
            "code": "EVT-MOVIE-017",
            "name": "Ramayana",
            "venue": "PVR Cinemas, Ahmedabad",
            "category": EventCategory.theatre,
            "date_time": _ist(2026, 12, 20, 10, 30),
            "ticket_price": Decimal("400.00"),
            "seats_available": 120,
        },
        {
            "code": "EVT-COLDPLAY-018",
            "name": "Coldplay — Music of the Spheres",
            "venue": "Narendra Modi Stadium, Ahmedabad",
            "category": EventCategory.concert,
            "date_time": _ist(2026, 12, 26, 19),
            "ticket_price": Decimal("7999.00"),
            "seats_available": 5000,
        },
    ]

    existing_by_code = {event.code: event for event in session.scalars(select(Event))}
    for row in demo_events:
        existing = existing_by_code.get(row["code"])
        if existing is None:
            session.add(Event(**row))
            continue
        # Refresh descriptive fields on re-seed. Seat inventory resets to
        # the seed total minus tickets already booked against this event,
        # so renamed events don't inherit a depleted counter.
        for field, value in row.items():
            if field == "code":
                continue
            if field == "seats_available":
                booked = session.scalar(
                    select(func.coalesce(func.sum(Booking.tickets), 0)).where(
                        Booking.event_id == existing.id,
                        Booking.status != BookingStatus.cancelled,
                    )
                )
                existing.seats_available = max(0, value - int(booked or 0))
                continue
            setattr(existing, field, value)


if __name__ == "__main__":
    seed()
