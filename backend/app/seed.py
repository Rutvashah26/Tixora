"""Seed the database with an admin account and demo events.

Usage (from the backend directory, with the virtualenv active):

    python -m app.seed

Idempotent: the admin is only created when missing and demo events are only
inserted when the events table is empty.
"""

from datetime import datetime, timedelta, timezone
from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db import engine, SessionLocal
from app.models import Base, Event, EventCategory, User, UserRole
from app.security import PasswordHasher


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
            "name": "Midnight Rock Live",
            "venue": "Grand Arena",
            "category": EventCategory.concert,
            "date_time": now + timedelta(days=14),
            "ticket_price": Decimal("75.00"),
            "seats_available": 200,
        },
        {
            "code": "EVT-TECH-002",
            "name": "Python & AI Conference",
            "venue": "Convention Centre",
            "category": EventCategory.conference,
            "date_time": now + timedelta(days=30),
            "ticket_price": Decimal("120.00"),
            "seats_available": 150,
        },
        {
            "code": "EVT-DERBY-003",
            "name": "City Derby Final",
            "venue": "National Stadium",
            "category": EventCategory.sports,
            "date_time": now + timedelta(days=7),
            "ticket_price": Decimal("45.00"),
            "seats_available": 500,
        },
        {
            "code": "EVT-PLAY-004",
            "name": "The Clockmaker's Tale",
            "venue": "Royal Theatre",
            "category": EventCategory.theatre,
            "date_time": now + timedelta(days=21),
            "ticket_price": Decimal("60.00"),
            "seats_available": 80,
        },
        {
            "code": "EVT-NEON-005",
            "name": "Neon Nights Festival",
            "venue": "Harbour Grounds",
            "category": EventCategory.concert,
            "date_time": now + timedelta(days=45),
            "ticket_price": Decimal("89.00"),
            "seats_available": 12,
        },
        {
            "code": "EVT-CUP-006",
            "name": "Champions Cup Semi-Final",
            "venue": "Olympic Stadium",
            "category": EventCategory.sports,
            "date_time": now + timedelta(days=18),
            "ticket_price": Decimal("95.00"),
            "seats_available": 320,
        },
        {
            "code": "EVT-HAMLET-007",
            "name": "Hamlet: After Dark",
            "venue": "Old Vic Theatre",
            "category": EventCategory.theatre,
            "date_time": now + timedelta(days=25),
            "ticket_price": Decimal("55.00"),
            "seats_available": 18,
        },
        {
            "code": "EVT-SUMMIT-008",
            "name": "FutureStack Summit",
            "venue": "Innovation Hall",
            "category": EventCategory.conference,
            "date_time": now + timedelta(days=38),
            "ticket_price": Decimal("210.00"),
            "seats_available": 140,
        },
        {
            "code": "EVT-COMEDY-009",
            "name": "Laugh Track Live",
            "venue": "Riverside Comedy Club",
            "category": EventCategory.theatre,
            "date_time": now + timedelta(days=10),
            "ticket_price": Decimal("35.00"),
            "seats_available": 60,
        },
        {
            "code": "EVT-OPERA-010",
            "name": "La Traviata",
            "venue": "Grand Opera House",
            "category": EventCategory.theatre,
            "date_time": now + timedelta(days=60),
            "ticket_price": Decimal("130.00"),
            "seats_available": 8,
        },
    ]

    existing = set(session.scalars(select(Event.code)))
    for row in demo_events:
        if row["code"] not in existing:
            session.add(Event(**row))


if __name__ == "__main__":
    seed()
