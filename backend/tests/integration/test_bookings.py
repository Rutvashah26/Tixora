"""Integration tests for booking, listing and cancellation endpoints."""

import threading
import uuid
from datetime import timedelta

import pytest
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.clock import SystemClock
from app.errors import AppError
from app.models import User
from app.repositories.bookings import BookingRepository
from app.repositories.events import EventRepository
from app.services.bookings import BookingService
from tests.conftest import TEST_NOW, assert_error


def seats_for(client, headers, event_id):
    events = client.get("/api/events/search", headers=headers).json()
    return next(event["seatsAvailable"] for event in events if event["id"] == event_id)


def test_booking_decrements_seats_and_returns_snapshot(
    client, admin_headers, user_headers, create_event
):
    event = create_event(admin_headers(), ticketPrice=50, seatsAvailable=10)
    headers = user_headers()

    response = client.post(
        f"/api/events/{event['id']}/book", headers=headers, json={"tickets": 2}
    )

    assert response.status_code == 201
    booking = response.json()
    assert booking["tickets"] == 2
    assert booking["totalPrice"] == 100.0
    assert booking["status"] == "confirmed"
    assert booking["event"]["id"] == event["id"]
    assert booking["event"]["seatsAvailable"] == 8
    assert seats_for(client, headers, event["id"]) == 8


def test_price_change_after_booking_does_not_alter_snapshot(
    client, admin_headers, user_headers, create_event
):
    admin = admin_headers()
    event = create_event(admin, ticketPrice=50)
    user = user_headers()
    booking = client.post(
        f"/api/events/{event['id']}/book", headers=user, json={"tickets": 2}
    ).json()

    client.put(f"/api/events/{event['id']}", headers=admin, json={"ticketPrice": 999})

    mine = client.get("/api/bookings/me", headers=user).json()
    assert mine[0]["id"] == booking["id"]
    assert mine[0]["totalPrice"] == 100.0


@pytest.mark.parametrize("tickets", [0, -1, 1.5, "2", None])
def test_invalid_ticket_counts_leave_seats_unchanged(
    client, admin_headers, user_headers, create_event, tickets
):
    event = create_event(admin_headers(), seatsAvailable=5)
    headers = user_headers()

    response = client.post(
        f"/api/events/{event['id']}/book", headers=headers, json={"tickets": tickets}
    )

    assert_error(response, 400, "VALIDATION_ERROR")
    assert seats_for(client, headers, event["id"]) == 5


def test_missing_ticket_count_is_rejected(
    client, admin_headers, user_headers, create_event
):
    event = create_event(admin_headers(), seatsAvailable=5)
    headers = user_headers()

    response = client.post(f"/api/events/{event['id']}/book", headers=headers, json={})

    assert_error(response, 400, "VALIDATION_ERROR")
    assert seats_for(client, headers, event["id"]) == 5


def test_booking_more_than_available_leaves_seats_unchanged(
    client, admin_headers, user_headers, create_event
):
    event = create_event(admin_headers(), seatsAvailable=3)
    headers = user_headers()

    response = client.post(
        f"/api/events/{event['id']}/book", headers=headers, json={"tickets": 4}
    )

    assert_error(response, 409, "INSUFFICIENT_SEATS")
    assert seats_for(client, headers, event["id"]) == 3


def test_booking_exactly_available_seats_sells_out(
    client, admin_headers, user_headers, create_event
):
    event = create_event(admin_headers(), seatsAvailable=3)
    headers = user_headers()

    first = client.post(
        f"/api/events/{event['id']}/book", headers=headers, json={"tickets": 3}
    )
    second = client.post(
        f"/api/events/{event['id']}/book", headers=headers, json={"tickets": 1}
    )

    assert first.status_code == 201
    assert_error(second, 409, "INSUFFICIENT_SEATS")
    assert seats_for(client, headers, event["id"]) == 0


def test_past_event_cannot_be_booked(
    client, admin_headers, user_headers, create_event
):
    event = create_event(
        admin_headers(), dateTime=(TEST_NOW - timedelta(seconds=1)).isoformat()
    )
    headers = user_headers()

    response = client.post(
        f"/api/events/{event['id']}/book", headers=headers, json={"tickets": 1}
    )

    assert_error(response, 400, "EVENT_ALREADY_STARTED")
    assert seats_for(client, headers, event["id"]) == 100


def test_booking_unknown_event_returns_404(client, user_headers):
    response = client.post(
        f"/api/events/{uuid.uuid4()}/book",
        headers=user_headers(),
        json={"tickets": 1},
    )

    assert_error(response, 404, "EVENT_NOT_FOUND")


def test_booking_requires_authentication(client, admin_headers, create_event):
    event = create_event(admin_headers())

    response = client.post(
        f"/api/events/{event['id']}/book", json={"tickets": 1}
    )

    assert_error(response, 401, "UNAUTHORIZED")


def test_my_bookings_are_newest_first_with_event_summary(
    client, admin_headers, user_headers, create_event, clock
):
    admin = admin_headers()
    first_event = create_event(admin, code="EVT-001")
    second_event = create_event(admin, code="EVT-002")
    headers = user_headers()

    first = client.post(
        f"/api/events/{first_event['id']}/book", headers=headers, json={"tickets": 1}
    ).json()
    clock.advance(timedelta(hours=1))
    second = client.post(
        f"/api/events/{second_event['id']}/book", headers=headers, json={"tickets": 1}
    ).json()

    response = client.get("/api/bookings/me", headers=headers)

    assert response.status_code == 200
    bookings = response.json()
    assert [booking["id"] for booking in bookings] == [second["id"], first["id"]]
    assert bookings[0]["event"]["name"] == "Rock Night"
    assert "seatsAvailable" in bookings[0]["event"]


def test_my_bookings_requires_authentication(client):
    assert_error(client.get("/api/bookings/me"), 401, "UNAUTHORIZED")


def test_owner_can_cancel_and_seats_are_restored(
    client, admin_headers, user_headers, create_event
):
    event = create_event(admin_headers(), seatsAvailable=10)
    headers = user_headers()
    booking = client.post(
        f"/api/events/{event['id']}/book", headers=headers, json={"tickets": 2}
    ).json()

    response = client.post(f"/api/bookings/{booking['id']}/cancel", headers=headers)

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "cancelled"
    assert body["cancelledAt"] is not None
    assert seats_for(client, headers, event["id"]) == 10


def test_other_user_cannot_cancel(
    client, admin_headers, user_headers, create_event
):
    event = create_event(admin_headers())
    owner = user_headers("owner@example.com")
    other = user_headers("other@example.com")
    booking = client.post(
        f"/api/events/{event['id']}/book", headers=owner, json={"tickets": 2}
    ).json()

    response = client.post(f"/api/bookings/{booking['id']}/cancel", headers=other)

    assert_error(response, 403, "FORBIDDEN")
    assert seats_for(client, owner, event["id"]) == 98
    mine = client.get("/api/bookings/me", headers=owner).json()
    assert mine[0]["status"] == "confirmed"


def test_cancel_after_event_started_is_rejected(
    client, admin_headers, user_headers, create_event, clock
):
    event = create_event(admin_headers())
    headers = user_headers()
    booking = client.post(
        f"/api/events/{event['id']}/book", headers=headers, json={"tickets": 2}
    ).json()
    clock.advance(timedelta(days=8))

    response = client.post(f"/api/bookings/{booking['id']}/cancel", headers=headers)

    assert_error(response, 409, "EVENT_ALREADY_STARTED")
    assert seats_for(client, headers, event["id"]) == 98


def test_booking_cannot_be_cancelled_twice(
    client, admin_headers, user_headers, create_event
):
    event = create_event(admin_headers())
    headers = user_headers()
    booking = client.post(
        f"/api/events/{event['id']}/book", headers=headers, json={"tickets": 2}
    ).json()
    client.post(f"/api/bookings/{booking['id']}/cancel", headers=headers)

    response = client.post(f"/api/bookings/{booking['id']}/cancel", headers=headers)

    assert_error(response, 409, "BOOKING_ALREADY_CANCELLED")
    assert seats_for(client, headers, event["id"]) == 100


def test_cancel_unknown_booking_returns_404(client, user_headers):
    response = client.post(
        f"/api/bookings/{uuid.uuid4()}/cancel", headers=user_headers()
    )

    assert_error(response, 404, "BOOKING_NOT_FOUND")


def test_admin_cannot_cancel_someone_elses_booking(
    client, admin_headers, user_headers, create_event
):
    admin = admin_headers()
    event = create_event(admin)
    user = user_headers()
    booking = client.post(
        f"/api/events/{event['id']}/book", headers=user, json={"tickets": 1}
    ).json()

    response = client.post(f"/api/bookings/{booking['id']}/cancel", headers=admin)

    assert_error(response, 403, "FORBIDDEN")


def test_cancel_requires_authentication(client, admin_headers, user_headers, create_event):
    event = create_event(admin_headers())
    user = user_headers()
    booking = client.post(
        f"/api/events/{event['id']}/book", headers=user, json={"tickets": 1}
    ).json()

    response = client.post(f"/api/bookings/{booking['id']}/cancel")

    assert_error(response, 401, "UNAUTHORIZED")


def test_concurrent_bookings_for_last_seat_only_one_wins(
    client, engine, admin_headers, user_headers, create_event
):
    admin = admin_headers()
    event = create_event(admin, seatsAvailable=1)
    user_headers("first@example.com")
    user_headers("second@example.com")

    with Session(engine) as session:
        user_ids = [
            session.scalar(select(User.id).where(User.email == email))
            for email in ("first@example.com", "second@example.com")
        ]

    results: list[str] = []
    barrier = threading.Barrier(2)

    def attempt(user_id):
        session = Session(engine)
        try:
            user = session.get(User, user_id)
            service = BookingService(
                BookingRepository(session), EventRepository(session), SystemClock()
            )
            barrier.wait(timeout=5)
            try:
                service.book(user, uuid.UUID(event["id"]), 1)
                session.commit()
                results.append("confirmed")
            except AppError as exc:
                session.rollback()
                results.append(exc.code)
        finally:
            session.close()

    threads = [threading.Thread(target=attempt, args=(user_id,)) for user_id in user_ids]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(timeout=10)

    assert sorted(results) == ["INSUFFICIENT_SEATS", "confirmed"]
    assert seats_for(client, admin, event["id"]) == 0


# --- Category-specific booking metadata ---------------------------------


def test_booking_without_metadata_remains_backward_compatible(
    client, admin_headers, user_headers, create_event
):
    event = create_event(admin_headers(), ticketPrice=50, seatsAvailable=10)
    headers = user_headers()

    response = client.post(
        f"/api/events/{event['id']}/book", headers=headers, json={"tickets": 2}
    )

    assert response.status_code == 201
    body = response.json()
    assert body["metadata"] is None
    assert body["totalPrice"] == 100.0
    assert body["tickets"] == 2


def test_booking_accepts_theatre_seat_metadata(
    client, admin_headers, user_headers, create_event
):
    event = create_event(
        admin_headers(), category="theatre", ticketPrice=50, seatsAvailable=10
    )
    headers = user_headers()
    metadata = {"template": "theatre", "seats": ["B4", "B5"]}

    response = client.post(
        f"/api/events/{event['id']}/book",
        headers=headers,
        json={"tickets": 2, "metadata": metadata},
    )

    assert response.status_code == 201, response.text
    body = response.json()
    assert body["metadata"] == metadata
    assert body["totalPrice"] == 100.0
    assert seats_for(client, headers, event["id"]) == 8


def test_booking_metadata_is_returned_when_listing_my_bookings(
    client, admin_headers, user_headers, create_event
):
    event = create_event(admin_headers(), category="theatre", ticketPrice=50)
    headers = user_headers()
    metadata = {
        "template": "theatre",
        "seats": ["D5", "D6"],
    }

    booking = client.post(
        f"/api/events/{event['id']}/book",
        headers=headers,
        json={"tickets": 2, "metadata": metadata},
    ).json()

    mine = client.get("/api/bookings/me", headers=headers).json()

    assert mine[0]["id"] == booking["id"]
    assert mine[0]["metadata"] == metadata


def test_booking_rejects_metadata_for_another_category(
    client, admin_headers, user_headers, create_event
):
    event = create_event(admin_headers(), category="theatre", seatsAvailable=5)
    headers = user_headers()

    response = client.post(
        f"/api/events/{event['id']}/book",
        headers=headers,
        json={
            "tickets": 1,
            "metadata": {"template": "concert", "zone": "fan_pit"},
        },
    )

    assert_error(response, 400, "BOOKING_TEMPLATE_MISMATCH")
    assert seats_for(client, headers, event["id"]) == 5


def test_booking_rejects_a_seat_count_that_does_not_match(
    client, admin_headers, user_headers, create_event
):
    event = create_event(admin_headers(), category="theatre", seatsAvailable=5)
    headers = user_headers()

    response = client.post(
        f"/api/events/{event['id']}/book",
        headers=headers,
        json={
            "tickets": 2,
            "metadata": {"template": "theatre", "seats": ["B4"]},
        },
    )

    assert_error(response, 400, "SEAT_COUNT_MISMATCH")
    assert seats_for(client, headers, event["id"]) == 5


def test_booking_rejects_an_invalid_seat_label(
    client, admin_headers, user_headers, create_event
):
    event = create_event(admin_headers(), category="theatre", seatsAvailable=5)
    headers = user_headers()

    response = client.post(
        f"/api/events/{event['id']}/book",
        headers=headers,
        json={
            "tickets": 1,
            "metadata": {"template": "theatre", "seats": ["Z99"]},
        },
    )

    assert_error(response, 400, "INVALID_SEAT_LABEL")
    assert seats_for(client, headers, event["id"]) == 5


def test_booking_rejects_duplicate_seats(
    client, admin_headers, user_headers, create_event
):
    event = create_event(admin_headers(), category="theatre", seatsAvailable=5)
    headers = user_headers()

    response = client.post(
        f"/api/events/{event['id']}/book",
        headers=headers,
        json={
            "tickets": 2,
            "metadata": {"template": "theatre", "seats": ["B4", "B4"]},
        },
    )

    assert_error(response, 400, "DUPLICATE_SEAT")
    assert seats_for(client, headers, event["id"]) == 5


def test_booking_metadata_must_be_an_object(
    client, admin_headers, user_headers, create_event
):
    event = create_event(admin_headers(), seatsAvailable=5)
    headers = user_headers()

    response = client.post(
        f"/api/events/{event['id']}/book",
        headers=headers,
        json={"tickets": 1, "metadata": "theatre"},
    )

    assert_error(response, 400, "VALIDATION_ERROR")
    assert seats_for(client, headers, event["id"]) == 5


def test_booking_rejects_an_already_booked_seat(
    client, admin_headers, user_headers, create_event
):
    event = create_event(admin_headers(), category="theatre", seatsAvailable=5)
    first = user_headers(email="one@example.com", name="One")
    second = user_headers(email="two@example.com", name="Two")
    metadata = {"template": "theatre", "seats": ["B4"]}

    assert (
        client.post(
            f"/api/events/{event['id']}/book",
            headers=first,
            json={"tickets": 1, "metadata": metadata},
        ).status_code
        == 201
    )

    response = client.post(
        f"/api/events/{event['id']}/book",
        headers=second,
        json={"tickets": 1, "metadata": metadata},
    )

    assert_error(response, 400, "SEAT_ALREADY_BOOKED")
    assert seats_for(client, first, event["id"]) == 4


def test_availability_lists_sold_seats_and_release_after_cancel(
    client, admin_headers, user_headers, create_event
):
    event = create_event(admin_headers(), category="theatre", seatsAvailable=5)
    headers = user_headers()

    booking = client.post(
        f"/api/events/{event['id']}/book",
        headers=headers,
        json={
            "tickets": 2,
            "metadata": {"template": "theatre", "seats": ["B4", "B5"]},
        },
    ).json()

    availability = client.get(
        f"/api/events/{event['id']}/availability", headers=headers
    ).json()
    assert availability["template"] == "theatre"
    assert availability["seatsAvailable"] == 3
    assert availability["soldSeats"] == ["B4", "B5"]

    client.post(f"/api/bookings/{booking['id']}/cancel", headers=headers)

    after = client.get(
        f"/api/events/{event['id']}/availability", headers=headers
    ).json()
    assert after["seatsAvailable"] == 5
    assert after["soldSeats"] == []

    rebooked = client.post(
        f"/api/events/{event['id']}/book",
        headers=headers,
        json={
            "tickets": 2,
            "metadata": {"template": "theatre", "seats": ["B4", "B5"]},
        },
    )
    assert rebooked.status_code == 201, rebooked.text


def test_availability_reports_concert_zones(
    client, admin_headers, user_headers, create_event
):
    event = create_event(admin_headers(), category="concert", seatsAvailable=100)
    headers = user_headers()

    client.post(
        f"/api/events/{event['id']}/book",
        headers=headers,
        json={
            "tickets": 2,
            "metadata": {
                "template": "concert",
                "zone": "fan_pit",
                "standingOnly": True,
            },
        },
    )

    availability = client.get(
        f"/api/events/{event['id']}/availability", headers=headers
    ).json()

    zones = {zone["id"]: zone for zone in availability["zones"]}
    assert zones["fan_pit"]["capacity"] == 20
    assert zones["fan_pit"]["remaining"] == 18
    assert "Standing Only" in zones["fan_pit"]["tags"]


def test_concert_requires_a_standing_acknowledgement(
    client, admin_headers, user_headers, create_event
):
    event = create_event(admin_headers(), category="concert", seatsAvailable=20)
    headers = user_headers()

    response = client.post(
        f"/api/events/{event['id']}/book",
        headers=headers,
        json={"tickets": 2, "metadata": {"template": "concert", "zone": "fan_pit"}},
    )

    assert_error(response, 400, "STANDING_ACK_REQUIRED")
    assert seats_for(client, headers, event["id"]) == 20


def test_concert_rejects_a_full_zone(
    client, admin_headers, user_headers, create_event
):
    event = create_event(admin_headers(), category="concert", seatsAvailable=40)
    headers = user_headers()
    metadata = {
        "template": "concert",
        "zone": "vip_lounge",
        "standingOnly": True,
    }

    assert (
        client.post(
            f"/api/events/{event['id']}/book",
            headers=headers,
            json={"tickets": 20, "metadata": metadata},
        ).status_code
        == 201
    )

    response = client.post(
        f"/api/events/{event['id']}/book",
        headers=headers,
        json={"tickets": 1, "metadata": metadata},
    )

    assert_error(response, 400, "ZONE_CAPACITY_EXCEEDED")


def test_cancelling_a_booking_releases_concert_zone_capacity(
    client, admin_headers, user_headers, create_event
):
    event = create_event(admin_headers(), category="concert", seatsAvailable=40)
    headers = user_headers()
    metadata = {
        "template": "concert",
        "zone": "vip_lounge",
        "standingOnly": True,
    }

    booking = client.post(
        f"/api/events/{event['id']}/book",
        headers=headers,
        json={"tickets": 20, "metadata": metadata},
    ).json()

    before = client.get(
        f"/api/events/{event['id']}/availability", headers=headers
    ).json()
    zones = {zone["id"]: zone for zone in before["zones"]}
    assert zones["vip_lounge"]["remaining"] == 0

    client.post(f"/api/bookings/{booking['id']}/cancel", headers=headers)

    after = client.get(
        f"/api/events/{event['id']}/availability", headers=headers
    ).json()
    zones = {zone["id"]: zone for zone in after["zones"]}
    assert zones["vip_lounge"]["remaining"] == 20


@pytest.mark.parametrize(
    ("metadata", "code"),
    [
        ({"template": "sports", "tier": "lower"}, "STAND_REQUIRED"),
        ({"template": "sports", "stand": "north"}, "TIER_REQUIRED"),
    ],
)
def test_sports_requires_a_stand_and_tier(
    client, admin_headers, user_headers, create_event, metadata, code
):
    event = create_event(admin_headers(), category="sports", seatsAvailable=20)
    headers = user_headers()

    response = client.post(
        f"/api/events/{event['id']}/book",
        headers=headers,
        json={"tickets": 2, "metadata": metadata},
    )

    assert_error(response, 400, code)
    assert seats_for(client, headers, event["id"]) == 20


def test_sports_rejects_more_than_eight_tickets(
    client, admin_headers, user_headers, create_event
):
    event = create_event(admin_headers(), category="sports", seatsAvailable=40)
    headers = user_headers()

    response = client.post(
        f"/api/events/{event['id']}/book",
        headers=headers,
        json={
            "tickets": 9,
            "metadata": {
                "template": "sports",
                "stand": "north",
                "tier": "lower",
            },
        },
    )

    assert_error(response, 400, "TICKET_LIMIT_EXCEEDED")


def test_availability_reports_stadium_stands(
    client, admin_headers, user_headers, create_event
):
    event = create_event(admin_headers(), category="sports", seatsAvailable=100)
    headers = user_headers()

    client.post(
        f"/api/events/{event['id']}/book",
        headers=headers,
        json={
            "tickets": 2,
            "metadata": {
                "template": "sports",
                "stand": "north",
                "tier": "upper",
            },
        },
    )

    availability = client.get(
        f"/api/events/{event['id']}/availability", headers=headers
    ).json()
    stands = {stand["id"]: stand for stand in availability["stands"]}
    tiers = {tier["id"]: tier for tier in stands["north"]["tiers"]}
    assert tiers["upper"]["remaining"] == 18
    assert tiers["lower"]["remaining"] == 20


def test_comedy_requires_even_tickets_for_front_row_tables(
    client, admin_headers, user_headers, create_event
):
    event = create_event(admin_headers(), category="comedy", seatsAvailable=20)
    headers = user_headers()

    response = client.post(
        f"/api/events/{event['id']}/book",
        headers=headers,
        json={
            "tickets": 3,
            "metadata": {
                "template": "comedy",
                "seats": ["FRONT-1", "FRONT-2", "FRONT-3"],
            },
        },
    )

    assert_error(response, 400, "FRONT_ROW_EVEN_REQUIRED")
    assert seats_for(client, headers, event["id"]) == 20


def test_comedy_rejects_more_than_six_tickets(
    client, admin_headers, user_headers, create_event
):
    event = create_event(admin_headers(), category="comedy", seatsAvailable=20)
    headers = user_headers()

    response = client.post(
        f"/api/events/{event['id']}/book",
        headers=headers,
        json={
            "tickets": 7,
            "metadata": {
                "template": "comedy",
                "seats": [f"STD-{index}" for index in range(1, 8)],
            },
        },
    )

    assert_error(response, 400, "TICKET_LIMIT_EXCEEDED")


def test_festival_requires_a_time_slot(
    client, admin_headers, user_headers, create_event
):
    event = create_event(admin_headers(), category="festival", seatsAvailable=30)
    headers = user_headers()

    response = client.post(
        f"/api/events/{event['id']}/book",
        headers=headers,
        json={"tickets": 2, "metadata": {"template": "festival"}},
    )

    assert_error(response, 400, "TIME_SLOT_REQUIRED")


def test_festival_rejects_a_full_slot(
    client, admin_headers, user_headers, create_event
):
    event = create_event(admin_headers(), category="festival", seatsAvailable=40)
    headers = user_headers()
    metadata = {"template": "festival", "timeSlot": "eventing"}
    # Normalise to the real slot id in a second request; the first asserts a typo.
    response = client.post(
        f"/api/events/{event['id']}/book",
        headers=headers,
        json={"tickets": 1, "metadata": metadata},
    )
    assert_error(response, 400, "INVALID_TIME_SLOT")

    metadata = {"template": "festival", "timeSlot": "morning"}
    assert (
        client.post(
            f"/api/events/{event['id']}/book",
            headers=headers,
            json={"tickets": 20, "metadata": metadata},
        ).status_code
        == 201
    )

    response = client.post(
        f"/api/events/{event['id']}/book",
        headers=headers,
        json={"tickets": 1, "metadata": metadata},
    )

    assert_error(response, 400, "TIME_SLOT_CAPACITY_EXCEEDED")


def test_availability_reports_time_slots(
    client, admin_headers, user_headers, create_event
):
    event = create_event(admin_headers(), category="festival", seatsAvailable=50)
    headers = user_headers()
    client.post(
        f"/api/events/{event['id']}/book",
        headers=headers,
        json={"tickets": 2, "metadata": {"template": "festival", "timeSlot": "evening"}},
    )

    availability = client.get(
        f"/api/events/{event['id']}/availability", headers=headers
    ).json()
    slots = {slot["id"]: slot for slot in availability["timeSlots"]}
    assert slots["evening"]["remaining"] == 18
    assert slots["morning"]["remaining"] == 20
    assert slots["morning"]["started"] is False


def test_cancelling_a_booking_releases_a_time_slot(
    client, admin_headers, user_headers, create_event
):
    event = create_event(admin_headers(), category="festival", seatsAvailable=40)
    headers = user_headers()
    metadata = {"template": "festival", "timeSlot": "evening"}

    booking = client.post(
        f"/api/events/{event['id']}/book",
        headers=headers,
        json={"tickets": 20, "metadata": metadata},
    ).json()

    client.post(f"/api/bookings/{booking['id']}/cancel", headers=headers)

    availability = client.get(
        f"/api/events/{event['id']}/availability", headers=headers
    ).json()
    slots = {slot["id"]: slot for slot in availability["timeSlots"]}
    assert slots["evening"]["remaining"] == 20


def test_conference_requires_a_pass_and_attendee(
    client, admin_headers, user_headers, create_event
):
    event = create_event(
        admin_headers(), category="conference", seatsAvailable=30
    )
    headers = user_headers()

    response = client.post(
        f"/api/events/{event['id']}/book",
        headers=headers,
        json={"tickets": 1, "metadata": {"template": "conference"}},
    )

    assert_error(response, 400, "PASS_TYPE_REQUIRED")


def test_conference_accepts_a_full_pass_payload(
    client, admin_headers, user_headers, create_event
):
    event = create_event(
        admin_headers(), category="conference", seatsAvailable=30
    )
    headers = user_headers()
    metadata = {
        "template": "conference",
        "passType": "student",
        "attendeeName": "Ada Lovelace",
        "organization": "Analytical Engines",
    }

    response = client.post(
        f"/api/events/{event['id']}/book",
        headers=headers,
        json={"tickets": 1, "metadata": metadata},
    )

    assert response.status_code == 201, response.text
    assert response.json()["metadata"] == metadata


def test_availability_reports_conference_pass_types(
    client, admin_headers, user_headers, create_event
):
    event = create_event(
        admin_headers(), category="conference", seatsAvailable=30
    )
    headers = user_headers()

    availability = client.get(
        f"/api/events/{event['id']}/availability", headers=headers
    ).json()

    assert availability["template"] == "conference"
    assert [pass_type["id"] for pass_type in availability["passTypes"]] == [
        "general",
        "keynote",
        "student",
    ]


def test_search_filters_by_price_range(
    client, admin_headers, user_headers, create_event
):
    admin = admin_headers()
    cheap = create_event(
        admin, code="EVT-CHEAP", name="Cheap Show", ticketPrice=25
    )
    create_event(admin, code="EVT-RICH", name="Pricy Show", ticketPrice=150)
    headers = user_headers()

    response = client.get(
        "/api/events/search",
        headers=headers,
        params={"minPrice": 20, "maxPrice": 60},
    )

    assert response.status_code == 200
    codes = [event["code"] for event in response.json()]
    assert cheap["code"] in codes
    assert "EVT-RICH" not in codes


def test_availability_returns_a_seven_day_movie_board(
    client, admin_headers, user_headers, create_event
):
    event = create_event(
        admin_headers(),
        category="theatre",
        name="The Last Horizon",
        ticketPrice=18,
        seatsAvailable=80,
    )
    headers = user_headers()

    availability = client.get(
        f"/api/events/{event['id']}/availability", headers=headers
    ).json()

    shows = availability["shows"]
    assert len(shows) == 21
    assert [show["time"] for show in shows[:3]] == [
        "10:30 AM",
        "3:15 PM",
        "8:30 PM",
    ]
    assert [show["format"] for show in shows[:3]] == [
        "Standard",
        "Dolby Atmos",
        "LUXE",
    ]
    assert [show["price"] for show in shows[:3]] == [18.0, 20.5, 23.0]
    assert len({show["date"] for show in shows}) == 7


def test_movie_booking_stores_its_showtime_and_show_price(
    client, admin_headers, user_headers, create_event
):
    event = create_event(
        admin_headers(),
        category="theatre",
        name="The Last Horizon",
        ticketPrice=18,
        seatsAvailable=80,
    )
    headers = user_headers()
    shows = client.get(
        f"/api/events/{event['id']}/availability", headers=headers
    ).json()["shows"]
    show = next(show for show in shows if not show["started"] and show["remaining"] > 0)

    response = client.post(
        f"/api/events/{event['id']}/book",
        headers=headers,
        json={
            "tickets": 2,
            "metadata": {
                "template": "theatre",
                "showId": show["id"],
                "seats": ["B4", "B5"],
            },
        },
    )

    assert response.status_code == 201, response.text
    booking = response.json()
    assert booking["totalPrice"] == show["price"] * 2
    assert booking["metadata"]["showId"] == show["id"]
    assert booking["metadata"]["showTime"] == show["time"]
    assert booking["metadata"]["screen"] == "Screen 1"

    refreshed = client.get(
        f"/api/events/{event['id']}/availability", headers=headers
    ).json()["shows"]
    booked_show = next(item for item in refreshed if item["id"] == show["id"])
    assert booked_show["soldSeats"] == ["B4", "B5"]
    assert booked_show["remaining"] == show["remaining"] - 2
