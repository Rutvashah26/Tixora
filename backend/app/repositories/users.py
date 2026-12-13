import uuid

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import User
from app.repositories.base import DuplicateRecordError


class UserRepository:
    """SQLAlchemy-backed user persistence (the only user DB access)."""

    def __init__(self, session: Session):
        self.session = session

    def get_by_email(self, email: str) -> User | None:
        """Return the user with this email, if any."""
        return self.session.scalar(select(User).where(User.email == email))

    def get_by_id(self, user_id: uuid.UUID) -> User | None:
        """Return the user with this id, if any."""
        return self.session.get(User, user_id)

    def add(self, user: User) -> User:
        """Persist a new user, translating uniqueness violations."""
        self.session.add(user)
        try:
            self.session.flush()
        except IntegrityError as exc:
            raise DuplicateRecordError(str(exc)) from exc
        return user
