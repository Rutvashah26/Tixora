from datetime import timedelta

import bcrypt
import jwt

from app.clock import Clock
from app.errors import AuthenticationError
from app.models import User


class PasswordHasher:
    def __init__(self, rounds: int = 12):
        self.rounds = rounds

    def hash(self, password: str) -> str:
        hashed = bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt(rounds=self.rounds))
        return hashed.decode("utf-8")

    def verify(self, password: str, password_hash: str) -> bool:
        try:
            return bcrypt.checkpw(
                password.encode("utf-8"), password_hash.encode("utf-8")
            )
        except (ValueError, TypeError):
            return False


class TokenIssuer:
    def __init__(
        self,
        secret: str,
        algorithm: str,
        ttl_minutes: int,
        clock: Clock,
    ):
        self.secret = secret
        self.algorithm = algorithm
        self.ttl_minutes = ttl_minutes
        self.clock = clock

    def issue(self, user: User) -> str:
        now = self.clock.now()
        payload = {
            "sub": str(user.id),
            "role": user.role.value if hasattr(user.role, "value") else str(user.role),
            "iat": now,
            "exp": now + timedelta(minutes=self.ttl_minutes),
        }
        return jwt.encode(payload, self.secret, algorithm=self.algorithm)

    def decode(self, token: str) -> dict:
        try:
            return jwt.decode(
                token,
                self.secret,
                algorithms=[self.algorithm],
                options={"require": ["sub", "exp"], "verify_iat": False},
            )
        except jwt.PyJWTError as exc:
            raise AuthenticationError(
                "Invalid or expired authentication token", code="UNAUTHORIZED"
            ) from exc
