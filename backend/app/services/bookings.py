import uuid
from collections.abc import Mapping
from decimal import Decimal
from typing import Any

from app.clock import Clock
from app.domain.movies import booking_start, booking_unit_price
from app.domain.validation import BookingContext, validate_booking_metadata
from app.errors import ConflictError, ForbiddenError, NotFoundError, ValidationError
from app.models import Booking, BookingStatus, User
from app.repositories.base import BookingRepositoryProtocol, EventRepositoryProtocol


class BookingService:
    """Booking/cancellation rules; talks only to repository protocols."""

    def __init__(
        self,
        bookings: BookingRepositoryProtocol,
        events: EventRepositoryProtocol,
        clock: Clock,
    ):
        self.bookings = bookings
        self.events = events
        self.clock = clock

    def book(
        self,
        user: User,
        event_id: uuid.UUID,
        tickets: int,
        metadata: Mapping[str, Any] | None = None,
    ) -> Booking:
        event = self.events.get_for_update(event_id)
        if event is None:
            raise NotFoundError("Event not found", code="EVENT_NOT_FOUND")

        now = self.clock.now()

        context = BookingContext(
            now=now,
            event_datetime=event.date_time,
            existing=self.bookings.list_confirmed_metadata(event.id),
        )
        booking_metadata = validate_booking_metadata(
            event.category, metadata, tickets, context
        )

        # A movie booking is tied to a specific show, so that showtime decides
        # whether the ticket can still be sold — not the movie's release date.
        show_start = booking_start(booking_metadata)
        if show_start is None and event.date_time <= now:
            raise ValidationError(
                "Event has already started", code="EVENT_ALREADY_STARTED"
            )

        unit_price = booking_unit_price(event.category, booking_metadata, event.ticket_price)
        total_price = (unit_price * tickets).quantize(Decimal("0.01"))

        remaining = self.events.decrement_seats(event.id, tickets)
        if remaining is None:
            raise ConflictError(
                "Not enough seats available", code="INSUFFICIENT_SEATS"
            )

        booking = Booking(
            user_id=user.id,
            event_id=event.id,
            tickets=tickets,
            total_price=total_price,
            booking_metadata=booking_metadata,
            booked_at=now,
            status=BookingStatus.confirmed,
            event=event,
        )
        return self.bookings.add(booking)

    def list_mine(self, user: User) -> list[Booking]:
        return self.bookings.list_for_user(user.id)

    def cancel(self, user: User, booking_id: uuid.UUID) -> Booking:
        booking = self.bookings.get_for_update(booking_id)
        if booking is None:
            raise NotFoundError("Booking not found", code="BOOKING_NOT_FOUND")
        if booking.user_id != user.id:
            raise ForbiddenError(
                "You can only cancel your own bookings", code="FORBIDDEN"
            )
        if booking.status == BookingStatus.cancelled:
            raise ConflictError(
                "Booking is already cancelled", code="BOOKING_ALREADY_CANCELLED"
            )

        event = self.events.get(booking.event_id)
        if event is None:
            raise NotFoundError("Event not found", code="EVENT_NOT_FOUND")

        now = self.clock.now()
        show_start = booking_start(booking.booking_metadata)
        if show_start is not None:
            if show_start <= now:
                raise ConflictError(
                    "Cannot cancel a booking after the show has started",
                    code="SHOW_ALREADY_STARTED",
                )
        elif event.date_time <= now:
            raise ConflictError(
                "Cannot cancel a booking after the event has started",
                code="EVENT_ALREADY_STARTED",
            )

        booking.status = BookingStatus.cancelled
        booking.cancelled_at = now
        booking.event = event
        remaining = self.events.restore_seats(event.id, booking.tickets)
        return self.bookings.save(booking)
