"""Booking domain: templates/catalogues, movie showtimes, validation, availability.

Split from the former single ``app.booking_templates`` module along
single-responsibility lines:

* ``templates``    -- seat layouts and zone/stand/slot/pass catalogues (data)
* ``movies``       -- cinema showtime slots, parsing and price uplifts
* ``validation``   -- per-category booking-metadata validators
* ``availability`` -- availability read-model builders
* ``_common``      -- tiny shared helpers (internal)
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
