import uuid
from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response

from app.dependencies import (
    get_availability_service,
    get_current_user,
    get_event_service,
    require_admin,
)
from app.errors import ValidationError
from app.models import EventCategory, User
from app.repositories.events import EventSearchFilters
from app.schemas import (
    AddSeatsRequest,
    AvailabilityOut,
    EventCreateRequest,
    EventOut,
    EventUpdateRequest,
)
from app.services.availability import AvailabilityService
from app.services.events import EventData, EventService, EventUpdateData

router = APIRouter(prefix="/events", tags=["events"])


@router.get("", response_model=list[EventOut])
def list_upcoming_events(
    _user: Annotated[User, Depends(get_current_user)],
    service: Annotated[EventService, Depends(get_event_service)],
):
    return service.list_upcoming()


@router.get("/search", response_model=list[EventOut])
def search_events(
    _user: Annotated[User, Depends(get_current_user)],
    service: Annotated[EventService, Depends(get_event_service)],
    q: str | None = None,
    name: str | None = None,
    venue: str | None = None,
    category: EventCategory | None = None,
    date_from: Annotated[
        str | None, Query(alias="from", description="Inclusive start date/time (ISO 8601)")
    ] = None,
    date_to: Annotated[
        str | None, Query(alias="to", description="Inclusive end date/time (ISO 8601)")
    ] = None,
    min_price: Annotated[Decimal | None, Query(alias="minPrice", ge=0)] = None,
    max_price: Annotated[Decimal | None, Query(alias="maxPrice", ge=0)] = None,
):
    filters = EventSearchFilters(
        q=q.strip() if q and q.strip() else None,
        name=name.strip() if name and name.strip() else None,
        venue=venue.strip() if venue and venue.strip() else None,
        category=category,
        date_from=_parse_datetime(date_from, "from"),
        date_to=_parse_datetime(date_to, "to"),
        min_price=min_price,
        max_price=max_price,
    )
    return service.search(filters)


@router.post("", status_code=201, response_model=EventOut)
def create_event(
    payload: EventCreateRequest,
    _admin: Annotated[User, Depends(require_admin)],
    service: Annotated[EventService, Depends(get_event_service)],
):
    return service.create(EventData(**payload.model_dump()))


@router.put("/{event_id}", response_model=EventOut)
def update_event(
    event_id: uuid.UUID,
    payload: EventUpdateRequest,
    _admin: Annotated[User, Depends(require_admin)],
    service: Annotated[EventService, Depends(get_event_service)],
):
    values = payload.model_dump(exclude_unset=True)
    if any(value is None for value in values.values()):
        raise ValidationError(
            "Provided fields cannot be null", code="VALIDATION_ERROR"
        )
    return service.update(event_id, EventUpdateData(**values))


@router.delete("/{event_id}", status_code=204)
def delete_event(
    event_id: uuid.UUID,
    _admin: Annotated[User, Depends(require_admin)],
    service: Annotated[EventService, Depends(get_event_service)],
):
    service.delete(event_id)
    return Response(status_code=204)


@router.get("/{event_id}/availability", response_model=AvailabilityOut)
def event_availability(
    event_id: uuid.UUID,
    _user: Annotated[User, Depends(get_current_user)],
    service: Annotated[AvailabilityService, Depends(get_availability_service)],
):
    return service.get(event_id)


@router.post("/{event_id}/add-seats", response_model=EventOut)
def add_seats(
    event_id: uuid.UUID,
    payload: AddSeatsRequest,
    _admin: Annotated[User, Depends(require_admin)],
    service: Annotated[EventService, Depends(get_event_service)],
):
    return service.add_seats(event_id, payload.seats)


def _parse_datetime(value: str | None, field: str):
    if value is None or not value.strip():
        return None
    from datetime import datetime, timezone

    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError as exc:
        raise ValidationError(
            f"'{field}' must be a valid ISO 8601 date/time",
            code="VALIDATION_ERROR",
        ) from exc
    if parsed.tzinfo is None:
        return parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)
