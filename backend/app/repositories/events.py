import uuid
from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal

from sqlalchemy import func, or_, select, update
from sqlalchemy.orm import Session
from sqlalchemy.orm.attributes import set_committed_value

from app.models import Booking, Event, EventCategory


@dataclass(frozen=True)
class EventSearchFilters:
    q: str | None = None
    name: str | None = None
    venue: str | None = None
    category: EventCategory | None = None
    date_from: datetime | None = None
    date_to: datetime | None = None
    min_price: Decimal | None = None
    max_price: Decimal | None = None


class EventRepository:
    def __init__(self, session: Session):
        self.session = session

    def get(self, event_id: uuid.UUID) -> Event | None:
        return self.session.get(Event, event_id)

    def get_for_update(self, event_id: uuid.UUID) -> Event | None:
        statement = select(Event).where(Event.id == event_id).with_for_update()
        return self.session.scalar(statement)

    def get_by_code(self, code: str) -> Event | None:
        return self.session.scalar(select(Event).where(Event.code == code))

    def add(self, event: Event) -> Event:
        self.session.add(event)
        self.session.flush()
        return event

    def save(self, event: Event) -> Event:
        self.session.add(event)
        self.session.flush()
        return event

    def delete(self, event: Event) -> None:
        self.session.delete(event)
        self.session.flush()

    def list_upcoming(self, now: datetime) -> list[Event]:
        statement = (
            select(Event)
            .where(Event.date_time > now)
            .order_by(Event.date_time.asc())
        )
        return list(self.session.scalars(statement))

    def search(self, filters: EventSearchFilters) -> list[Event]:
        statement = select(Event)
        if filters.q:
            pattern = f"%{filters.q}%"
            statement = statement.where(
                or_(Event.name.ilike(pattern), Event.venue.ilike(pattern))
            )
        if filters.name:
            statement = statement.where(Event.name.ilike(f"%{filters.name}%"))
        if filters.venue:
            statement = statement.where(Event.venue.ilike(f"%{filters.venue}%"))
        if filters.category:
            statement = statement.where(Event.category == filters.category)
        if filters.date_from:
            statement = statement.where(Event.date_time >= filters.date_from)
        if filters.date_to:
            statement = statement.where(Event.date_time <= filters.date_to)
        if filters.min_price is not None:
            statement = statement.where(Event.ticket_price >= filters.min_price)
        if filters.max_price is not None:
            statement = statement.where(Event.ticket_price <= filters.max_price)
        statement = statement.order_by(Event.date_time.asc())
        return list(self.session.scalars(statement))

    def count_bookings(self, event_id: uuid.UUID) -> int:
        statement = select(func.count()).select_from(Booking).where(
            Booking.event_id == event_id
        )
        return int(self.session.scalar(statement) or 0)

    def decrement_seats(self, event_id: uuid.UUID, tickets: int) -> int | None:
        """Atomically decrement seats; returns remaining seats or None if unavailable."""
        event = self.session.get(Event, event_id)
        statement = (
            update(Event)
            .where(Event.id == event_id, Event.seats_available >= tickets)
            .values(seats_available=Event.seats_available - tickets)
            .returning(Event.seats_available)
            .execution_options(synchronize_session=False)
        )
        remaining = self.session.execute(statement).scalar_one_or_none()
        if remaining is None:
            return None
        if event is not None:
            set_committed_value(event, "seats_available", remaining)
        return int(remaining)

    def restore_seats(self, event_id: uuid.UUID, tickets: int) -> int:
        event = self.session.get(Event, event_id)
        statement = (
            update(Event)
            .where(Event.id == event_id)
            .values(seats_available=Event.seats_available + tickets)
            .returning(Event.seats_available)
            .execution_options(synchronize_session=False)
        )
        restored = self.session.execute(statement).scalar_one()
        if event is not None:
            set_committed_value(event, "seats_available", restored)
        return int(restored)
