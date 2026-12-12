"""Integration tests for event management and search endpoints."""

import uuid
from datetime import timedelta

import pytest

from tests.conftest import TEST_NOW, assert_error


def test_admin_can_create_event(client, admin_headers):
    response = client.post(
        "/api/events",
        headers=admin_headers(),
        json={
            "code": "EVT-001",
            "name": "Rock Night",
            "venue": "Grand Arena",
            "category": "concert",
            "dateTime": (TEST_NOW + timedelta(days=7)).isoformat(),
            "ticketPrice": 50,
            "seatsAvailable": 100,
        },
    )

    assert response.status_code == 201
    event = response.json()
    assert event["code"] == "EVT-001"
    assert event["ticketPrice"] == 50.0
    assert event["seatsAvailable"] == 100
    assert event["category"] == "concert"
    assert "id" in event and "createdAt" in event and "updatedAt" in event


@pytest.mark.parametrize("category", ["comedy", "festival", "exhibition"])
def test_admin_can_create_every_new_category(client, admin_headers, category):
    response = client.post(
        "/api/events",
        headers=admin_headers(),
        json={
            "code": f"EVT-{category.upper()}",
            "name": f"{category.title()} Night",
            "venue": "Grand Arena",
            "category": category,
            "dateTime": (TEST_NOW + timedelta(days=7)).isoformat(),
            "ticketPrice": 40,
            "seatsAvailable": 80,
        },
    )

    assert response.status_code == 201, response.text
    assert response.json()["category"] == category


@pytest.mark.parametrize(
    "overrides",
    [
        {"seatsAvailable": -1},
        {"seatsAvailable": 1.5},
        {"ticketPrice": -0.01},
        {"category": "opera"},
        {"code": ""},
        {"name": ""},
        {"venue": ""},
    ],
)
def test_create_event_validates_input(client, admin_headers, overrides):
    payload = {
        "code": "EVT-001",
        "name": "Rock Night",
        "venue": "Grand Arena",
        "category": "concert",
        "dateTime": (TEST_NOW + timedelta(days=7)).isoformat(),
        "ticketPrice": 50,
        "seatsAvailable": 100,
    }
    payload.update(overrides)

    response = client.post("/api/events", headers=admin_headers(), json=payload)

    assert_error(response, 400, "VALIDATION_ERROR")


def test_create_event_rejects_duplicate_code(client, admin_headers, create_event):
    headers = admin_headers()
    create_event(headers, code="EVT-001")

    response = client.post(
        "/api/events",
        headers=headers,
        json={
            "code": "EVT-001",
            "name": "Another",
            "venue": "Somewhere",
            "category": "sports",
            "dateTime": (TEST_NOW + timedelta(days=9)).isoformat(),
            "ticketPrice": 10,
            "seatsAvailable": 5,
        },
    )

    assert_error(response, 409, "EVENT_CODE_EXISTS")


def test_only_admin_can_create_events(client, user_headers):
    response = client.post(
        "/api/events",
        headers=user_headers(),
        json={
            "code": "EVT-001",
            "name": "Rock Night",
            "venue": "Grand Arena",
            "category": "concert",
            "dateTime": (TEST_NOW + timedelta(days=7)).isoformat(),
            "ticketPrice": 50,
            "seatsAvailable": 100,
        },
    )

    assert_error(response, 403, "FORBIDDEN")


def test_listing_requires_authentication(client):
    assert_error(client.get("/api/events"), 401, "UNAUTHORIZED")


def test_listing_returns_only_upcoming_events_sorted(
    client, admin_headers, create_event
):
    headers = admin_headers()
    create_event(headers, code="LATER", dateTime=(TEST_NOW + timedelta(days=10)).isoformat())
    create_event(headers, code="PAST", dateTime=(TEST_NOW - timedelta(days=1)).isoformat())
    create_event(headers, code="SOON", dateTime=(TEST_NOW + timedelta(days=1)).isoformat())

    response = client.get("/api/events", headers=headers)

    assert response.status_code == 200
    assert [event["code"] for event in response.json()] == ["SOON", "LATER"]


def test_listing_includes_sold_out_events(client, admin_headers, create_event):
    headers = admin_headers()
    create_event(headers, code="SOLD", seatsAvailable=0)

    response = client.get("/api/events", headers=headers)

    assert response.status_code == 200
    assert response.json()[0]["seatsAvailable"] == 0


@pytest.fixture
def search_events(admin_headers, create_event):
    headers = admin_headers()
    create_event(
        headers,
        code="ROCK",
        name="Midnight Rock",
        venue="Grand Arena",
        category="concert",
        ticketPrice=50,
        dateTime=(TEST_NOW + timedelta(days=2)).isoformat(),
    )
    create_event(
        headers,
        code="JAZZ",
        name="Smooth Jazz",
        venue="Blue Note Hall",
        category="concert",
        ticketPrice=150,
        dateTime=(TEST_NOW + timedelta(days=5)).isoformat(),
    )
    create_event(
        headers,
        code="TECH",
        name="Python Conference",
        venue="Grand Arena",
        category="conference",
        ticketPrice=200,
        dateTime=(TEST_NOW + timedelta(days=9)).isoformat(),
    )
    return headers


def test_search_by_partial_case_insensitive_name(client, search_events):
    response = client.get("/api/events/search", headers=search_events, params={"name": "rock"})

    assert response.status_code == 200
    assert [event["code"] for event in response.json()] == ["ROCK"]


def test_search_by_venue(client, search_events):
    response = client.get(
        "/api/events/search", headers=search_events, params={"venue": "grand"}
    )

    assert [event["code"] for event in response.json()] == ["ROCK", "TECH"]


@pytest.mark.parametrize(
    ("term", "expected"),
    [
        ("grand", ["ROCK", "TECH"]),
        ("JAZZ", ["JAZZ"]),
        ("conference", ["TECH"]),
        ("nothing", []),
    ],
)
def test_search_query_matches_name_or_venue(client, search_events, term, expected):
    response = client.get(
        "/api/events/search", headers=search_events, params={"q": term}
    )

    assert response.status_code == 200
    assert [event["code"] for event in response.json()] == expected


def test_search_query_trims_whitespace(client, search_events):
    response = client.get(
        "/api/events/search", headers=search_events, params={"q": "  jazz  "}
    )

    assert [event["code"] for event in response.json()] == ["JAZZ"]


def test_search_query_combines_with_category(client, search_events):
    response = client.get(
        "/api/events/search",
        headers=search_events,
        params={"q": "grand", "category": "concert"},
    )

    assert [event["code"] for event in response.json()] == ["ROCK"]


def test_search_by_category(client, search_events):
    response = client.get(
        "/api/events/search", headers=search_events, params={"category": "conference"}
    )

    assert [event["code"] for event in response.json()] == ["TECH"]


def test_search_by_date_range(client, search_events):
    response = client.get(
        "/api/events/search",
        headers=search_events,
        params={
            "from": (TEST_NOW + timedelta(days=3)).isoformat(),
            "to": (TEST_NOW + timedelta(days=6)).isoformat(),
        },
    )

    assert [event["code"] for event in response.json()] == ["JAZZ"]


def test_search_by_price_range(client, search_events):
    response = client.get(
        "/api/events/search",
        headers=search_events,
        params={"minPrice": 100, "maxPrice": 180},
    )

    assert [event["code"] for event in response.json()] == ["JAZZ"]


def test_search_combines_filters(client, search_events):
    response = client.get(
        "/api/events/search",
        headers=search_events,
        params={"venue": "grand", "category": "concert", "maxPrice": 100},
    )

    assert [event["code"] for event in response.json()] == ["ROCK"]


def test_search_returns_empty_list_when_nothing_matches(client, search_events):
    response = client.get(
        "/api/events/search", headers=search_events, params={"name": "nothing"}
    )

    assert response.status_code == 200
    assert response.json() == []


def test_search_rejects_inverted_date_range(client, search_events):
    response = client.get(
        "/api/events/search",
        headers=search_events,
        params={
            "from": (TEST_NOW + timedelta(days=5)).isoformat(),
            "to": (TEST_NOW + timedelta(days=1)).isoformat(),
        },
    )

    assert_error(response, 400, "INVALID_DATE_RANGE")


def test_search_rejects_inverted_price_range(client, search_events):
    response = client.get(
        "/api/events/search",
        headers=search_events,
        params={"minPrice": 500, "maxPrice": 100},
    )

    assert_error(response, 400, "INVALID_PRICE_RANGE")


def test_search_rejects_invalid_date(client, search_events):
    response = client.get(
        "/api/events/search", headers=search_events, params={"from": "not-a-date"}
    )

    assert_error(response, 400, "VALIDATION_ERROR")


def test_search_requires_authentication(client):
    assert_error(client.get("/api/events/search"), 401, "UNAUTHORIZED")


def test_admin_can_update_event(client, admin_headers, create_event):
    headers = admin_headers()
    event = create_event(headers)

    response = client.put(
        f"/api/events/{event['id']}",
        headers=headers,
        json={"name": "Renamed Night", "ticketPrice": 80, "seatsAvailable": 40},
    )

    assert response.status_code == 200
    updated = response.json()
    assert updated["name"] == "Renamed Night"
    assert updated["ticketPrice"] == 80.0
    assert updated["seatsAvailable"] == 40
    assert updated["code"] == "EVT-001"


def test_update_can_keep_its_own_code(client, admin_headers, create_event):
    headers = admin_headers()
    event = create_event(headers)

    response = client.put(
        f"/api/events/{event['id']}", headers=headers, json={"code": "EVT-001"}
    )

    assert response.status_code == 200


def test_update_rejects_code_used_by_another_event(
    client, admin_headers, create_event
):
    headers = admin_headers()
    first = create_event(headers, code="EVT-001")
    create_event(headers, code="EVT-002")

    response = client.put(
        f"/api/events/{first['id']}", headers=headers, json={"code": "EVT-002"}
    )

    assert_error(response, 409, "EVENT_CODE_EXISTS")


def test_update_missing_event_returns_404(client, admin_headers):
    response = client.put(
        f"/api/events/{uuid.uuid4()}", headers=admin_headers(), json={"name": "Nope"}
    )

    assert_error(response, 404, "EVENT_NOT_FOUND")


def test_update_forbidden_for_normal_user(client, user_headers, create_event, admin_headers):
    event = create_event(admin_headers())

    response = client.put(
        f"/api/events/{event['id']}", headers=user_headers(), json={"name": "Nope"}
    )

    assert_error(response, 403, "FORBIDDEN")


def test_delete_event_without_bookings(client, admin_headers, create_event):
    headers = admin_headers()
    event = create_event(headers)

    response = client.delete(f"/api/events/{event['id']}", headers=headers)

    assert response.status_code == 204
    assert client.get("/api/events", headers=headers).json() == []


def test_delete_missing_event_returns_404(client, admin_headers):
    response = client.delete(f"/api/events/{uuid.uuid4()}", headers=admin_headers())

    assert_error(response, 404, "EVENT_NOT_FOUND")


def test_delete_event_with_bookings_is_blocked(
    client, admin_headers, user_headers, create_event
):
    headers = admin_headers()
    event = create_event(headers)
    user = user_headers()
    assert (
        client.post(
            f"/api/events/{event['id']}/book", headers=user, json={"tickets": 1}
        ).status_code
        == 201
    )

    response = client.delete(f"/api/events/{event['id']}", headers=headers)

    assert_error(response, 409, "EVENT_HAS_BOOKINGS")


def test_admin_can_add_seats(client, admin_headers, create_event):
    headers = admin_headers()
    event = create_event(headers, seatsAvailable=10)

    response = client.post(
        f"/api/events/{event['id']}/add-seats", headers=headers, json={"seats": 50}
    )

    assert response.status_code == 200
    assert response.json()["seatsAvailable"] == 60


@pytest.mark.parametrize("seats", [0, -5, 1.5, "50", None])
def test_add_seats_rejects_invalid_amounts(client, admin_headers, create_event, seats):
    headers = admin_headers()
    event = create_event(headers, seatsAvailable=10)

    response = client.post(
        f"/api/events/{event['id']}/add-seats", headers=headers, json={"seats": seats}
    )

    assert_error(response, 400, "VALIDATION_ERROR")
    assert client.get("/api/events", headers=headers).json()[0]["seatsAvailable"] == 10


def test_add_seats_requires_admin(client, user_headers, admin_headers, create_event):
    event = create_event(admin_headers())

    response = client.post(
        f"/api/events/{event['id']}/add-seats",
        headers=user_headers(),
        json={"seats": 5},
    )

    assert_error(response, 403, "FORBIDDEN")


def test_add_seats_missing_event_returns_404(client, admin_headers):
    response = client.post(
        f"/api/events/{uuid.uuid4()}/add-seats",
        headers=admin_headers(),
        json={"seats": 5},
    )

    assert_error(response, 404, "EVENT_NOT_FOUND")
