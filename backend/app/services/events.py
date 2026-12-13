import uuid
from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal

from app.clock import Clock
from app.errors import ConflictError, NotFoundError, ValidationError
from app.models import Event, EventCategory
from app.repositories.base import (
    DuplicateRecordError,
    EventRepositoryProtocol,
    EventSearchFilters,
)


@dataclass(frozen=True)
class EventData:
    code: str
    name: str
    venue: str
    category: EventCategory
    date_time: datetime
    ticket_price: Decimal
    seats_available: int


@dataclass(frozen=True)
class EventUpdateData:
    code: str | None = None
    name: str | None = None
    venue: str | None = None
    category: EventCategory | None = None
    date_time: datetime | None = None
    ticket_price: Decimal | None = None
    seats_available: int | None = None


class EventService:
    """Event catalogue rules; talks only to ``EventRepositoryProtocol``."""

    def __init__(self, events: EventRepositoryProtocol, clock: Clock):
        self.events = events
        self.clock = clock

    def create(self, data: EventData) -> Event:
        if self.events.get_by_code(data.code) is not None:
            raise self._code_conflict(data.code)

        event = Event(
            code=data.code,
            name=data.name,
            venue=data.venue,
            category=data.category,
            date_time=data.date_time,
            ticket_price=data.ticket_price,
            seats_available=data.seats_available,
        )
        try:
            return self.events.add(event)
        except DuplicateRecordError as exc:
            raise self._code_conflict(data.code) from exc

    def get(self, event_id: uuid.UUID) -> Event:
        event = self.events.get(event_id)
        if event is None:
            raise NotFoundError("Event not found", code="EVENT_NOT_FOUND")
        return event

    def list_upcoming(self) -> list[Event]:
        return self.events.list_upcoming(self.clock.now())

    def search(self, filters: EventSearchFilters) -> list[Event]:
        if filters.date_from and filters.date_to and filters.date_from > filters.date_to:
            raise ValidationError(
                "'from' must be earlier than or equal to 'to'",
                code="INVALID_DATE_RANGE",
            )
        if (
            filters.min_price is not None
            and filters.max_price is not None
            and filters.min_price > filters.max_price
        ):
            raise ValidationError(
                "'minPrice' must be less than or equal to 'maxPrice'",
                code="INVALID_PRICE_RANGE",
            )
        return self.events.search(filters)

    def update(self, event_id: uuid.UUID, data: EventUpdateData) -> Event:
        event = self.get(event_id)

        if data.code is not None and data.code != event.code:
            existing = self.events.get_by_code(data.code)
            if existing is not None and existing.id != event.id:
                raise self._code_conflict(data.code)

        for field in (
            "code",
            "name",
            "venue",
            "category",
            "date_time",
            "ticket_price",
            "seats_available",
        ):
            value = getattr(data, field)
            if value is not None:
                setattr(event, field, value)
        event.updated_at = self.clock.now()

        try:
            return self.events.save(event)
        except DuplicateRecordError as exc:
            raise self._code_conflict(data.code or event.code) from exc

    def delete(self, event_id: uuid.UUID) -> None:
        event = self.get(event_id)
        if self.events.count_bookings(event.id) > 0:
            raise ConflictError(
                "Cannot delete an event that has bookings",
                code="EVENT_HAS_BOOKINGS",
            )
        self.events.delete(event)

    def add_seats(self, event_id: uuid.UUID, seats: int) -> Event:
        event = self.get(event_id)
        event.seats_available += seats
        event.updated_at = self.clock.now()
        return self.events.save(event)

    @staticmethod
    def _code_conflict(code: str) -> ConflictError:
        return ConflictError(
            f"An event with code {code} already exists",
            code="EVENT_CODE_EXISTS",
        )
