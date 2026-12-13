"""Compatibility shim for the former ``app.booking_templates`` god module.

The implementation now lives in the ``app.domain`` package (templates,
movies, validation, availability), split along single-responsibility
lines. This shim re-exports the public names unchanged so existing
imports such as ``from app.booking_templates import build_availability``
keep working. New code should import from ``app.domain`` directly.
"""

from app.domain.availability import build_availability
from app.domain.movies import (
    MOVIE_SCREEN,
    MOVIE_SHOW_CAPACITY,
    MOVIE_SHOW_SLOTS,
    MOVIE_WEEK_DAYS,
    MovieShowSlot,
    booking_start,
    booking_unit_price,
    movie_show_start,
    parse_movie_show,
)
from app.domain.templates import (
    COMEDY_LAYOUT,
    CONCERT_ZONES,
    CONFERENCE_PASSES,
    SEAT_LAYOUTS,
    SPORTS_STANDS,
    THEATRE_LAYOUT,
    TIME_SLOTS,
    PassTypeSpec,
    SeatLayout,
    SeatTier,
    StandSpec,
    StandTierSpec,
    TimeSlotSpec,
    ZoneSpec,
)
from app.domain.validation import (
    BookingContext,
    booked_seats,
    validate_booking_metadata,
)

__all__ = [
    "COMEDY_LAYOUT",
    "CONCERT_ZONES",
    "CONFERENCE_PASSES",
    "MOVIE_SCREEN",
    "MOVIE_SHOW_CAPACITY",
    "MOVIE_SHOW_SLOTS",
    "MOVIE_WEEK_DAYS",
    "SEAT_LAYOUTS",
    "SPORTS_STANDS",
    "THEATRE_LAYOUT",
    "TIME_SLOTS",
    "BookingContext",
    "MovieShowSlot",
    "PassTypeSpec",
    "SeatLayout",
    "SeatTier",
    "StandSpec",
    "StandTierSpec",
    "TimeSlotSpec",
    "ZoneSpec",
    "booked_seats",
    "booking_start",
    "booking_unit_price",
    "build_availability",
    "movie_show_start",
    "parse_movie_show",
    "validate_booking_metadata",
]
