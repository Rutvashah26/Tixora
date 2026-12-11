import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Booking


class BookingRepository:
    def __init__(self, session: Session):
        self.session = session

    def add(self, booking: Booking) -> Booking:
        self.session.add(booking)
        self.session.flush()
        return booking

    def get(self, booking_id: uuid.UUID) -> Booking | None:
        return self.session.get(Booking, booking_id)

    def get_for_update(self, booking_id: uuid.UUID) -> Booking | None:
        statement = (
            select(Booking).where(Booking.id == booking_id).with_for_update()
        )
        return self.session.scalar(statement)

    def save(self, booking: Booking) -> Booking:
        self.session.add(booking)
        self.session.flush()
        return booking

    def list_for_user(self, user_id: uuid.UUID) -> list[Booking]:
        statement = (
            select(Booking)
            .where(Booking.user_id == user_id)
            .order_by(Booking.booked_at.desc(), Booking.id.desc())
        )
        return list(self.session.scalars(statement))
