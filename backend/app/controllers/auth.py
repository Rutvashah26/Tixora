"""Authentication controller: translates auth requests into service calls."""

from app.schemas import (
    AuthResponse,
    LoginRequest,
    RegisterRequest,
    UserOut,
)
from app.services.auth import AuthService


class AuthController:
    """Thin HTTP translation layer over ``AuthService`` (no DB access)."""

    def __init__(self, auth_service: AuthService):
        self.auth_service = auth_service

    def register(self, payload: RegisterRequest) -> UserOut:
        """Register a user and return its public profile."""
        user = self.auth_service.register(
            payload.name, payload.email, payload.password
        )
        return UserOut.model_validate(user)

    def login(self, payload: LoginRequest) -> AuthResponse:
        """Log a user in and return the token plus public profile."""
        result = self.auth_service.login(payload.email, payload.password)
        return AuthResponse(
            token=result.token,
            user=UserOut.model_validate(result.user),
        )
