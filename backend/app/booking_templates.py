"""Category-specific seat templates for booking metadata.

The template lives in the domain layer so the service can validate seat
selections without depending on HTTP schemas. Each event category has a
different seat-labelling convention:

* theatre   - rows A-F, seats 1-12          (``B4``)
* concert   - floor/balcony zones, seats 1-30 (``FLOOR-12``)
* sports    - stands, seats 1-20            (``NORTH-7``)
* conference - tables 1-6, chairs 1-10      (``T3-2``)
"""

from __future__ import annotations

import re
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from typing import Any

from app.errors import ValidationError
from app.models import EventCategory


@dataclass(frozen=True)
class SeatTemplate:
    category: EventCategory
    title: str
    example: str
    pattern: re.Pattern[str]

    def validate_label(self, seat: Any) -> str:
        if not isinstance(seat, str) or not self.pattern.fullmatch(seat):
            raise ValidationError(
                f"'{seat}' is not a valid {self.category.value} seat"
                f" (for example {self.example})",
                code="INVALID_SEAT_LABEL",
            )
        return seat


SEAT_TEMPLATES: dict[EventCategory, SeatTemplate] = {
    EventCategory.theatre: SeatTemplate(
        category=EventCategory.theatre,
        title="Theatre seating",
        example="B4",
        pattern=re.compile(r"[A-F](?:[1-9]|1[0-2])"),
    ),
    EventCategory.concert: SeatTemplate(
        category=EventCategory.concert,
        title="Concert zones",
        example="FLOOR-12",
        pattern=re.compile(r"(?:FLOOR|BALCONY)-(?:[1-9]|[12][0-9]|30)"),
    ),
    EventCategory.sports: SeatTemplate(
        category=EventCategory.sports,
        title="Stadium stands",
        example="NORTH-7",
        pattern=re.compile(r"(?:NORTH|SOUTH|EAST|WEST)-(?:[1-9]|1[0-9]|20)"),
    ),
    EventCategory.conference: SeatTemplate(
        category=EventCategory.conference,
        title="Conference tables",
        example="T3-2",
        pattern=re.compile(r"T[1-6]-(?:[1-9]|10)"),
    ),
}


def template_for(category: EventCategory) -> SeatTemplate:
    return SEAT_TEMPLATES[category]


def validate_booking_metadata(
    category: EventCategory, metadata: Mapping[str, Any] | None, tickets: int
) -> dict[str, Any] | None:
    """Validate optional category metadata and return a normalised copy.

    Metadata is optional for backward compatibility. When supplied, its
    ``template`` must match the event category and any ``seats`` list must
    contain exactly one unique, template-valid label per ticket.
    """

    if metadata is None:
        return None
    if not isinstance(metadata, Mapping):
        raise ValidationError(
            "metadata must be a JSON object", code="INVALID_BOOKING_METADATA"
        )

    template = metadata.get("template")
    if not isinstance(template, str) or template.strip().lower() != category.value:
        raise ValidationError(
            f"metadata.template must be '{category.value}' for this event",
            code="BOOKING_TEMPLATE_MISMATCH",
        )

    normalised = dict(metadata)
    normalised["template"] = category.value

    seats = metadata.get("seats")
    if seats is None:
        normalised.pop("seats", None)
        return normalised

    if not isinstance(seats, Sequence) or isinstance(seats, (str, bytes)):
        raise ValidationError(
            "metadata.seats must be a list of seat labels",
            code="INVALID_BOOKING_METADATA",
        )
    if len(seats) != tickets:
        raise ValidationError(
            f"Select exactly {tickets} seat(s) or omit metadata.seats",
            code="SEAT_COUNT_MISMATCH",
        )

    seat_template = template_for(category)
    seen: set[str] = set()
    validated: list[str] = []
    for raw in seats:
        seat = seat_template.validate_label(raw)
        if seat in seen:
            raise ValidationError(
                f"Seat {seat} was selected more than once", code="DUPLICATE_SEAT"
            )
        seen.add(seat)
        validated.append(seat)

    normalised["seats"] = validated
    return normalised
