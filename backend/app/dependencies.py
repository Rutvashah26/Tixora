import uuid
from typing import Annotated

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.clock import Clock, SystemClock
from app.config import get_settings
from app.controllers.auth import AuthController
from app.controllers.bookings import BookingController
from app.controllers.events import EventController
from app.db import SessionLocal
from app.errors import AuthenticationError, ForbiddenError
from app.models import User, UserRole
from app.repositories.bookings import BookingRepository
from app.repositories.events import EventRepository
from app.repositories.users import UserRepository
from app.security import PasswordHasher, TokenIssuer
from app.services.auth import AuthService
from app.services.availability import AvailabilityService
from app.services.bookings import BookingService
from app.services.events import EventService

bearer_scheme = HTTPBearer(auto_error=False)


def get_db():
    db: Session = SessionLocal()
    try:
        yield db
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def get_clock() -> Clock:
    return SystemClock()


def get_password_hasher() -> PasswordHasher:
    return PasswordHasher(rounds=get_settings().bcrypt_rounds)


def get_token_issuer(clock: Annotated[Clock, Depends(get_clock)]) -> TokenIssuer:
    settings = get_settings()
    return TokenIssuer(
        secret=settings.jwt_secret,
        algorithm=settings.jwt_algorithm,
        ttl_minutes=settings.access_token_expire_minutes,
        clock=clock,
    )


def get_auth_service(
    db: Annotated[Session, Depends(get_db)],
    hasher: Annotated[PasswordHasher, Depends(get_password_hasher)],
    tokens: Annotated[TokenIssuer, Depends(get_token_issuer)],
) -> AuthService:
    return AuthService(UserRepository(db), hasher, tokens)


def get_event_service(
    db: Annotated[Session, Depends(get_db)],
    clock: Annotated[Clock, Depends(get_clock)],
) -> EventService:
    return EventService(EventRepository(db), clock)


def get_booking_service(
    db: Annotated[Session, Depends(get_db)],
    clock: Annotated[Clock, Depends(get_clock)],
) -> BookingService:
    return BookingService(BookingRepository(db), EventRepository(db), clock)


def get_availability_service(
    db: Annotated[Session, Depends(get_db)],
    clock: Annotated[Clock, Depends(get_clock)],
) -> AvailabilityService:
    return AvailabilityService(EventRepository(db), BookingRepository(db), clock)


def get_auth_controller(
    service: Annotated[AuthService, Depends(get_auth_service)],
) -> AuthController:
    """Build the auth controller around the request-scoped auth service."""
    return AuthController(service)


def get_event_controller(
    event_service: Annotated[EventService, Depends(get_event_service)],
    availability_service: Annotated[
        AvailabilityService, Depends(get_availability_service)
    ],
) -> EventController:
    """Build the event controller (catalogue + availability read model)."""
    return EventController(event_service, availability_service)


def get_booking_controller(
    service: Annotated[BookingService, Depends(get_booking_service)],
) -> BookingController:
    """Build the booking controller around the request-scoped service."""
    return BookingController(service)


def get_current_user(
    credentials: Annotated[
        HTTPAuthorizationCredentials | None, Depends(bearer_scheme)
    ],
    service: Annotated[AuthService, Depends(get_auth_service)],
    tokens: Annotated[TokenIssuer, Depends(get_token_issuer)],
) -> User:
    """Resolve the bearer token to a user via the auth service (no DB here)."""
    if credentials is None or not credentials.credentials:
        raise AuthenticationError(
            "Authentication required", code="UNAUTHORIZED"
        )

    payload = tokens.decode(credentials.credentials)
    try:
        user_id = uuid.UUID(str(payload.get("sub")))
    except (TypeError, ValueError) as exc:
        raise AuthenticationError(
            "Invalid authentication token", code="UNAUTHORIZED"
        ) from exc

    user = service.get_by_id(user_id)
    if user is None:
        raise AuthenticationError(
            "Invalid authentication token", code="UNAUTHORIZED"
        )
    return user


def require_admin(
    user: Annotated[User, Depends(get_current_user)],
) -> User:
    if user.role != UserRole.admin:
        raise ForbiddenError("Admin access required", code="FORBIDDEN")
    return user
