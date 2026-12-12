"""Unit tests for BookingService business rules (BR-2 to BR-11)."""

import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal

import pytest

from app.clock import FrozenClock
from app.errors import ConflictError, ForbiddenError, NotFoundError, ValidationError
from app.models import BookingStatus, Event, EventCategory, User, UserRole
from app.services.bookings import BookingService
from tests.unit.fakes import FakeBookingRepository, FakeEventRepository

NOW = datetime(2030, 1, 1, 12, 0, tzinfo=timezone.utc)


def build_service(seats=10, price="50.00", days=7, category=EventCategory.concert):
    clock = FrozenClock(NOW)
    bookings = FakeBookingRepository()
    events = FakeEventRepository()
    event = Event(
        code="EVT-001",
        name="Rock Night",
        venue="Grand Arena",
        category=category,
        date_time=NOW + timedelta(days=days),
        ticket_price=Decimal(price),
        seats_available=seats,
    )
    events.add(event)
    return BookingService(bookings, events, clock), bookings, events, event, clock


def make_user(email="ada@example.com"):
    return User(
        id=uuid.uuid4(),
        name="Ada",
        email=email,
        password_hash="x",
        role=UserRole.user,
    )


def test_booking_decrements_seats_and_snapshots_price():
    service, bookings, _, event, _ = build_service(seats=10, price="50.00")
    user = make_user()

    booking = service.book(user, event.id, 2)

    assert booking.tickets == 2
    assert booking.total_price == Decimal("100.00")
    assert booking.status == BookingStatus.confirmed
    assert booking.booked_at == NOW
    assert booking.user_id == user.id
    assert event.seats_available == 8
    assert bookings.get(booking.id) is booking


def test_price_change_after_booking_does_not_change_snapshot():
    service, _, _, event, _ = build_service(price="50.00")
    user = make_user()
    booking = service.book(user, event.id, 2)

    event.ticket_price = Decimal("999.00")

    assert booking.total_price == Decimal("100.00")


def test_booking_more_than_available_is_rejected_without_changing_seats():
    service, _, _, event, _ = build_service(seats=2)

    with pytest.raises(ConflictError) as excinfo:
        service.book(make_user(), event.id, 3)

    assert excinfo.value.code == "INSUFFICIENT_SEATS"
    assert event.seats_available == 2


def test_booking_exactly_all_seats_sells_out():
    service, _, _, event, _ = build_service(seats=3)

    service.book(make_user(), event.id, 3)

    assert event.seats_available == 0


def test_booking_past_event_is_rejected():
    service, _, _, event, _ = build_service(days=-1)

    with pytest.raises(ValidationError) as excinfo:
        service.book(make_user(), event.id, 1)

    assert excinfo.value.code == "EVENT_ALREADY_STARTED"
    assert event.seats_available == 10


def test_booking_event_starting_exactly_now_is_rejected():
    service, _, _, event, _ = build_service(days=0)

    with pytest.raises(ValidationError):
        service.book(make_user(), event.id, 1)


def test_booking_unknown_event_is_not_found():
    service, _, _, _, _ = build_service()

    with pytest.raises(NotFoundError):
        service.book(make_user(), uuid.uuid4(), 1)


def test_cancel_by_owner_cancels_and_restores_seats():
    service, _, _, event, _ = build_service(seats=10)
    user = make_user()
    booking = service.book(user, event.id, 2)

    cancelled = service.cancel(user, booking.id)

    assert cancelled.status == BookingStatus.cancelled
    assert cancelled.cancelled_at == NOW
    assert event.seats_available == 10


def test_cancel_by_other_user_is_forbidden_and_does_not_restore():
    service, _, _, event, _ = build_service()
    owner = make_user("owner@example.com")
    other = make_user("other@example.com")
    booking = service.book(owner, event.id, 2)

    with pytest.raises(ForbiddenError) as excinfo:
        service.cancel(other, booking.id)

    assert excinfo.value.code == "FORBIDDEN"
    assert booking.status == BookingStatus.confirmed
    assert event.seats_available == 8


def test_cancel_after_event_started_is_rejected():
    service, _, _, event, clock = build_service()
    user = make_user()
    booking = service.book(user, event.id, 2)
    clock.advance(timedelta(days=8))

    with pytest.raises(ConflictError) as excinfo:
        service.cancel(user, booking.id)

    assert excinfo.value.code == "EVENT_ALREADY_STARTED"
    assert booking.status == BookingStatus.confirmed
    assert event.seats_available == 8


def test_double_cancel_is_rejected_and_seats_restored_once():
    service, _, _, event, _ = build_service()
    user = make_user()
    booking = service.book(user, event.id, 2)
    service.cancel(user, booking.id)
    assert event.seats_available == 10

    with pytest.raises(ConflictError) as excinfo:
        service.cancel(user, booking.id)

    assert excinfo.value.code == "BOOKING_ALREADY_CANCELLED"
    assert event.seats_available == 10


def test_cancel_unknown_booking_is_not_found():
    service, _, _, _, _ = build_service()

    with pytest.raises(NotFoundError) as excinfo:
        service.cancel(make_user(), uuid.uuid4())

    assert excinfo.value.code == "BOOKING_NOT_FOUND"


def test_my_bookings_are_newest_first():
    service, _, _, event, clock = build_service()
    user = make_user()
    first = service.book(user, event.id, 1)
    clock.advance(timedelta(hours=1))
    second = service.book(user, event.id, 1)

    bookings = service.list_mine(user)

    assert [booking.id for booking in bookings] == [second.id, first.id]


# --- Category-specific booking metadata ---------------------------------


def test_booking_without_metadata_stores_none():
    service, _, _, event, _ = build_service()

    booking = service.book(make_user(), event.id, 2)

    assert booking.booking_metadata is None


def test_booking_stores_selected_seats_without_changing_the_price():
    service, _, _, event, _ = build_service(price="50.00")
    metadata = {
        "template": "concert",
        "seats": ["FLOOR-1", "FLOOR-2"],
        "accessNote": "Aisle seats",
    }

    booking = service.book(make_user(), event.id, 2, metadata)

    assert booking.booking_metadata == metadata
    assert booking.total_price == Decimal("100.00")
    assert event.seats_available == 8


def test_booking_allows_template_only_metadata():
    service, _, _, event, _ = build_service()

    booking = service.book(make_user(), event.id, 2, {"template": "concert"})

    assert booking.booking_metadata == {"template": "concert"}


def test_booking_normalises_the_template_to_the_event_category():
    service, _, _, event, _ = build_service()

    booking = service.book(
        make_user(),
        event.id,
        1,
        {"template": " CONCERT ", "seats": ["BALCONY-1"]},
    )

    assert booking.booking_metadata["template"] == "concert"


@pytest.mark.parametrize(
    ("category", "seats"),
    [
        (EventCategory.theatre, ["B4", "B5"]),
        (EventCategory.concert, ["FLOOR-1", "BALCONY-30"]),
        (EventCategory.sports, ["NORTH-1", "WEST-20"]),
        (EventCategory.conference, ["T1-1", "T6-10"]),
    ],
)
def test_booking_accepts_each_category_seat_template(category, seats):
    service, _, _, event, _ = build_service(category=category)

    booking = service.book(
        make_user(),
        event.id,
        2,
        {"template": category.value, "seats": seats},
    )

    assert booking.booking_metadata["seats"] == seats


def test_booking_rejects_metadata_for_another_category():
    service, _, _, event, _ = build_service(category=EventCategory.theatre)

    with pytest.raises(ValidationError) as excinfo:
        service.book(
            make_user(),
            event.id,
            1,
            {"template": "concert", "seats": ["FLOOR-1"]},
        )

    assert excinfo.value.code == "BOOKING_TEMPLATE_MISMATCH"
    assert event.seats_available == 10


def test_booking_rejects_metadata_without_a_template():
    service, _, _, event, _ = build_service()

    with pytest.raises(ValidationError) as excinfo:
        service.book(make_user(), event.id, 1, {"seats": ["FLOOR-1"]})

    assert excinfo.value.code == "BOOKING_TEMPLATE_MISMATCH"


def test_booking_rejects_a_seat_count_that_does_not_match_the_tickets():
    service, _, _, event, _ = build_service()

    with pytest.raises(ValidationError) as excinfo:
        service.book(
            make_user(),
            event.id,
            2,
            {"template": "concert", "seats": ["FLOOR-1"]},
        )

    assert excinfo.value.code == "SEAT_COUNT_MISMATCH"
    assert event.seats_available == 10


def test_booking_rejects_a_seat_label_outside_the_template():
    service, _, _, event, _ = build_service(category=EventCategory.theatre)

    with pytest.raises(ValidationError) as excinfo:
        service.book(
            make_user(),
            event.id,
            1,
            {"template": "theatre", "seats": ["Z99"]},
        )

    assert excinfo.value.code == "INVALID_SEAT_LABEL"
    assert event.seats_available == 10


def test_booking_rejects_duplicate_seats():
    service, _, _, event, _ = build_service()

    with pytest.raises(ValidationError) as excinfo:
        service.book(
            make_user(),
            event.id,
            2,
            {"template": "concert", "seats": ["FLOOR-1", "FLOOR-1"]},
        )

    assert excinfo.value.code == "DUPLICATE_SEAT"
    assert event.seats_available == 10


def test_booking_rejects_metadata_that_is_not_an_object():
    service, _, _, event, _ = build_service()

    with pytest.raises(ValidationError) as excinfo:
        service.book(make_user(), event.id, 1, ["FLOOR-1"])  # type: ignore[arg-type]

    assert excinfo.value.code == "INVALID_BOOKING_METADATA"
