"""Event routes: HTTP declarations only; logic lives in EventController.

Query-parameter parsing/validation for search and availability is handled
by the controller, keeping this module a pure route table.
"""

import uuid
from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response

from app.controllers.events import EventController
from app.dependencies import (
    get_current_user,
    get_event_controller,
    require_admin,
)
from app.models import EventCategory, User
from app.schemas import (
    AddSeatsRequest,
    AvailabilityOut,
    EventCreateRequest,
    EventOut,
    EventUpdateRequest,
)

router = APIRouter(prefix="/events", tags=["events"])


@router.get("", response_model=list[EventOut])
def list_upcoming_events(
    _user: Annotated[User, Depends(get_current_user)],
    controller: Annotated[EventController, Depends(get_event_controller)],
):
    """List upcoming events."""
    return controller.list_upcoming()


@router.get("/search", response_model=list[EventOut])
def search_events(
    _user: Annotated[User, Depends(get_current_user)],
    controller: Annotated[EventController, Depends(get_event_controller)],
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
    """Search events by free text, category, date range and price range."""
    return controller.search(
        q=q,
        name=name,
        venue=venue,
        category=category,
        date_from=date_from,
        date_to=date_to,
        min_price=min_price,
        max_price=max_price,
    )


@router.post("", status_code=201, response_model=EventOut)
def create_event(
    payload: EventCreateRequest,
    _admin: Annotated[User, Depends(require_admin)],
    controller: Annotated[EventController, Depends(get_event_controller)],
):
    """Create an event (admin only)."""
    return controller.create(payload)


@router.put("/{event_id}", response_model=EventOut)
def update_event(
    event_id: uuid.UUID,
    payload: EventUpdateRequest,
    _admin: Annotated[User, Depends(require_admin)],
    controller: Annotated[EventController, Depends(get_event_controller)],
):
    """Update an event (admin only)."""
    return controller.update(event_id, payload)


@router.delete("/{event_id}", status_code=204)
def delete_event(
    event_id: uuid.UUID,
    _admin: Annotated[User, Depends(require_admin)],
    controller: Annotated[EventController, Depends(get_event_controller)],
):
    """Delete an event (admin only)."""
    controller.delete(event_id)
    return Response(status_code=204)


@router.get("/{event_id}/availability", response_model=AvailabilityOut)
def event_availability(
    event_id: uuid.UUID,
    _user: Annotated[User, Depends(get_current_user)],
    controller: Annotated[EventController, Depends(get_event_controller)],
):
    """Return live availability (seats/zones/stands/slots/shows) for an event."""
    return controller.availability(event_id)


@router.post("/{event_id}/add-seats", response_model=EventOut)
def add_seats(
    event_id: uuid.UUID,
    payload: AddSeatsRequest,
    _admin: Annotated[User, Depends(require_admin)],
    controller: Annotated[EventController, Depends(get_event_controller)],
):
    """Add seats to an event's inventory (admin only)."""
    return controller.add_seats(event_id, payload)
