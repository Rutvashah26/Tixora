"""Events controller, including the per-event availability endpoint.

Owns the HTTP-facing translation that used to live in the events router:
search query-string parsing, request-schema -> service-DTO conversion, and
the "provided fields cannot be null" update check. Availability is an
event-scoped read served by ``AvailabilityService``, so it lives here too.
"""

import uuid
from datetime import datetime, timezone
from decimal import Decimal

from app.errors import ValidationError
from app.models import EventCategory
from app.repositories.base import EventSearchFilters
from app.schemas import (
    AddSeatsRequest,
    EventCreateRequest,
    EventOut,
    EventUpdateRequest,
)
from app.services.availability import AvailabilityService
from app.services.events import EventData, EventService, EventUpdateData


def _parse_datetime(value: str | None, field: str) -> datetime | None:
    """Parse an ISO-8601 query value to aware UTC; blank means unbounded."""
    if value is None or not value.strip():
        return None
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError as exc:
        raise ValidationError(
            f"'{field}' must be a valid ISO 8601 date/time",
            code="VALIDATION_ERROR",
        ) from exc
    if parsed.tzinfo is None:
        return parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


class EventController:
    """Thin HTTP translation layer over the event services (no DB access)."""

    def __init__(
        self,
        event_service: EventService,
        availability_service: AvailabilityService,
    ):
        self.event_service = event_service
        self.availability_service = availability_service

    def list_upcoming(self) -> list[EventOut]:
        """List future events in chronological order."""
        return [
            EventOut.model_validate(event)
            for event in self.event_service.list_upcoming()
        ]

    def search(
        self,
        *,
        q: str | None = None,
        name: str | None = None,
        venue: str | None = None,
        category: EventCategory | None = None,
        date_from: str | None = None,
        date_to: str | None = None,
        min_price: Decimal | None = None,
        max_price: Decimal | None = None,
    ) -> list[EventOut]:
        """Search events from raw query-string values."""
        filters = EventSearchFilters(
            q=q.strip() if q and q.strip() else None,
            name=name.strip() if name and name.strip() else None,
            venue=venue.strip() if venue and venue.strip() else None,
            category=category,
            date_from=_parse_datetime(date_from, "from"),
            date_to=_parse_datetime(date_to, "to"),
            min_price=min_price,
            max_price=max_price,
        )
        return [
            EventOut.model_validate(event)
            for event in self.event_service.search(filters)
        ]

    def create(self, payload: EventCreateRequest) -> EventOut:
        """Create an event from the validated request schema."""
        event = self.event_service.create(EventData(**payload.model_dump()))
        return EventOut.model_validate(event)

    def update(
        self, event_id: uuid.UUID, payload: EventUpdateRequest
    ) -> EventOut:
        """Apply a partial update; explicitly-provided nulls are rejected."""
        values = payload.model_dump(exclude_unset=True)
        if any(value is None for value in values.values()):
            raise ValidationError(
                "Provided fields cannot be null", code="VALIDATION_ERROR"
            )
        event = self.event_service.update(event_id, EventUpdateData(**values))
        return EventOut.model_validate(event)

    def delete(self, event_id: uuid.UUID) -> None:
        """Delete an event (the service rejects events that have bookings)."""
        self.event_service.delete(event_id)

    def add_seats(
        self, event_id: uuid.UUID, payload: AddSeatsRequest
    ) -> EventOut:
        """Increase an event's seat inventory."""
        event = self.event_service.add_seats(event_id, payload.seats)
        return EventOut.model_validate(event)

    def availability(self, event_id: uuid.UUID) -> dict:
        """Return the live availability read model for one event."""
        return self.availability_service.get(event_id)
