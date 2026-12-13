"""Bookings controller: translates booking requests into service calls."""

import uuid

from app.models import User
from app.schemas import BookingOut, BookingRequest
from app.services.bookings import BookingService


class BookingController:
    """Thin HTTP translation layer over ``BookingService`` (no DB access)."""

    def __init__(self, booking_service: BookingService):
        self.booking_service = booking_service

    def book(
        self, user: User, event_id: uuid.UUID, payload: BookingRequest
    ) -> BookingOut:
        """Book tickets for an event on behalf of the current user."""
        booking = self.booking_service.book(
            user, event_id, payload.tickets, payload.metadata
        )
        return BookingOut.model_validate(booking)

    def list_mine(self, user: User) -> list[BookingOut]:
        """List the current user's bookings, newest first."""
        return [
            BookingOut.model_validate(booking)
            for booking in self.booking_service.list_mine(user)
        ]

    def cancel(self, user: User, booking_id: uuid.UUID) -> BookingOut:
        """Cancel one of the current user's bookings."""
        booking = self.booking_service.cancel(user, booking_id)
        return BookingOut.model_validate(booking)
