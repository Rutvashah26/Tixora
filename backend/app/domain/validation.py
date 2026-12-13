"""Category-specific booking-metadata validation.

Validators run in the service layer before any seats are decremented, so a
rejected request never mutates inventory. Each category has one validator
(seats, movie showtime, zone, stand/tier, time slot, conference pass).
"""

from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from datetime import datetime, time, timezone
from typing import Any

from app.domain._common import as_utc, invalid
from app.domain.movies import (
    MOVIE_SCREEN,
    MOVIE_SHOW_CAPACITY,
    parse_movie_show,
)
from app.domain.templates import (
    CONCERT_ZONES,
    CONFERENCE_PASSES,
    SEAT_LAYOUTS,
    SPORTS_STANDS,
    THEATRE_LAYOUT,
    TIME_SLOTS,
    SeatLayout,
)
from app.models import EventCategory


@dataclass(frozen=True)
class BookingContext:
    """Live data a validator needs beyond the request payload."""

    now: datetime
    event_datetime: datetime
    existing: Sequence[tuple[Mapping[str, Any], int]] = ()


def _required_text(metadata: Mapping[str, Any], key: str, code: str, label: str) -> str:
    value = metadata.get(key)
    if not isinstance(value, str) or not value.strip():
        raise invalid(f"metadata.{key} is required ({label})", code)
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
        raise invalid(
            f"{category.value} bookings are limited to {layout.max_tickets} tickets",
            "TICKET_LIMIT_EXCEEDED",
        )

    raw = metadata.get("seats")
    if raw is None:
        normalised.pop("seats", None)
        return normalised

    if not isinstance(raw, Sequence) or isinstance(raw, (str, bytes)):
        raise invalid(
            "metadata.seats must be a list of seat labels",
            "INVALID_BOOKING_METADATA",
        )
    if len(raw) != tickets:
        raise invalid(
            f"Select exactly {tickets} seat(s) or omit metadata.seats",
            "SEAT_COUNT_MISMATCH",
        )

    valid_labels = layout.labels()
    seen: set[str] = set()
    validated: list[str] = []
    for raw_seat in raw:
        if not isinstance(raw_seat, str) or raw_seat not in valid_labels:
            raise invalid(
                f"'{raw_seat}' is not a valid {category.value} seat"
                f" (for example {layout.example})",
                "INVALID_SEAT_LABEL",
            )
        if raw_seat in seen:
            raise invalid(
                f"Seat {raw_seat} was selected more than once", "DUPLICATE_SEAT"
            )
        seen.add(raw_seat)
        validated.append(raw_seat)

    already_taken = seen & booked_seats(context)
    if already_taken:
        seat = sorted(already_taken)[0]
        raise invalid(f"Seat {seat} is already booked", "SEAT_ALREADY_BOOKED")

    if (
        category == EventCategory.comedy
        and layout.front_row_prefix
        and any(seat.startswith(layout.front_row_prefix) for seat in seen)
        and (tickets % 2 != 0 or tickets > 4)
    ):
        raise invalid(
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
        raise invalid(
            "metadata.showId must be a showtime id", "INVALID_SHOW_ID"
        )

    show_id = raw_show.strip()
    now = context.now if context is not None else datetime.now(timezone.utc)
    day, slot, start = parse_movie_show(show_id, now)
    if as_utc(now) >= start:
        raise invalid(
            f"The {slot.label} show has already started", "SHOW_ALREADY_STARTED"
        )

    existing = context.existing if context is not None else ()
    sold_tickets = sum(
        ticket_count
        for meta, ticket_count in existing
        if meta.get("showId") == show_id
    )
    if sold_tickets + tickets > MOVIE_SHOW_CAPACITY:
        raise invalid(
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
        raise invalid(f"'{zone_id}' is not a valid concert zone", "INVALID_ZONE")
    if zone.requires_standing_ack and metadata.get("standingOnly") is not True:
        raise invalid(
            "Fan Pit is a standing-only zone; acknowledge it to continue",
            "STANDING_ACK_REQUIRED",
        )

    remaining = zone.capacity - _used_for(context, "zone", zone_id)
    if tickets > remaining:
        raise invalid(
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
        raise invalid(
            "Sports bookings are limited to 8 tickets", "TICKET_LIMIT_EXCEEDED"
        )

    stand_id = _required_text(metadata, "stand", "STAND_REQUIRED", "choose a stand")
    stand = next((spec for spec in SPORTS_STANDS if spec.id == stand_id), None)
    if stand is None:
        raise invalid(f"'{stand_id}' is not a valid stand", "INVALID_STAND")

    tier_id = _required_text(metadata, "tier", "TIER_REQUIRED", "choose a tier")
    tier = next((spec for spec in stand.tiers if spec.id == tier_id), None)
    if tier is None:
        raise invalid(f"'{tier_id}' is not a valid tier", "INVALID_TIER")

    used = sum(
        tickets_
        for meta, tickets_ in (context.existing if context else ())
        if meta.get("stand") == stand_id and meta.get("tier") == tier_id
    )
    remaining = tier.capacity - used
    if tickets > remaining:
        raise invalid(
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
    event_day = as_utc(context.event_datetime).date()
    start = datetime.combine(event_day, time(hour=slot.start_hour), tzinfo=timezone.utc)
    return as_utc(context.now) >= start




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
        raise invalid(f"'{slot_id}' is not a valid time slot", "INVALID_TIME_SLOT")
    if _slot_started(slot, context):
        raise invalid(
            f"{slot.label} has already started", "TIME_SLOT_STARTED"
        )

    remaining = slot.capacity - _used_for(context, "timeSlot", slot_id)
    if tickets > remaining:
        raise invalid(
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
        raise invalid(
            "Conference bookings are limited to 20 tickets",
            "TICKET_LIMIT_EXCEEDED",
        )

    pass_type = _required_text(
        metadata, "passType", "PASS_TYPE_REQUIRED", "choose a pass"
    )
    if pass_type not in {spec.id for spec in CONFERENCE_PASSES}:
        raise invalid(f"'{pass_type}' is not a valid pass type", "INVALID_PASS_TYPE")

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
        raise invalid("metadata must be a JSON object", "INVALID_BOOKING_METADATA")

    template = metadata.get("template")
    if not isinstance(template, str) or template.strip().lower() != category.value:
        raise invalid(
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
