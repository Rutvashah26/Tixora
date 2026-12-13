"""Movie (theatre) showtimes: slots, parsing and format-uplift pricing.

The theatre category is presented as "Movies": three daily showtimes over a
rolling seven-day window, with per-slot price uplifts (Standard +0.00,
Dolby Atmos +2.50, LUXE +5.00). Semantics are locked in by unit tests --
do not change slot times, uplifts or the window here.
"""

from collections.abc import Mapping
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta
from decimal import Decimal
from typing import Any

from app.domain._common import as_utc, cinema_timezone, invalid
from app.models import EventCategory


@dataclass(frozen=True)
class MovieShowSlot:
    id: str
    label: str
    hour: int
    minute: int
    format: str
    price_uplift: Decimal


MOVIE_SHOW_SLOTS: tuple[MovieShowSlot, ...] = (
    MovieShowSlot("10:30", "10:30 AM", 10, 30, "Standard", Decimal("0.00")),
    MovieShowSlot("15:15", "3:15 PM", 15, 15, "Dolby Atmos", Decimal("2.50")),
    MovieShowSlot("20:30", "8:30 PM", 20, 30, "LUXE", Decimal("5.00")),
)

MOVIE_WEEK_DAYS = 7
MOVIE_SHOW_CAPACITY = 60
MOVIE_SCREEN = "Screen 1"


def movie_show_start(day: date, slot: MovieShowSlot) -> datetime:
    """Start of a show in the cinema's local timezone.

    Slot times are wall-clock times at the venue, so they are combined with
    the server's local timezone instead of UTC. Comparing them with an aware
    ``now`` still works across zones.
    """

    return datetime.combine(day, time(slot.hour, slot.minute), tzinfo=cinema_timezone())




def _slot_for_id(slot_id: str) -> MovieShowSlot | None:
    return next((slot for slot in MOVIE_SHOW_SLOTS if slot.id == slot_id), None)


def parse_movie_show(
    show_id: str, now: datetime
) -> tuple[date, MovieShowSlot, datetime]:
    """Parse ``YYYY-MM-DDTHH:MM`` and confirm it sits inside the booking week."""

    day_part, separator, slot_id = show_id.partition("T")
    if separator != "T":
        raise invalid(
            "metadata.showId must look like 2026-12-13T15:15", "INVALID_SHOW_ID"
        )
    try:
        day = date.fromisoformat(day_part)
    except ValueError as error:
        raise invalid("metadata.showId has an invalid date", "INVALID_SHOW_ID") from error

    slot = _slot_for_id(slot_id)
    if slot is None:
        raise invalid(
            f"'{slot_id}' is not one of today's showtimes", "INVALID_SHOW_TIME"
        )

    today = as_utc(now).astimezone(cinema_timezone()).date()
    last_day = today + timedelta(days=MOVIE_WEEK_DAYS - 1)
    if day < today or day > last_day:
        raise invalid(
            "Showtimes are only bookable for the next seven days",
            "SHOW_OUTSIDE_BOOKING_WINDOW",
        )
    return day, slot, movie_show_start(day, slot)


def booking_start(metadata: Mapping[str, Any] | None) -> datetime | None:
    """Start time of a movie show stored in booking metadata, if any."""

    if not metadata:
        return None
    show_id = metadata.get("showId")
    if not isinstance(show_id, str):
        return None
    day_part, separator, slot_id = show_id.partition("T")
    slot = _slot_for_id(slot_id)
    if separator != "T" or slot is None:
        return None
    try:
        day = date.fromisoformat(day_part)
    except ValueError:
        return None
    return movie_show_start(day, slot)


def booking_unit_price(
    category: EventCategory,
    metadata: Mapping[str, Any] | None,
    base_price: Decimal | float | str,
) -> Decimal:
    """Price of one ticket, including the movie-showtime format uplift."""

    base = Decimal(str(base_price))
    if category == EventCategory.theatre and metadata:
        show_id = metadata.get("showId")
        if isinstance(show_id, str):
            slot = _slot_for_id(show_id.partition("T")[2])
            if slot is not None:
                return base + slot.price_uplift
    return base
