"""Cinema showtime read-model tests (seven-day board with live inventory)."""

from datetime import datetime, timedelta, timezone
from decimal import Decimal

from app.booking_templates import build_availability
from app.models import Event, EventCategory

LOCAL_TZ = datetime.now().astimezone().tzinfo
NOW = datetime(2030, 1, 1, 16, 0, tzinfo=LOCAL_TZ).astimezone(timezone.utc)


def movie(seats=150, price="50.00"):
    return Event(
        code="EVT-MOVIE-001",
        name="The Last Horizon",
        venue="Tixora Cineplex",
        category=EventCategory.theatre,
        date_time=NOW + timedelta(days=7),
        ticket_price=Decimal(price),
        seats_available=seats,
    )


def test_movie_board_lists_three_shows_per_day_for_a_week():
    rows = build_availability(movie(), [], NOW)["shows"]

    assert len(rows) == 21
    assert [row["time"] for row in rows[:3]] == ["10:30 AM", "3:15 PM", "8:30 PM"]
    assert len({row["date"] for row in rows}) == 7
    assert rows[0]["date"] == "2030-01-01"
    assert rows[-1]["date"] == "2030-01-07"


def test_movie_board_prices_differ_by_showtime():
    rows = build_availability(movie(price="18.00"), [], NOW)["shows"]

    prices = [row["price"] for row in rows[:3]]
    assert prices == [18.0, 20.5, 23.0]
    assert rows[0]["format"] == "Standard"
    assert rows[1]["format"] == "Dolby Atmos"
    assert rows[2]["format"] == "LUXE"


def test_movie_board_marks_started_and_fast_filling_shows():
    rows = build_availability(movie(seats=8), [], NOW)["shows"]

    assert rows[0]["started"] is True  # 10:30 AM already started
    assert rows[1]["started"] is True  # 3:15 PM already started
    assert rows[2]["started"] is False  # 8:30 PM still bookable
    assert all(row["fastFilling"] for row in rows)
    assert all(row["remaining"] == 8 for row in rows)


def test_movie_board_keeps_seat_sales_per_show():
    first = "2030-01-01T20:30"
    second = "2030-01-02T20:30"
    rows = build_availability(
        movie(),
        [
            ({"showId": first, "seats": ["C4", "C5"]}, 2),
            ({"showId": second, "seats": ["C6"]}, 1),
        ],
        NOW,
    )["shows"]

    by_id = {row["id"]: row for row in rows}
    assert by_id[first]["soldSeats"] == ["C4", "C5"]
    assert by_id[first]["remaining"] == 58
    assert by_id[second]["soldSeats"] == ["C6"]
    assert by_id[second]["remaining"] == 59


def test_movie_board_never_reports_more_than_event_inventory():
    rows = build_availability(movie(seats=5), [], NOW)["shows"]

    assert all(row["remaining"] == 5 for row in rows)
