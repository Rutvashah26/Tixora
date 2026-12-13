import uuid

from app.clock import Clock
from app.domain.availability import build_availability
from app.errors import NotFoundError
from app.repositories.base import BookingRepositoryProtocol, EventRepositoryProtocol


class AvailabilityService:
    """Read model for live seats, zones, stands and time slots."""

    def __init__(
        self,
        events: EventRepositoryProtocol,
        bookings: BookingRepositoryProtocol,
        clock: Clock,
    ):
        self.events = events
        self.bookings = bookings
        self.clock = clock

    def get(self, event_id: uuid.UUID) -> dict:
        event = self.events.get(event_id)
        if event is None:
            raise NotFoundError("Event not found", code="EVENT_NOT_FOUND")
        existing = self.bookings.list_confirmed_metadata(event.id)
        return build_availability(event, existing, self.clock.now())
