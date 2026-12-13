"""Category-specific booking templates and metadata validation.

Each event category maps to one reusable booking template:

* theatre / comedy ......... seat map
* sports .................. stand + tier
* concert ................. zone / pass
* festival / exhibition ... entry time slot
* conference .............. pass type + attendee
* anything else ........... quantity + optional note

The templates live in the domain layer so services can validate a booking
without depending on HTTP schemas. Validation runs before seats are
decremented, so rejected requests never mutate inventory.
"""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal
from typing import Any

from app.errors import ValidationError
from app.models import EventCategory


# ---------------------------------------------------------------------------
# Seat layouts
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class SeatTier:
    id: str
    label: str
    rows: tuple[tuple[str, int], ...]


@dataclass(frozen=True)
class SeatLayout:
    title: str
    example: str
    tiers: tuple[SeatTier, ...]
    max_tickets: int
    front_row_prefix: str | None = None

    def labels(self) -> set[str]:
        labels: set[str] = set()
        for tier in self.tiers:
            for row, count in tier.rows:
                separator = "-" if row.isupper() and len(row) > 1 else ""
                labels.update(f"{row}{separator}{number}" for number in range(1, count + 1))
        return labels


THEATRE_LAYOUT = SeatLayout(
    title="Theatre seating",
    example="B4",
    max_tickets=10,
    tiers=(
        SeatTier("orchestra", "Orchestra", (("A", 12), ("B", 12), ("C", 12))),
        SeatTier("grand-circle", "Grand Circle", (("D", 14), ("E", 14), ("F", 14))),
        SeatTier("royal-balcony", "Royal Balcony", (("G", 10), ("H", 10))),
    ),
)

COMEDY_LAYOUT = SeatLayout(
    title="Comedy club",
    example="FRONT-2",
    max_tickets=6,
    front_row_prefix="FRONT-",
    tiers=(
        SeatTier("front-row", "Front-Row Tables", (("FRONT", 16),)),
        SeatTier("standard-rows", "Standard Rows", (("STD", 70),)),
    ),
)

SEAT_LAYOUTS: dict[EventCategory, SeatLayout] = {
    EventCategory.theatre: THEATRE_LAYOUT,
    EventCategory.comedy: COMEDY_LAYOUT,
}


# ---------------------------------------------------------------------------
# Cinema showtimes (the theatre category is presented as "Movies")
# ---------------------------------------------------------------------------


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

    return datetime.combine(day, time(slot.hour, slot.minute), tzinfo=_cinema_timezone())


def _cinema_timezone():
    return datetime.now().astimezone().tzinfo or timezone.utc


def _slot_for_id(slot_id: str) -> MovieShowSlot | None:
    return next((slot for slot in MOVIE_SHOW_SLOTS if slot.id == slot_id), None)


def parse_movie_show(
    show_id: str, now: datetime
) -> tuple[date, MovieShowSlot, datetime]:
    """Parse ``YYYY-MM-DDTHH:MM`` and confirm it sits inside the booking week."""

    day_part, separator, slot_id = show_id.partition("T")
    if separator != "T":
        raise _invalid(
            "metadata.showId must look like 2026-12-13T15:15", "INVALID_SHOW_ID"
        )
    try:
        day = date.fromisoformat(day_part)
    except ValueError as error:
        raise _invalid("metadata.showId has an invalid date", "INVALID_SHOW_ID") from error

    slot = _slot_for_id(slot_id)
    if slot is None:
        raise _invalid(
            f"'{slot_id}' is not one of today's showtimes", "INVALID_SHOW_TIME"
        )

    today = _as_utc(now).astimezone(_cinema_timezone()).date()
    last_day = today + timedelta(days=MOVIE_WEEK_DAYS - 1)
    if day < today or day > last_day:
        raise _invalid(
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


# ---------------------------------------------------------------------------
# Zones, stands, slots and passes
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class ZoneSpec:
    id: str
    label: str
    capacity: int
    tags: tuple[str, ...] = ()
    requires_standing_ack: bool = False


CONCERT_ZONES: tuple[ZoneSpec, ...] = (
    ZoneSpec(
        "fan_pit", "Fan Pit", 20, ("Standing Only", "Early Entry"), True
    ),
    ZoneSpec("ga_floor", "GA Floor", 100, ("Standing Only",)),
    ZoneSpec("vip_lounge", "VIP Lounge", 20, ("Early Entry", "Elevated View")),
    ZoneSpec("seated_balcony", "Seated Balcony", 60, ("Elevated View",)),
)


@dataclass(frozen=True)
class StandTierSpec:
    id: str
    label: str
    capacity: int


@dataclass(frozen=True)
class StandSpec:
    id: str
    label: str
    tiers: tuple[StandTierSpec, ...]


def _stand(stand_id: str, label: str) -> StandSpec:
    return StandSpec(
        stand_id,
        label,
        (
            StandTierSpec("lower", "Lower Bowl", 20),
            StandTierSpec("upper", "Upper Tier", 20),
        ),
    )


SPORTS_STANDS: tuple[StandSpec, ...] = (
    _stand("north", "North Stand"),
    _stand("south", "South Stand"),
    _stand("east", "East Pavilion"),
    _stand("west", "West Club"),
)


@dataclass(frozen=True)
class TimeSlotSpec:
    id: str
    label: str
    capacity: int
    start_hour: int


TIME_SLOTS: tuple[TimeSlotSpec, ...] = (
    TimeSlotSpec("morning", "Morning (10 AM–1 PM)", 20, 10),
    TimeSlotSpec("afternoon", "Afternoon (1 PM–4 PM)", 20, 13),
    TimeSlotSpec("evening", "Evening (4 PM–8 PM)", 20, 16),
    TimeSlotSpec("all-day", "All-Day Pass", 30, 0),
)


@dataclass(frozen=True)
class PassTypeSpec:
    id: str
    label: str


CONFERENCE_PASSES: tuple[PassTypeSpec, ...] = (
    PassTypeSpec("general", "General Delegate"),
    PassTypeSpec("keynote", "Keynote + Workshops"),
    PassTypeSpec("student", "Student Pass"),
)


# ---------------------------------------------------------------------------
# Validation
# ---------------------------------------------------------------------------


@dataclass(frozen=True)
class BookingContext:
    """Live data a validator needs beyond the request payload."""

    now: datetime
    event_datetime: datetime
    existing: Sequence[tuple[Mapping[str, Any], int]] = ()


def _invalid(message: str, code: str) -> ValidationError:
    return ValidationError(message, code=code)


def _required_text(metadata: Mapping[str, Any], key: str, code: str, label: str) -> str:
    value = metadata.get(key)
    if not isinstance(value, str) or not value.strip():
        raise _invalid(f"metadata.{key} is required ({label})", code)
    return value.strip()


def _seat_layout(category: EventCategory) -> SeatLayout | None:
    return SEAT_LAYOUTS.get(category)


def booked_seats(context: BookingContext | None) -> set[str]:
    if context is None:
        return set()
    seats: set[str] = set()
    for metadata, _tickets in context.existing:
        raw = metadata.get("seats")
        if isinstance(raw, Sequence) and not isinstance(raw, (str, bytes)):
            seats.update(str(seat) for seat in raw)
    return seats


def _used_for(context: BookingContext | None, key: str, value: str) -> int:
    if context is None:
        return 0
    return sum(
        tickets
        for metadata, tickets in context.existing
        if metadata.get(key) == value
    )


def _validate_seats(
    category: EventCategory,
    layout: SeatLayout,
    metadata: Mapping[str, Any],
    tickets: int,
    context: BookingContext | None,
) -> dict[str, Any]:
    normalised = dict(metadata)
    if tickets > layout.max_tickets:
        raise _invalid(
            f"{category.value} bookings are limited to {layout.max_tickets} tickets",
            "TICKET_LIMIT_EXCEEDED",
        )

    raw = metadata.get("seats")
    if raw is None:
        normalised.pop("seats", None)
        return normalised

    if not isinstance(raw, Sequence) or isinstance(raw, (str, bytes)):
        raise _invalid(
            "metadata.seats must be a list of seat labels",
            "INVALID_BOOKING_METADATA",
        )
    if len(raw) != tickets:
        raise _invalid(
            f"Select exactly {tickets} seat(s) or omit metadata.seats",
            "SEAT_COUNT_MISMATCH",
        )

    valid_labels = layout.labels()
    seen: set[str] = set()
    validated: list[str] = []
    for raw_seat in raw:
        if not isinstance(raw_seat, str) or raw_seat not in valid_labels:
            raise _invalid(
                f"'{raw_seat}' is not a valid {category.value} seat"
                f" (for example {layout.example})",
                "INVALID_SEAT_LABEL",
            )
        if raw_seat in seen:
            raise _invalid(
                f"Seat {raw_seat} was selected more than once", "DUPLICATE_SEAT"
            )
        seen.add(raw_seat)
        validated.append(raw_seat)

    already_taken = seen & booked_seats(context)
    if already_taken:
        seat = sorted(already_taken)[0]
        raise _invalid(f"Seat {seat} is already booked", "SEAT_ALREADY_BOOKED")

    if (
        category == EventCategory.comedy
        and layout.front_row_prefix
        and any(seat.startswith(layout.front_row_prefix) for seat in seen)
        and (tickets % 2 != 0 or tickets > 4)
    ):
        raise _invalid(
            "Front-row tables require an even ticket count of 2 or 4",
            "FRONT_ROW_EVEN_REQUIRED",
        )

    normalised["seats"] = validated
    return normalised


def _validate_movie(
    metadata: Mapping[str, Any],
    tickets: int,
    context: BookingContext | None,
) -> dict[str, Any]:
    """Cinema showtime validation: week window, show start, seats and capacity."""

    raw_show = metadata.get("showId")
    if raw_show is None:
        return _validate_seats(
            EventCategory.theatre, THEATRE_LAYOUT, metadata, tickets, context
        )
    if not isinstance(raw_show, str) or not raw_show.strip():
        raise _invalid(
            "metadata.showId must be a showtime id", "INVALID_SHOW_ID"
        )

    show_id = raw_show.strip()
    now = context.now if context is not None else datetime.now(timezone.utc)
    day, slot, start = parse_movie_show(show_id, now)
    if _as_utc(now) >= start:
        raise _invalid(
            f"The {slot.label} show has already started", "SHOW_ALREADY_STARTED"
        )

    existing = context.existing if context is not None else ()
    sold_tickets = sum(
        ticket_count
        for meta, ticket_count in existing
        if meta.get("showId") == show_id
    )
    if sold_tickets + tickets > MOVIE_SHOW_CAPACITY:
        raise _invalid(
            f"This show only has {max(MOVIE_SHOW_CAPACITY - sold_tickets, 0)} seat(s) left",
            "SHOW_SOLD_OUT",
        )

    show_bookings = tuple(
        (meta, ticket_count)
        for meta, ticket_count in existing
        if meta.get("showId") == show_id
    )
    show_context = BookingContext(
        now=now,
        event_datetime=context.event_datetime if context is not None else start,
        existing=show_bookings,
    )
    normalised = _validate_seats(
        EventCategory.theatre, THEATRE_LAYOUT, metadata, tickets, show_context
    )
    normalised["showId"] = show_id
    normalised["showDate"] = day.isoformat()
    normalised["showTime"] = slot.label
    normalised["showStart"] = start.isoformat()
    normalised["format"] = slot.format
    normalised["screen"] = MOVIE_SCREEN
    return normalised


def _validate_zone(
    metadata: Mapping[str, Any],
    tickets: int,
    context: BookingContext | None,
) -> dict[str, Any]:
    zone_id = _required_text(metadata, "zone", "ZONE_REQUIRED", "choose a zone")
    zone = next((spec for spec in CONCERT_ZONES if spec.id == zone_id), None)
    if zone is None:
        raise _invalid(f"'{zone_id}' is not a valid concert zone", "INVALID_ZONE")
    if zone.requires_standing_ack and metadata.get("standingOnly") is not True:
        raise _invalid(
            "Fan Pit is a standing-only zone; acknowledge it to continue",
            "STANDING_ACK_REQUIRED",
        )

    remaining = zone.capacity - _used_for(context, "zone", zone_id)
    if tickets > remaining:
        raise _invalid(
            f"{zone.label} only has {max(remaining, 0)} ticket(s) left",
            "ZONE_CAPACITY_EXCEEDED",
        )

    normalised = dict(metadata)
    normalised["zone"] = zone_id
    return normalised


def _validate_stand(
    metadata: Mapping[str, Any],
    tickets: int,
    context: BookingContext | None,
) -> dict[str, Any]:
    if tickets > 8:
        raise _invalid(
            "Sports bookings are limited to 8 tickets", "TICKET_LIMIT_EXCEEDED"
        )

    stand_id = _required_text(metadata, "stand", "STAND_REQUIRED", "choose a stand")
    stand = next((spec for spec in SPORTS_STANDS if spec.id == stand_id), None)
    if stand is None:
        raise _invalid(f"'{stand_id}' is not a valid stand", "INVALID_STAND")

    tier_id = _required_text(metadata, "tier", "TIER_REQUIRED", "choose a tier")
    tier = next((spec for spec in stand.tiers if spec.id == tier_id), None)
    if tier is None:
        raise _invalid(f"'{tier_id}' is not a valid tier", "INVALID_TIER")

    used = sum(
        tickets_
        for meta, tickets_ in (context.existing if context else ())
        if meta.get("stand") == stand_id and meta.get("tier") == tier_id
    )
    remaining = tier.capacity - used
    if tickets > remaining:
        raise _invalid(
            f"{stand.label} · {tier.label} only has {max(remaining, 0)} ticket(s) left",
            "STAND_CAPACITY_EXCEEDED",
        )

    normalised = dict(metadata)
    normalised["stand"] = stand_id
    normalised["tier"] = tier_id
    return normalised


def _slot_started(
    slot: TimeSlotSpec, context: BookingContext | None
) -> bool:
    if context is None:
        return False
    event_day = _as_utc(context.event_datetime).date()
    start = datetime.combine(event_day, time(hour=slot.start_hour), tzinfo=timezone.utc)
    return _as_utc(context.now) >= start


def _as_utc(value: datetime) -> datetime:
    """Treat naive timestamps (SQLite) as UTC and normalise aware ones."""
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def _validate_time_slot(
    metadata: Mapping[str, Any],
    tickets: int,
    context: BookingContext | None,
) -> dict[str, Any]:
    slot_id = _required_text(
        metadata, "timeSlot", "TIME_SLOT_REQUIRED", "choose an entry slot"
    )
    slot = next((spec for spec in TIME_SLOTS if spec.id == slot_id), None)
    if slot is None:
        raise _invalid(f"'{slot_id}' is not a valid time slot", "INVALID_TIME_SLOT")
    if _slot_started(slot, context):
        raise _invalid(
            f"{slot.label} has already started", "TIME_SLOT_STARTED"
        )

    remaining = slot.capacity - _used_for(context, "timeSlot", slot_id)
    if tickets > remaining:
        raise _invalid(
            f"{slot.label} only has {max(remaining, 0)} ticket(s) left",
            "TIME_SLOT_CAPACITY_EXCEEDED",
        )

    normalised = dict(metadata)
    normalised["timeSlot"] = slot_id
    return normalised


def _validate_conference(
    metadata: Mapping[str, Any], tickets: int
) -> dict[str, Any]:
    if tickets > 20:
        raise _invalid(
            "Conference bookings are limited to 20 tickets",
            "TICKET_LIMIT_EXCEEDED",
        )

    pass_type = _required_text(
        metadata, "passType", "PASS_TYPE_REQUIRED", "choose a pass"
    )
    if pass_type not in {spec.id for spec in CONFERENCE_PASSES}:
        raise _invalid(f"'{pass_type}' is not a valid pass type", "INVALID_PASS_TYPE")

    attendee = _required_text(
        metadata, "attendeeName", "ATTENDEE_NAME_REQUIRED", "enter the attendee name"
    )

    normalised = dict(metadata)
    normalised["passType"] = pass_type
    normalised["attendeeName"] = attendee
    return normalised


def validate_booking_metadata(
    category: EventCategory,
    metadata: Mapping[str, Any] | None,
    tickets: int,
    context: BookingContext | None = None,
) -> dict[str, Any] | None:
    """Validate optional category metadata and return a normalised copy.

    Metadata is optional for backward compatibility. When supplied, its
    ``template`` must match the event category and the category-specific
    constraints are enforced before any seat is deducted.
    """

    if metadata is None:
        return None
    if not isinstance(metadata, Mapping):
        raise _invalid("metadata must be a JSON object", "INVALID_BOOKING_METADATA")

    template = metadata.get("template")
    if not isinstance(template, str) or template.strip().lower() != category.value:
        raise _invalid(
            f"metadata.template must be '{category.value}' for this event",
            "BOOKING_TEMPLATE_MISMATCH",
        )

    normalised = dict(metadata)
    normalised["template"] = category.value

    layout = _seat_layout(category)
    if layout is not None:
        if category == EventCategory.theatre:
            return _validate_movie(normalised, tickets, context)
        return _validate_seats(category, layout, normalised, tickets, context)
    if category == EventCategory.concert:
        return _validate_zone(normalised, tickets, context)
    if category == EventCategory.sports:
        return _validate_stand(normalised, tickets, context)
    if category in (EventCategory.festival, EventCategory.exhibition):
        return _validate_time_slot(normalised, tickets, context)
    if category == EventCategory.conference:
        return _validate_conference(normalised, tickets)
    return normalised


# ---------------------------------------------------------------------------
# Availability
# ---------------------------------------------------------------------------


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

    today = _as_utc(now).astimezone(_cinema_timezone()).date()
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
                    "started": start <= _as_utc(now),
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
