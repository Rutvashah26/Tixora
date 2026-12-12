import uuid
from typing import Annotated

from fastapi import APIRouter, Depends

from app.dependencies import get_booking_service, get_current_user
from app.models import User
from app.schemas import BookingOut, BookingRequest
from app.services.bookings import BookingService

router = APIRouter(tags=["bookings"])


@router.post("/events/{event_id}/book", status_code=201, response_model=BookingOut)
def book_tickets(
    event_id: uuid.UUID,
    payload: BookingRequest,
    user: Annotated[User, Depends(get_current_user)],
    service: Annotated[BookingService, Depends(get_booking_service)],
):
    return service.book(user, event_id, payload.tickets, payload.metadata)


@router.get("/bookings/me", response_model=list[BookingOut])
def my_bookings(
    user: Annotated[User, Depends(get_current_user)],
    service: Annotated[BookingService, Depends(get_booking_service)],
):
    return service.list_mine(user)


@router.post("/bookings/{booking_id}/cancel", response_model=BookingOut)
def cancel_booking(
    booking_id: uuid.UUID,
    user: Annotated[User, Depends(get_current_user)],
    service: Annotated[BookingService, Depends(get_booking_service)],
):
    return service.cancel(user, booking_id)
