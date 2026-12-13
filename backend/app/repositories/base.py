"""Repository contracts shared by the service layer.

Services depend on these ``typing.Protocol`` interfaces (dependency
inversion): the SQLAlchemy implementations live in ``users``/``events``/
``bookings`` and are the only layer besides seed/wiring that touches a
session. ``EventSearchFilters`` is defined here -- rather than in the
concrete events repository -- so services and controllers never import a
concrete repository module just to build a query object.

``DuplicateRecordError`` is the repository-layer translation of a database
uniqueness (integrity) violation. Concrete repositories raise it instead of
leaking SQLAlchemy exceptions into services, which map it to their own
stable API ``ConflictError`` codes.
"""

import uuid
from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from typing import Protocol

from app.models import Booking, Event, EventCategory, User


class DuplicateRecordError(Exception):
    """A uniqueness constraint was violated while persisting a record."""


@dataclass(frozen=True)
class EventSearchFilters:
    """Optional event-search criteria (all fields combine conjunctively)."""

    q: str | None = None
    name: str | None = None
    venue: str | None = None
    category: EventCategory | None = None
    date_from: datetime | None = None
    date_to: datetime | None = None
    min_price: Decimal | None = None
    max_price: Decimal | None = None


class UserRepositoryProtocol(Protocol):
    """Persistence contract for users."""

    def get_by_email(self, email: str) -> User | None: ...

    def get_by_id(self, user_id: uuid.UUID) -> User | None: ...

    def add(self, user: User) -> User: ...


class EventRepositoryProtocol(Protocol):
    """Persistence contract for events."""

    def get(self, event_id: uuid.UUID) -> Event | None: ...

    def get_for_update(self, event_id: uuid.UUID) -> Event | None: ...

    def get_by_code(self, code: str) -> Event | None: ...

    def add(self, event: Event) -> Event: ...

    def save(self, event: Event) -> Event: ...

    def delete(self, event: Event) -> None: ...

    def list_upcoming(self, now: datetime) -> list[Event]: ...

    def search(self, filters: EventSearchFilters) -> list[Event]: ...

    def count_bookings(self, event_id: uuid.UUID) -> int: ...

    def decrement_seats(self, event_id: uuid.UUID, tickets: int) -> int | None: ...

    def restore_seats(self, event_id: uuid.UUID, tickets: int) -> int: ...


class BookingRepositoryProtocol(Protocol):
    """Persistence contract for bookings."""

    def add(self, booking: Booking) -> Booking: ...

    def get(self, booking_id: uuid.UUID) -> Booking | None: ...

    def get_for_update(self, booking_id: uuid.UUID) -> Booking | None: ...

    def save(self, booking: Booking) -> Booking: ...

    def list_for_user(self, user_id: uuid.UUID) -> list[Booking]: ...

    def list_confirmed_metadata(
        self, event_id: uuid.UUID
    ) -> list[tuple[dict, int]]: ...
