"""In-memory repository doubles for fast unit tests."""

import uuid
from datetime import timezone

from app.models import Booking, BookingStatus, Event, User, UserRole


def _ensure_id(entity):
    if entity.id is None:
        entity.id = uuid.uuid4()
    return entity


class FakeUserRepository:
    def __init__(self):
        self.users: dict[uuid.UUID, User] = {}

    def get_by_email(self, email: str) -> User | None:
        return next((u for u in self.users.values() if u.email == email), None)

    def get_by_id(self, user_id):
        return self.users.get(user_id)

    def add(self, user: User) -> User:
        _ensure_id(user)
        if user.role is None:
            user.role = UserRole.user
        self.users[user.id] = user
        return user


class FakeEventRepository:
    def __init__(self):
        self.events: dict[uuid.UUID, Event] = {}

    def get(self, event_id):
        return self.events.get(event_id)

    def get_for_update(self, event_id):
        return self.events.get(event_id)

    def get_by_code(self, code: str) -> Event | None:
        return next((e for e in self.events.values() if e.code == code), None)

    def add(self, event: Event) -> Event:
        _ensure_id(event)
        self.events[event.id] = event
        return event

    def save(self, event: Event) -> Event:
        self.events[event.id] = event
        return event

    def delete(self, event: Event) -> None:
        self.events.pop(event.id, None)

    def list_upcoming(self, now):
        result = [e for e in self.events.values() if _aware(e.date_time) > now]
        return sorted(result, key=lambda e: e.date_time)

    def search(self, filters):
        result = []
        for event in self.events.values():
            if filters.q:
                term = filters.q.lower()
                if term not in event.name.lower() and term not in event.venue.lower():
                    continue
            if filters.name and filters.name.lower() not in event.name.lower():
                continue
            if filters.venue and filters.venue.lower() not in event.venue.lower():
                continue
            if filters.category and event.category != filters.category:
                continue
            if filters.date_from and _aware(event.date_time) < filters.date_from:
                continue
            if filters.date_to and _aware(event.date_time) > filters.date_to:
                continue
            if filters.min_price is not None and event.ticket_price < filters.min_price:
                continue
            if filters.max_price is not None and event.ticket_price > filters.max_price:
                continue
            result.append(event)
        return sorted(result, key=lambda e: e.date_time)

    def count_bookings(self, event_id) -> int:
        return 0

    def decrement_seats(self, event_id, tickets: int) -> int | None:
        event = self.events.get(event_id)
        if event is None or event.seats_available < tickets:
            return None
        event.seats_available -= tickets
        return event.seats_available

    def restore_seats(self, event_id, tickets: int) -> int:
        event = self.events[event_id]
        event.seats_available += tickets
        return event.seats_available


class FakeBookingRepository:
    def __init__(self):
        self.bookings: dict[uuid.UUID, Booking] = {}

    def add(self, booking: Booking) -> Booking:
        _ensure_id(booking)
        if booking.status is None:
            booking.status = BookingStatus.confirmed
        self.bookings[booking.id] = booking
        return booking

    def get(self, booking_id):
        return self.bookings.get(booking_id)

    def get_for_update(self, booking_id):
        return self.bookings.get(booking_id)

    def save(self, booking: Booking) -> Booking:
        self.bookings[booking.id] = booking
        return booking

    def list_for_user(self, user_id):
        items = [b for b in self.bookings.values() if b.user_id == user_id]
        return sorted(items, key=lambda b: b.booked_at, reverse=True)

    def count_confirmed_for_event(self, event_id) -> int:
        return sum(
            1
            for b in self.bookings.values()
            if b.event_id == event_id and b.status == BookingStatus.confirmed
        )

    def list_confirmed_metadata(self, event_id):
        return [
            (b.booking_metadata, b.tickets)
            for b in self.bookings.values()
            if b.event_id == event_id
            and b.status == BookingStatus.confirmed
            and b.booking_metadata is not None
        ]


def _aware(value):
    return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
