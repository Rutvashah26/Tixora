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
# Movie showtimes are wall-clock times in the server's local timezone, so the
# movie tests pin the clock to a fixed local hour to stay zone-independent.
LOCAL_TZ = datetime.now().astimezone().tzinfo
MOVIE_NOW = datetime(2030, 1, 1, 12, 0, tzinfo=LOCAL_TZ).astimezone(timezone.utc)


def movie_service(seats=10, price="50.00", days=7):
    service, bookings, events, event, clock = build_service(
        seats=seats, price=price, days=days, category=EventCategory.theatre
    )
    clock.set(MOVIE_NOW)
    return service, bookings, events, event, clock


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


def test_booking_stores_theatre_seats_without_changing_the_price():
    service, _, _, event, _ = build_service(
        price="50.00", category=EventCategory.theatre
    )
    metadata = {"template": "theatre", "seats": ["B4", "B5"]}

    booking = service.book(make_user(), event.id, 2, metadata)

    assert booking.booking_metadata == metadata
    assert booking.total_price == Decimal("100.00")
    assert event.seats_available == 8


def test_booking_allows_template_only_metadata():
    service, _, _, event, _ = build_service(category=EventCategory.theatre)

    booking = service.book(make_user(), event.id, 2, {"template": "theatre"})

    assert booking.booking_metadata == {"template": "theatre"}


def test_booking_normalises_the_template_to_the_event_category():
    service, _, _, event, _ = build_service(category=EventCategory.theatre)

    booking = service.book(
        make_user(),
        event.id,
        1,
        {"template": " THEATRE ", "seats": ["H10"]},
    )

    assert booking.booking_metadata["template"] == "theatre"


def test_booking_normalises_the_comedy_template():
    service, _, _, event, _ = build_service(category=EventCategory.comedy)

    booking = service.book(
        make_user(), event.id, 1, {"template": " Comedy ", "seats": ["STD-1"]}
    )

    assert booking.booking_metadata["template"] == "comedy"


def test_booking_rejects_metadata_for_another_category():
    service, _, _, event, _ = build_service(category=EventCategory.theatre)

    with pytest.raises(ValidationError) as excinfo:
        service.book(
            make_user(),
            event.id,
            1,
            {"template": "concert", "zone": "fan_pit"},
        )

    assert excinfo.value.code == "BOOKING_TEMPLATE_MISMATCH"
    assert event.seats_available == 10


def test_booking_rejects_metadata_without_a_template():
    service, _, _, event, _ = build_service(category=EventCategory.theatre)

    with pytest.raises(ValidationError) as excinfo:
        service.book(make_user(), event.id, 1, {"seats": ["B1"]})

    assert excinfo.value.code == "BOOKING_TEMPLATE_MISMATCH"


def test_booking_rejects_a_seat_count_that_does_not_match_the_tickets():
    service, _, _, event, _ = build_service(category=EventCategory.theatre)

    with pytest.raises(ValidationError) as excinfo:
        service.book(
            make_user(),
            event.id,
            2,
            {"template": "theatre", "seats": ["B4"]},
        )

    assert excinfo.value.code == "SEAT_COUNT_MISMATCH"
    assert event.seats_available == 10


def test_booking_rejects_a_seat_label_outside_the_theatre_layout():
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
    service, _, _, event, _ = build_service(category=EventCategory.theatre)

    with pytest.raises(ValidationError) as excinfo:
        service.book(
            make_user(),
            event.id,
            2,
            {"template": "theatre", "seats": ["B4", "B4"]},
        )

    assert excinfo.value.code == "DUPLICATE_SEAT"
    assert event.seats_available == 10


def test_theatre_rejects_more_than_ten_seats():
    service, _, _, event, _ = build_service(
        seats=30, category=EventCategory.theatre
    )
    seats = [f"A{index}" for index in range(1, 12)]

    with pytest.raises(ValidationError) as excinfo:
        service.book(
            make_user(),
            event.id,
            11,
            {"template": "theatre", "seats": seats},
        )

    assert excinfo.value.code == "TICKET_LIMIT_EXCEEDED"
    assert event.seats_available == 30


def test_booking_rejects_a_seat_that_is_already_booked():
    service, _, _, event, _ = build_service(category=EventCategory.theatre)
    first = service.book(
        make_user("one@example.com"),
        event.id,
        1,
        {"template": "theatre", "seats": ["B4"]},
    )
    assert first.booking_metadata["seats"] == ["B4"]

    with pytest.raises(ValidationError) as excinfo:
        service.book(
            make_user("two@example.com"),
            event.id,
            1,
            {"template": "theatre", "seats": ["B4"]},
        )

    assert excinfo.value.code == "SEAT_ALREADY_BOOKED"
    assert event.seats_available == 9


def test_cancelling_a_booking_releases_its_seat():
    service, _, _, event, _ = build_service(category=EventCategory.theatre)
    user = make_user()
    booking = service.book(
        user, event.id, 1, {"template": "theatre", "seats": ["B4"]}
    )

    service.cancel(user, booking.id)

    replacement = service.book(
        make_user("two@example.com"),
        event.id,
        1,
        {"template": "theatre", "seats": ["B4"]},
    )

    assert replacement.booking_metadata["seats"] == ["B4"]


def test_comedy_rejects_more_than_six_tickets():
    service, _, _, event, _ = build_service(
        seats=30, category=EventCategory.comedy
    )

    with pytest.raises(ValidationError) as excinfo:
        service.book(
            make_user(),
            event.id,
            7,
            {"template": "comedy", "seats": [f"STD-{i}" for i in range(1, 8)]},
        )

    assert excinfo.value.code == "TICKET_LIMIT_EXCEEDED"
    assert event.seats_available == 30


def test_comedy_requires_an_even_ticket_count_for_front_row_tables():
    service, _, _, event, _ = build_service(category=EventCategory.comedy)

    with pytest.raises(ValidationError) as excinfo:
        service.book(
            make_user(),
            event.id,
            3,
            {
                "template": "comedy",
                "seats": ["FRONT-1", "FRONT-2", "FRONT-3"],
            },
        )

    assert excinfo.value.code == "FRONT_ROW_EVEN_REQUIRED"
    assert event.seats_available == 10


def test_comedy_accepts_two_front_row_table_seats():
    service, _, _, event, _ = build_service(category=EventCategory.comedy)

    booking = service.book(
        make_user(),
        event.id,
        2,
        {"template": "comedy", "seats": ["FRONT-1", "FRONT-2"]},
    )

    assert booking.booking_metadata["seats"] == ["FRONT-1", "FRONT-2"]


def test_comedy_allows_odd_ticket_counts_on_standard_rows():
    service, _, _, event, _ = build_service(category=EventCategory.comedy)

    booking = service.book(
        make_user(),
        event.id,
        3,
        {"template": "comedy", "seats": ["STD-1", "STD-2", "STD-3"]},
    )

    assert booking.booking_metadata["seats"] == ["STD-1", "STD-2", "STD-3"]


@pytest.mark.parametrize(
    ("metadata", "code"),
    [
        ({"template": "sports", "tier": "lower"}, "STAND_REQUIRED"),
        ({"template": "sports", "stand": "north"}, "TIER_REQUIRED"),
        (
            {"template": "sports", "stand": "north", "tier": "middle"},
            "INVALID_TIER",
        ),
    ],
)
def test_sports_requires_a_valid_stand_and_tier(metadata, code):
    service, _, _, event, _ = build_service(category=EventCategory.sports)

    with pytest.raises(ValidationError) as excinfo:
        service.book(make_user(), event.id, 1, metadata)

    assert excinfo.value.code == code
    assert event.seats_available == 10


def test_sports_rejects_more_than_eight_tickets():
    service, _, _, event, _ = build_service(
        seats=30, category=EventCategory.sports
    )

    with pytest.raises(ValidationError) as excinfo:
        service.book(
            make_user(),
            event.id,
            9,
            {"template": "sports", "stand": "north", "tier": "lower"},
        )

    assert excinfo.value.code == "TICKET_LIMIT_EXCEEDED"
    assert event.seats_available == 30


def test_sports_rejects_a_full_stand_tier():
    service, _, _, event, _ = build_service(
        seats=40, category=EventCategory.sports
    )
    metadata = {"template": "sports", "stand": "north", "tier": "lower"}
    for index, amount in enumerate((8, 8, 4)):
        service.book(make_user(f"user{index}@example.com"), event.id, amount, metadata)

    with pytest.raises(ValidationError) as excinfo:
        service.book(make_user("last@example.com"), event.id, 1, metadata)

    assert excinfo.value.code == "STAND_CAPACITY_EXCEEDED"


def test_sports_accepts_a_valid_stand_and_tier():
    service, _, _, event, _ = build_service(
        seats=40, category=EventCategory.sports
    )

    booking = service.book(
        make_user(),
        event.id,
        2,
        {"template": "sports", "stand": "north", "tier": "upper"},
    )

    assert booking.booking_metadata == {
        "template": "sports",
        "stand": "north",
        "tier": "upper",
    }


def test_concert_requires_a_zone():
    service, _, _, event, _ = build_service(category=EventCategory.concert)

    with pytest.raises(ValidationError) as excinfo:
        service.book(make_user(), event.id, 1, {"template": "concert"})

    assert excinfo.value.code == "ZONE_REQUIRED"


def test_concert_rejects_an_unknown_zone():
    service, _, _, event, _ = build_service(category=EventCategory.concert)

    with pytest.raises(ValidationError) as excinfo:
        service.book(
            make_user(), event.id, 1, {"template": "concert", "zone": "roof"}
        )

    assert excinfo.value.code == "INVALID_ZONE"


def test_concert_fan_pit_requires_a_standing_acknowledgement():
    service, _, _, event, _ = build_service(category=EventCategory.concert)

    with pytest.raises(ValidationError) as excinfo:
        service.book(
            make_user(), event.id, 2, {"template": "concert", "zone": "fan_pit"}
        )

    assert excinfo.value.code == "STANDING_ACK_REQUIRED"
    assert event.seats_available == 10


def test_concert_accepts_fan_pit_with_acknowledgement():
    service, _, _, event, _ = build_service(category=EventCategory.concert)

    booking = service.book(
        make_user(),
        event.id,
        2,
        {"template": "concert", "zone": "fan_pit", "standingOnly": True},
    )

    assert booking.booking_metadata["zone"] == "fan_pit"
    assert booking.booking_metadata["standingOnly"] is True


def test_concert_rejects_a_full_zone():
    service, _, _, event, _ = build_service(
        seats=30, category=EventCategory.concert
    )
    service.book(
        make_user("one@example.com"),
        event.id,
        20,
        {"template": "concert", "zone": "fan_pit", "standingOnly": True},
    )

    with pytest.raises(ValidationError) as excinfo:
        service.book(
            make_user("two@example.com"),
            event.id,
            1,
            {"template": "concert", "zone": "fan_pit", "standingOnly": True},
        )

    assert excinfo.value.code == "ZONE_CAPACITY_EXCEEDED"


def test_festival_requires_a_time_slot():
    service, _, _, event, _ = build_service(category=EventCategory.festival)

    with pytest.raises(ValidationError) as excinfo:
        service.book(make_user(), event.id, 1, {"template": "festival"})

    assert excinfo.value.code == "TIME_SLOT_REQUIRED"


def test_festival_rejects_an_unknown_time_slot():
    service, _, _, event, _ = build_service(category=EventCategory.festival)

    with pytest.raises(ValidationError) as excinfo:
        service.book(
            make_user(), event.id, 1, {"template": "festival", "timeSlot": "night"}
        )

    assert excinfo.value.code == "INVALID_TIME_SLOT"


def test_festival_rejects_a_full_time_slot():
    service, _, _, event, _ = build_service(
        seats=30, category=EventCategory.festival
    )
    service.book(
        make_user("one@example.com"),
        event.id,
        20,
        {"template": "festival", "timeSlot": "morning"},
    )

    with pytest.raises(ValidationError) as excinfo:
        service.book(
            make_user("two@example.com"),
            event.id,
            1,
            {"template": "festival", "timeSlot": "morning"},
        )

    assert excinfo.value.code == "TIME_SLOT_CAPACITY_EXCEEDED"


def test_festival_rejects_a_slot_that_already_started_today():
    service, _, _, event, _ = build_service(category=EventCategory.festival, days=0)
    event.date_time = NOW + timedelta(hours=7)

    with pytest.raises(ValidationError) as excinfo:
        service.book(
            make_user(), event.id, 1, {"template": "festival", "timeSlot": "morning"}
        )

    assert excinfo.value.code == "TIME_SLOT_STARTED"
    assert event.seats_available == 10


def test_festival_accepts_a_future_slot():
    service, _, _, event, _ = build_service(category=EventCategory.festival, days=0)
    event.date_time = NOW + timedelta(hours=7)

    booking = service.book(
        make_user(), event.id, 2, {"template": "festival", "timeSlot": "evening"}
    )

    assert booking.booking_metadata["timeSlot"] == "evening"


def test_exhibition_uses_the_same_time_slot_template():
    service, _, _, event, _ = build_service(category=EventCategory.exhibition)

    with pytest.raises(ValidationError) as excinfo:
        service.book(make_user(), event.id, 1, {"template": "exhibition"})

    assert excinfo.value.code == "TIME_SLOT_REQUIRED"

    booking = service.book(
        make_user(), event.id, 2, {"template": "exhibition", "timeSlot": "afternoon"}
    )

    assert booking.booking_metadata["timeSlot"] == "afternoon"


@pytest.mark.parametrize(
    ("metadata", "code"),
    [
        ({"template": "conference"}, "PASS_TYPE_REQUIRED"),
        (
            {"template": "conference", "passType": "general"},
            "ATTENDEE_NAME_REQUIRED",
        ),
        (
            {"template": "conference", "passType": "vip", "attendeeName": "Ada"},
            "INVALID_PASS_TYPE",
        ),
    ],
)
def test_conference_requires_a_valid_pass_and_attendee(metadata, code):
    service, _, _, event, _ = build_service(category=EventCategory.conference)

    with pytest.raises(ValidationError) as excinfo:
        service.book(make_user(), event.id, 1, metadata)

    assert excinfo.value.code == code
    assert event.seats_available == 10


def test_conference_accepts_a_valid_pass_and_attendee():
    service, _, _, event, _ = build_service(category=EventCategory.conference)

    booking = service.book(
        make_user(),
        event.id,
        2,
        {
            "template": "conference",
            "passType": "keynote",
            "attendeeName": "Ada Lovelace",
            "organization": "Analytical Engines",
        },
    )

    assert booking.booking_metadata == {
        "template": "conference",
        "passType": "keynote",
        "attendeeName": "Ada Lovelace",
        "organization": "Analytical Engines",
    }


def test_conference_rejects_more_than_twenty_tickets():
    service, _, _, event, _ = build_service(
        seats=40, category=EventCategory.conference
    )

    with pytest.raises(ValidationError) as excinfo:
        service.book(
            make_user(),
            event.id,
            21,
            {
                "template": "conference",
                "passType": "general",
                "attendeeName": "Ada",
            },
        )

    assert excinfo.value.code == "TICKET_LIMIT_EXCEEDED"


def test_booking_rejects_metadata_that_is_not_an_object():
    service, _, _, event, _ = build_service()

    with pytest.raises(ValidationError) as excinfo:
        service.book(make_user(), event.id, 1, ["FLOOR-1"])  # type: ignore[arg-type]

    assert excinfo.value.code == "INVALID_BOOKING_METADATA"


# --- Cinema showtimes -----------------------------------------------------


def test_movie_booking_is_priced_by_its_showtime_format():
    service, _, _, event, _ = movie_service(price="50.00")

    booking = service.book(
        make_user(),
        event.id,
        2,
        {
            "template": "theatre",
            "showId": "2030-01-01T15:15",
            "seats": ["B4", "B5"],
        },
    )

    assert booking.total_price == Decimal("105.00")
    assert booking.booking_metadata["showDate"] == "2030-01-01"
    assert booking.booking_metadata["showTime"] == "3:15 PM"
    assert booking.booking_metadata["format"] == "Dolby Atmos"
    assert booking.booking_metadata["screen"] == "Screen 1"
    assert booking.booking_metadata["showStart"].startswith("2030-01-01T15:15:00")


def test_movie_booking_rejects_a_show_that_has_started():
    service, _, _, event, _ = movie_service()

    with pytest.raises(ValidationError) as excinfo:
        service.book(
            make_user(),
            event.id,
            1,
            {
                "template": "theatre",
                "showId": "2030-01-01T10:30",
                "seats": ["B4"],
            },
        )

    assert excinfo.value.code == "SHOW_ALREADY_STARTED"
    assert event.seats_available == 10


def test_movie_booking_rejects_a_show_outside_the_week_window():
    service, _, _, event, _ = movie_service()

    with pytest.raises(ValidationError) as excinfo:
        service.book(
            make_user(),
            event.id,
            1,
            {
                "template": "theatre",
                "showId": "2030-01-09T15:15",
                "seats": ["B4"],
            },
        )

    assert excinfo.value.code == "SHOW_OUTSIDE_BOOKING_WINDOW"


def test_movie_booking_rejects_an_unknown_showtime():
    service, _, _, event, _ = movie_service()

    with pytest.raises(ValidationError) as excinfo:
        service.book(
            make_user(),
            event.id,
            1,
            {
                "template": "theatre",
                "showId": "2030-01-01T23:59",
                "seats": ["B4"],
            },
        )

    assert excinfo.value.code == "INVALID_SHOW_TIME"


def test_the_same_cinema_seat_can_be_booked_for_a_different_show():
    service, _, _, event, _ = movie_service()

    service.book(
        make_user("one@example.com"),
        event.id,
        1,
        {
            "template": "theatre",
            "showId": "2030-01-01T15:15",
            "seats": ["B4"],
        },
    )
    second = service.book(
        make_user("two@example.com"),
        event.id,
        1,
        {
            "template": "theatre",
            "showId": "2030-01-01T20:30",
            "seats": ["B4"],
        },
    )

    assert second.booking_metadata["seats"] == ["B4"]


def test_movie_booking_can_start_after_the_movie_release_date():
    service, _, _, event, _ = movie_service(days=-1)

    booking = service.book(
        make_user(),
        event.id,
        1,
        {
            "template": "theatre",
            "showId": "2030-01-02T15:15",
            "seats": ["B4"],
        },
    )

    assert booking.booking_metadata["showId"] == "2030-01-02T15:15"


def test_movie_booking_rejects_a_full_show():
    service, _, _, event, _ = movie_service(seats=200)
    metadata = {
        "template": "theatre",
        "showId": "2030-01-01T15:15",
    }
    for index in range(6):
        service.book(
            make_user(f"user{index}@example.com"),
            event.id,
            10,
            {
                **metadata,
                "seats": [f"{chr(ord('A') + index)}{seat}" for seat in range(1, 11)],
            },
        )

    with pytest.raises(ValidationError) as excinfo:
        service.book(
            make_user("last@example.com"),
            event.id,
            1,
            {"template": "theatre", "showId": "2030-01-01T15:15", "seats": ["B4"]},
        )

    assert excinfo.value.code == "SHOW_SOLD_OUT"


def test_movie_booking_cannot_be_cancelled_after_the_show_started():
    service, _, _, event, clock = movie_service()
    user = make_user()
    booking = service.book(
        user,
        event.id,
        1,
        {
            "template": "theatre",
            "showId": "2030-01-01T15:15",
            "seats": ["B4"],
        },
    )

    clock.advance(timedelta(hours=4))

    with pytest.raises(ConflictError) as excinfo:
        service.cancel(user, booking.id)

    assert excinfo.value.code == "SHOW_ALREADY_STARTED"
    assert event.seats_available == 9
