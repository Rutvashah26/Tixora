from dataclasses import dataclass

from sqlalchemy.exc import IntegrityError

from app.errors import AuthenticationError, ConflictError
from app.models import User, UserRole
from app.repositories.base import UserRepositoryProtocol
from app.security import PasswordHasher, TokenIssuer


@dataclass(frozen=True)
class AuthResult:
    token: str
    user: User


class AuthService:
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
        except IntegrityError as exc:  # concurrent registration with the same email
            raise ConflictError(
                f"An account with email {normalised_email} already exists",
                code="EMAIL_ALREADY_EXISTS",
            ) from exc

    def login(self, email: str, password: str) -> AuthResult:
        user = self.users.get_by_email(email.strip().lower())
        if user is None or not self.hasher.verify(password, user.password_hash):
            raise AuthenticationError(
                "Invalid email or password", code="INVALID_CREDENTIALS"
            )
        return AuthResult(token=self.tokens.issue(user), user=user)
