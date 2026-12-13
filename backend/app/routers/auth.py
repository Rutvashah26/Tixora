"""Auth routes: HTTP declarations only; logic lives in AuthController."""

from typing import Annotated

from fastapi import APIRouter, Depends

from app.controllers.auth import AuthController
from app.dependencies import get_auth_controller
from app.schemas import AuthResponse, LoginRequest, RegisterRequest, UserOut

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", status_code=201, response_model=UserOut)
def register(
    payload: RegisterRequest,
    controller: Annotated[AuthController, Depends(get_auth_controller)],
):
    """Register a new user account."""
    return controller.register(payload)


@router.post("/login", response_model=AuthResponse)
def login(
    payload: LoginRequest,
    controller: Annotated[AuthController, Depends(get_auth_controller)],
):
    """Log in and return an access token with the user profile."""
    return controller.login(payload)
