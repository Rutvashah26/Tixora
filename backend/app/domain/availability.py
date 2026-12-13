"""Availability read models built from an event plus confirmed bookings."""

from collections.abc import Mapping, Sequence
from datetime import datetime, timedelta
from decimal import Decimal
from typing import Any

from app.domain._common import as_utc, cinema_timezone
from app.domain.movies import (
    MOVIE_SHOW_CAPACITY,
    MOVIE_SHOW_SLOTS,
    MOVIE_WEEK_DAYS,
    movie_show_start,
)
from app.domain.templates import (
    CONCERT_ZONES,
    CONFERENCE_PASSES,
    SEAT_LAYOUTS,
    SPORTS_STANDS,
    TIME_SLOTS,
)
from app.domain.validation import BookingContext, _slot_started
from app.models import EventCategory


def _zone_availability(
    event, existing: Sequence[tuple[Mapping[str, Any], int]]
) -> list[dict[str, Any]]:
    seats_available = event.seats_available
    result = []
    for spec in CONCERT_ZONES:
        used = sum(tickets for meta, tickets in existing if meta.get("zone") == spec.id)
        remaining = max(0, min(spec.capacity - used, seats_available))
        result.append(
            {
                "id": spec.id,
                "label": spec.label,
                "capacity": spec.capacity,
                "remaining": remaining,
                "tags": list(spec.tags),
            }
        )
    return result


def _stand_availability(
    event, existing: Sequence[tuple[Mapping[str, Any], int]]
) -> list[dict[str, Any]]:
    seats_available = event.seats_available
    result = []
    for stand in SPORTS_STANDS:
        tiers = []
        for tier in stand.tiers:
            used = sum(
                tickets
                for meta, tickets in existing
                if meta.get("stand") == stand.id and meta.get("tier") == tier.id
            )
            remaining = max(0, min(tier.capacity - used, seats_available))
            tiers.append(
                {
                    "id": tier.id,
                    "label": tier.label,
                    "capacity": tier.capacity,
                    "remaining": remaining,
                }
            )
        result.append({"id": stand.id, "label": stand.label, "tiers": tiers})
    return result


def _time_slot_availability(
    event,
    existing: Sequence[tuple[Mapping[str, Any], int]],
    now: datetime,
) -> list[dict[str, Any]]:
    seats_available = event.seats_available
    context = BookingContext(now=now, event_datetime=event.date_time)
    result = []
    for slot in TIME_SLOTS:
        used = sum(
            tickets for meta, tickets in existing if meta.get("timeSlot") == slot.id
        )
        remaining = max(0, min(slot.capacity - used, seats_available))
        result.append(
            {
                "id": slot.id,
                "label": slot.label,
                "capacity": slot.capacity,
                "remaining": remaining,
                "started": _slot_started(slot, context),
            }
        )
    return result


def _movie_shows(event, existing: Sequence[tuple[Mapping[str, Any], int]], now: datetime) -> list[dict[str, Any]]:
    """The next seven days of showtimes with their own seats and prices."""

    today = as_utc(now).astimezone(cinema_timezone()).date()
    base_price = Decimal(str(event.ticket_price))
    result: list[dict[str, Any]] = []
    for offset in range(MOVIE_WEEK_DAYS):
        day = today + timedelta(days=offset)
        for slot in MOVIE_SHOW_SLOTS:
            show_id = f"{day.isoformat()}T{slot.id}"
            start = movie_show_start(day, slot)
            sold_tickets = sum(
                tickets for meta, tickets in existing if meta.get("showId") == show_id
            )
            seats: set[str] = set()
            for meta, _tickets in existing:
                if meta.get("showId") != show_id:
                    continue
                raw = meta.get("seats")
                if isinstance(raw, Sequence) and not isinstance(raw, (str, bytes)):
                    seats.update(str(seat) for seat in raw)
            remaining = max(
                0,
                min(
                    MOVIE_SHOW_CAPACITY - sold_tickets,
                    event.seats_available,
                ),
            )
            result.append(
                {
                    "id": show_id,
                    "date": day.isoformat(),
                    "day": day.strftime("%a"),
                    "dayNumber": day.day,
                    "month": day.strftime("%b"),
                    "time": slot.label,
                    "format": slot.format,
                    "price": float(base_price + slot.price_uplift),
                    "capacity": MOVIE_SHOW_CAPACITY,
                    "remaining": remaining,
                    "soldSeats": sorted(seats),
                    "started": start <= as_utc(now),
                    "fastFilling": 0 < remaining <= 10,
                }
            )
    return result


def build_availability(
    event,
    existing: Sequence[tuple[Mapping[str, Any], int]],
    now: datetime,
) -> dict[str, Any]:
    category = event.category
    sold_seats: list[str] = []
    zones: list[dict[str, Any]] = []
    stands: list[dict[str, Any]] = []
    slots: list[dict[str, Any]] = []
    pass_types: list[dict[str, str]] = []
    shows: list[dict[str, Any]] = []

    if category in SEAT_LAYOUTS:
        seats: set[str] = set()
        for meta, _tickets in existing:
            raw = meta.get("seats")
            if isinstance(raw, Sequence) and not isinstance(raw, (str, bytes)):
                seats.update(str(seat) for seat in raw)
        sold_seats = sorted(seats)
        if category == EventCategory.theatre:
            shows = _movie_shows(event, existing, now)
    elif category == EventCategory.concert:
        zones = _zone_availability(event, existing)
    elif category == EventCategory.sports:
        stands = _stand_availability(event, existing)
    elif category in (EventCategory.festival, EventCategory.exhibition):
        slots = _time_slot_availability(event, existing, now)
    elif category == EventCategory.conference:
        pass_types = [{"id": spec.id, "label": spec.label} for spec in CONFERENCE_PASSES]

    return {
        "template": category.value,
        "seatsAvailable": event.seats_available,
        "soldSeats": sold_seats,
        "zones": zones,
        "stands": stands,
        "timeSlots": slots,
        "passTypes": pass_types,
        "shows": shows,
    }
