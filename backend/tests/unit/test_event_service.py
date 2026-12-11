"""Unit tests for EventService business rules."""

import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal

import pytest

from app.clock import FrozenClock
from app.errors import ConflictError, NotFoundError, ValidationError
from app.models import Event, EventCategory
from app.repositories.events import EventSearchFilters
from app.services.events import EventData, EventService, EventUpdateData
from tests.unit.fakes import FakeEventRepository

NOW = datetime(2030, 1, 1, 12, 0, tzinfo=timezone.utc)


def event_data(**overrides) -> EventData:
    values = {
        "code": "EVT-001",
        "name": "Rock Night",
        "venue": "Grand Arena",
        "category": EventCategory.concert,
        "date_time": NOW + timedelta(days=7),
        "ticket_price": Decimal("50.00"),
        "seats_available": 100,
    }
    values.update(overrides)
    return EventData(**values)


def build_service():
    clock = FrozenClock(NOW)
    repository = FakeEventRepository()
    return EventService(repository, clock), repository, clock


def test_create_event_persists_all_fields():
    service, repository, _ = build_service()

    event = service.create(event_data())

    assert repository.get(event.id) is event
    assert event.code == "EVT-001"
    assert event.ticket_price == Decimal("50.00")
    assert event.seats_available == 100


def test_create_rejects_duplicate_code():
    service, _, _ = build_service()
    service.create(event_data())

    with pytest.raises(ConflictError) as excinfo:
        service.create(event_data(name="Another"))

    assert excinfo.value.code == "EVENT_CODE_EXISTS"


def test_list_upcoming_only_returns_future_events_sorted():
    service, repository, clock = build_service()
    repository.add(
        Event(
            code="PAST",
            name="Past",
            venue="V",
            category=EventCategory.concert,
            date_time=NOW - timedelta(seconds=1),
            ticket_price=Decimal("10"),
            seats_available=5,
        )
    )
    service.create(event_data(code="LATER", date_time=NOW + timedelta(days=10)))
    service.create(event_data(code="SOONER", date_time=NOW + timedelta(days=1)))

    upcoming = service.list_upcoming()

    assert [event.code for event in upcoming] == ["SOONER", "LATER"]


def test_search_rejects_inverted_date_range():
    service, _, _ = build_service()

    with pytest.raises(ValidationError) as excinfo:
        service.search(
            EventSearchFilters(
                date_from=NOW + timedelta(days=2), date_to=NOW + timedelta(days=1)
            )
        )

    assert excinfo.value.code == "INVALID_DATE_RANGE"


def test_search_rejects_inverted_price_range():
    service, _, _ = build_service()

    with pytest.raises(ValidationError) as excinfo:
        service.search(
            EventSearchFilters(min_price=Decimal("100"), max_price=Decimal("50"))
        )

    assert excinfo.value.code == "INVALID_PRICE_RANGE"


def test_update_allows_keeping_its_own_code():
    service, _, _ = build_service()
    event = service.create(event_data())

    updated = service.update(
        event.id, EventUpdateData(code="EVT-001", name="Renamed")
    )

    assert updated.name == "Renamed"


def test_update_rejects_code_used_by_another_event():
    service, _, _ = build_service()
    first = service.create(event_data(code="EVT-001"))
    service.create(event_data(code="EVT-002"))

    with pytest.raises(ConflictError) as excinfo:
        service.update(first.id, EventUpdateData(code="EVT-002"))

    assert excinfo.value.code == "EVENT_CODE_EXISTS"


def test_update_missing_event_raises_not_found():
    service, _, _ = build_service()

    with pytest.raises(NotFoundError):
        service.update(uuid.uuid4(), EventUpdateData(name="x"))


def test_delete_event_with_bookings_is_blocked():
    class RepositoryWithBookings(FakeEventRepository):
        def count_bookings(self, event_id):
            return 1

    service = EventService(RepositoryWithBookings(), FrozenClock(NOW))
    event = service.create(event_data())

    with pytest.raises(ConflictError) as excinfo:
        service.delete(event.id)

    assert excinfo.value.code == "EVENT_HAS_BOOKINGS"


def test_delete_event_without_bookings_succeeds():
    service, repository, _ = build_service()
    event = service.create(event_data())

    service.delete(event.id)

    assert repository.get(event.id) is None


def test_add_seats_increases_inventory():
    service, _, _ = build_service()
    event = service.create(event_data(seats_available=10))

    updated = service.add_seats(event.id, 50)

    assert updated.seats_available == 60
