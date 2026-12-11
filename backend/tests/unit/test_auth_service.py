"""Unit tests for AuthService (fake repositories, frozen clock)."""

from datetime import datetime, timezone

import pytest

from app.clock import FrozenClock
from app.errors import AuthenticationError, ConflictError
from app.models import UserRole
from app.security import PasswordHasher, TokenIssuer
from app.services.auth import AuthService
from tests.unit.fakes import FakeUserRepository

NOW = datetime(2030, 1, 1, 12, 0, tzinfo=timezone.utc)


def build_service():
    users = FakeUserRepository()
    hasher = PasswordHasher(rounds=4)
    tokens = TokenIssuer(
        secret="unit-test-secret-that-is-long-enough-for-hs256",
        algorithm="HS256",
        ttl_minutes=60,
        clock=FrozenClock(NOW),
    )
    return AuthService(users, hasher, tokens), users, hasher, tokens


def test_register_normalises_email_and_defaults_to_user_role():
    service, users, _, _ = build_service()

    user = service.register(" Ada Lovelace ", "ADA@Example.com", "Secret123!")

    assert user.email == "ada@example.com"
    assert user.name == "Ada Lovelace"
    assert user.role == UserRole.user
    assert user.password_hash != "Secret123!"
    assert user.password_hash.startswith("$2")
    assert users.get_by_email("ada@example.com") is user


def test_register_stores_a_unique_salted_hash_each_time():
    service, _, hasher, _ = build_service()

    first = service.register("Ada", "ada@example.com", "Secret123!")
    second = service.register("Grace", "grace@example.com", "Secret123!")

    assert first.password_hash != second.password_hash
    assert hasher.verify("Secret123!", first.password_hash)


def test_register_rejects_duplicate_email_case_insensitively():
    service, _, _, _ = build_service()
    service.register("Ada", "ada@example.com", "Secret123!")

    with pytest.raises(ConflictError) as excinfo:
        service.register("Ada Again", "ADA@EXAMPLE.COM", "Secret123!")

    assert excinfo.value.code == "EMAIL_ALREADY_EXISTS"


def test_login_returns_token_with_user_id_and_role():
    service, _, _, tokens = build_service()
    user = service.register("Ada", "ada@example.com", "Secret123!")

    result = service.login("ADA@example.com", "Secret123!")

    assert result.user is user
    payload = tokens.decode(result.token)
    assert payload["sub"] == str(user.id)
    assert payload["role"] == "user"


def test_login_rejects_wrong_password_with_generic_error():
    service, _, _, _ = build_service()
    service.register("Ada", "ada@example.com", "Secret123!")

    with pytest.raises(AuthenticationError) as excinfo:
        service.login("ada@example.com", "WrongPass123!")

    assert excinfo.value.code == "INVALID_CREDENTIALS"
    assert excinfo.value.message == "Invalid email or password"


def test_login_rejects_unknown_email_with_same_generic_error():
    service, _, _, _ = build_service()
    service.register("Ada", "ada@example.com", "Secret123!")

    with pytest.raises(AuthenticationError) as excinfo:
        service.login("nobody@example.com", "Secret123!")

    assert excinfo.value.code == "INVALID_CREDENTIALS"
    assert excinfo.value.message == "Invalid email or password"


def test_login_rejects_user_with_broken_hash_instead_of_crashing():
    service, users, _, _ = build_service()
    user = service.register("Ada", "ada@example.com", "Secret123!")
    user.password_hash = "not-a-bcrypt-hash"

    with pytest.raises(AuthenticationError):
        service.login("ada@example.com", "Secret123!")
