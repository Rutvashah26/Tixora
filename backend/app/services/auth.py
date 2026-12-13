import uuid
from dataclasses import dataclass

from app.errors import AuthenticationError, ConflictError
from app.models import User, UserRole
from app.repositories.base import DuplicateRecordError, UserRepositoryProtocol
from app.security import PasswordHasher, TokenIssuer


@dataclass(frozen=True)
class AuthResult:
    """Successful-authentication payload handed to the controller layer."""

    token: str
    user: User


class AuthService:
    """Registration and login rules; talks only to ``UserRepositoryProtocol``."""

    def __init__(
        self,
        users: UserRepositoryProtocol,
        hasher: PasswordHasher,
        tokens: TokenIssuer,
    ):
        self.users = users
        self.hasher = hasher
        self.tokens = tokens

    def register(self, name: str, email: str, password: str) -> User:
        normalised_email = email.strip().lower()
        if self.users.get_by_email(normalised_email) is not None:
            raise ConflictError(
                f"An account with email {normalised_email} already exists",
                code="EMAIL_ALREADY_EXISTS",
            )

        user = User(
            name=name.strip(),
            email=normalised_email,
            password_hash=self.hasher.hash(password),
            role=UserRole.user,
        )
        try:
            return self.users.add(user)
        except DuplicateRecordError as exc:  # concurrent registration, same email
            raise ConflictError(
                f"An account with email {normalised_email} already exists",
                code="EMAIL_ALREADY_EXISTS",
            ) from exc

    def get_by_id(self, user_id: uuid.UUID) -> User | None:
        """Look up a user by id (used to resolve an auth token to a user)."""
        return self.users.get_by_id(user_id)

    def login(self, email: str, password: str) -> AuthResult:
        user = self.users.get_by_email(email.strip().lower())
        if user is None or not self.hasher.verify(password, user.password_hash):
            raise AuthenticationError(
                "Invalid email or password", code="INVALID_CREDENTIALS"
            )
        return AuthResult(token=self.tokens.issue(user), user=user)
