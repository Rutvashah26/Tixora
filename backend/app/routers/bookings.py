"""Booking routes: HTTP declarations only; logic lives in BookingController."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends

from app.controllers.bookings import BookingController
from app.dependencies import get_booking_controller, get_current_user
from app.models import User
from app.schemas import BookingOut, BookingRequest

router = APIRouter(tags=["bookings"])


@router.post("/events/{event_id}/book", status_code=201, response_model=BookingOut)
def book_tickets(
    event_id: uuid.UUID,
    payload: BookingRequest,
    user: Annotated[User, Depends(get_current_user)],
    controller: Annotated[BookingController, Depends(get_booking_controller)],
):
    """Book tickets for an event."""
    return controller.book(user, event_id, payload)


@router.get("/bookings/me", response_model=list[BookingOut])
def my_bookings(
    user: Annotated[User, Depends(get_current_user)],
    controller: Annotated[BookingController, Depends(get_booking_controller)],
):
    """List the current user's bookings."""
    return controller.list_mine(user)


@router.post("/bookings/{booking_id}/cancel", response_model=BookingOut)
def cancel_booking(
    booking_id: uuid.UUID,
    user: Annotated[User, Depends(get_current_user)],
    controller: Annotated[BookingController, Depends(get_booking_controller)],
):
    """Cancel one of the current user's bookings."""
    return controller.cancel(user, booking_id)
