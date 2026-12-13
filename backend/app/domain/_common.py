"""Small helpers shared across the booking-domain modules (internal)."""

from datetime import datetime, timezone

from app.errors import ValidationError


def as_utc(value: datetime) -> datetime:
    """Treat naive timestamps (SQLite) as UTC and normalise aware ones."""
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def cinema_timezone():
    """Local timezone used for cinema wall-clock showtimes."""
    return datetime.now().astimezone().tzinfo or timezone.utc


def invalid(message: str, code: str) -> ValidationError:
    """Build a booking-validation error with a stable API code."""
    return ValidationError(message, code=code)
