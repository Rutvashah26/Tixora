"""Booking-template catalogues: seat layouts, zones, stands, slots and passes.

Pure data (frozen dataclasses and constants) describing how each event
category is presented for booking/availability. No validation or pricing
logic lives here; see ``app.domain.validation`` and ``app.domain.movies``.
"""

from dataclasses import dataclass

from app.models import EventCategory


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
