import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import Annotated, Any

from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    StrictInt,
    StringConstraints,
    field_validator,
)
from pydantic.alias_generators import to_camel

from app.models import BookingStatus, EventCategory, UserRole

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
ShortText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
EventCode = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50)]


class APIModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        from_attributes=True,
    )


def _as_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


class RegisterRequest(APIModel):
    name: Name
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)

    @field_validator("password")
    @classmethod
    def password_fits_bcrypt(cls, value: str) -> str:
        if len(value.encode("utf-8")) > 72:
            raise ValueError("password must be at most 72 bytes")
        return value


class LoginRequest(APIModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=72)


class EventCreateRequest(APIModel):
    code: EventCode
    name: ShortText
    venue: ShortText
    category: EventCategory
    date_time: datetime
    ticket_price: Decimal = Field(ge=0, max_digits=10, decimal_places=2)
    seats_available: StrictInt = Field(ge=0)

    @field_validator("date_time")
    @classmethod
    def normalise_datetime(cls, value: datetime) -> datetime:
        return _as_utc(value)


class EventUpdateRequest(APIModel):
    code: EventCode | None = None
    name: ShortText | None = None
    venue: ShortText | None = None
    category: EventCategory | None = None
    date_time: datetime | None = None
    ticket_price: Decimal | None = Field(default=None, ge=0, max_digits=10, decimal_places=2)
    seats_available: StrictInt | None = Field(default=None, ge=0)

    @field_validator("date_time")
    @classmethod
    def normalise_datetime(cls, value: datetime | None) -> datetime | None:
        return _as_utc(value) if value is not None else None


class AddSeatsRequest(APIModel):
    seats: StrictInt = Field(gt=0)


class BookingRequest(APIModel):
    tickets: StrictInt = Field(ge=1)
    metadata: dict[str, Any] | None = None


class UserOut(APIModel):
    id: uuid.UUID
    name: str
    email: EmailStr
    role: UserRole
    created_at: datetime


class AuthResponse(APIModel):
    token: str
    user: UserOut


class EventOut(APIModel):
    id: uuid.UUID
    code: str
    name: str
    venue: str
    category: EventCategory
    date_time: datetime
    ticket_price: float
    seats_available: int
    created_at: datetime
    updated_at: datetime


class EventSummary(APIModel):
    id: uuid.UUID
    code: str
    name: str
    venue: str
    category: EventCategory
    date_time: datetime
    ticket_price: float
    seats_available: int


class ZoneAvailabilityOut(APIModel):
    id: str
    label: str
    capacity: int
    remaining: int
    tags: list[str]


class TierAvailabilityOut(APIModel):
    id: str
    label: str
    capacity: int
    remaining: int


class StandAvailabilityOut(APIModel):
    id: str
    label: str
    tiers: list[TierAvailabilityOut]


class TimeSlotAvailabilityOut(APIModel):
    id: str
    label: str
    capacity: int
    remaining: int
    started: bool


class PassTypeOut(APIModel):
    id: str
    label: str


class MovieShowOut(APIModel):
    id: str
    date: str
    day: str
    day_number: int
    month: str
    time: str
    format: str
    price: float
    capacity: int
    remaining: int
    sold_seats: list[str]
    started: bool
    fast_filling: bool


class AvailabilityOut(APIModel):
    template: EventCategory
    seats_available: int
    sold_seats: list[str]
    zones: list[ZoneAvailabilityOut]
    stands: list[StandAvailabilityOut]
    time_slots: list[TimeSlotAvailabilityOut]
    pass_types: list[PassTypeOut]
    shows: list[MovieShowOut] = []


class BookingOut(APIModel):
    id: uuid.UUID
    tickets: int
    total_price: float
    booked_at: datetime
    status: BookingStatus
    cancelled_at: datetime | None
    metadata: dict[str, Any] | None = Field(
        default=None,
        validation_alias="booking_metadata",
        serialization_alias="metadata",
    )
    event: EventSummary
