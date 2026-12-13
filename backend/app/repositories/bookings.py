import uuid

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import Booking, BookingStatus
from app.repositories.base import DuplicateRecordError


class BookingRepository:
    """SQLAlchemy-backed booking persistence (the only booking DB access)."""

    def __init__(self, session: Session):
        self.session = session

    def add(self, booking: Booking) -> Booking:
        """Persist a new booking, translating integrity violations."""
        self.session.add(booking)
        try:
            self.session.flush()
        except IntegrityError as exc:
            raise DuplicateRecordError(str(exc)) from exc
        return booking

    def get(self, booking_id: uuid.UUID) -> Booking | None:
        return self.session.get(Booking, booking_id)

    def get_for_update(self, booking_id: uuid.UUID) -> Booking | None:
        statement = (
            select(Booking).where(Booking.id == booking_id).with_for_update()
        )
        return self.session.scalar(statement)

    def save(self, booking: Booking) -> Booking:
        """Flush changes to an existing booking, translating violations."""
        self.session.add(booking)
        try:
            self.session.flush()
        except IntegrityError as exc:
            raise DuplicateRecordError(str(exc)) from exc
        return booking

    def list_for_user(self, user_id: uuid.UUID) -> list[Booking]:
        statement = (
            select(Booking)
            .where(Booking.user_id == user_id)
            .order_by(Booking.booked_at.desc(), Booking.id.desc())
        )
        return list(self.session.scalars(statement))

    def list_confirmed_metadata(
        self, event_id: uuid.UUID
    ) -> list[tuple[dict, int]]:
        """Confirmed booking metadata plus ticket counts for one event."""
        statement = select(Booking.booking_metadata, Booking.tickets).where(
            Booking.event_id == event_id,
            Booking.status == BookingStatus.confirmed,
        )
        return [
            (metadata, tickets)
            for metadata, tickets in self.session.execute(statement)
            if metadata is not None
        ]
