"""Shared pytest fixtures.

Integration tests run against a *real* PostgreSQL database (TEST_DATABASE_URL),
which is truncated before every test. The application clock is frozen so date
rules are deterministic.
"""

import os

TEST_DATABASE_URL = os.environ.get(
    "TEST_DATABASE_URL",
    "postgresql+psycopg://ticket_app:ticket_app_pw@127.0.0.1:5432/ticket_booking_test",
)
# The app engine must point at the test database while the suite runs.
os.environ["DATABASE_URL"] = TEST_DATABASE_URL
os.environ["TEST_DATABASE_URL"] = TEST_DATABASE_URL
os.environ.setdefault("JWT_SECRET", "test-secret-not-for-production-but-long-enough")
os.environ["BCRYPT_ROUNDS"] = "4"

from datetime import datetime, timedelta, timezone  # noqa: E402

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import create_engine, select  # noqa: E402
from sqlalchemy.orm import Session, sessionmaker  # noqa: E402

from app.clock import FrozenClock  # noqa: E402
from app.db import Base  # noqa: E402
from app.dependencies import get_clock, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.models import User, UserRole  # noqa: E402
from app.security import PasswordHasher  # noqa: E402

TEST_NOW = datetime(2030, 1, 1, 12, 0, tzinfo=timezone.utc)
DEFAULT_PASSWORD = "Secret123!"


@pytest.fixture(scope="session")
def engine():
    eng = create_engine(TEST_DATABASE_URL, pool_pre_ping=True)
    Base.metadata.drop_all(eng)
    Base.metadata.create_all(eng)
    yield eng
    eng.dispose()


@pytest.fixture
def clock():
    return FrozenClock(TEST_NOW)


@pytest.fixture
def session_factory(engine):
    return sessionmaker(bind=engine, expire_on_commit=False, autoflush=False)


@pytest.fixture
def client(engine, clock):
    testing_session = sessionmaker(bind=engine, expire_on_commit=False)

    def override_get_db():
        db = testing_session()
        try:
            yield db
            db.commit()
        except Exception:
            db.rollback()
            raise
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_clock] = lambda: clock
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture
def register(client):
    def _register(name="Ada Lovelace", email="ada@example.com", password=DEFAULT_PASSWORD):
        return client.post(
            "/api/auth/register",
            json={"name": name, "email": email, "password": password},
        )

    return _register


@pytest.fixture
def login(client):
    def _login(email="ada@example.com", password=DEFAULT_PASSWORD):
        response = client.post(
            "/api/auth/login",
            json={"email": email, "password": password},
        )
        assert response.status_code == 200, response.text
        return response.json()["token"]

    return _login


@pytest.fixture
def auth_headers(login):
    def _headers(email="ada@example.com", password=DEFAULT_PASSWORD):
        return {"Authorization": f"Bearer {login(email, password)}"}

    return _headers


@pytest.fixture
def user_headers(register, auth_headers):
    def _user_headers(email="ada@example.com", name="Ada Lovelace"):
        register(name=name, email=email)
        return auth_headers(email)

    return _user_headers


@pytest.fixture
def create_admin(engine):
    def _create_admin(
        email="admin@example.com",
        password="AdminPass123!",
        name="Admin",
        role=UserRole.admin,
    ):
        hasher = PasswordHasher(rounds=4)
        with Session(engine) as session:
            existing = session.scalar(select(User).where(User.email == email.lower()))
            if existing is not None:
                existing.name = name
                existing.password_hash = hasher.hash(password)
                existing.role = role
            else:
                session.add(
                    User(
                        name=name,
                        email=email.lower(),
                        password_hash=hasher.hash(password),
                        role=role,
                    )
                )
            session.commit()
        return email

    return _create_admin


@pytest.fixture
def admin_headers(create_admin, auth_headers):
    def _admin_headers(email="admin@example.com", password="AdminPass123!"):
        create_admin(email=email, password=password)
        return auth_headers(email, password)

    return _admin_headers


@pytest.fixture
def create_event(client):
    def _create_event(headers, **overrides):
        payload = {
            "code": "EVT-001",
            "name": "Rock Night",
            "venue": "Grand Arena",
            "category": "concert",
            "dateTime": (TEST_NOW + timedelta(days=7)).isoformat(),
            "ticketPrice": 50.0,
            "seatsAvailable": 100,
        }
        payload.update(overrides)
        response = client.post("/api/events", json=payload, headers=headers)
        assert response.status_code == 201, response.text
        return response.json()

    return _create_event


def assert_error(response, status_code, code):
    assert response.status_code == status_code, response.text
    body = response.json()
    assert set(body) == {"error"}
    assert body["error"]["code"] == code
    assert body["error"]["message"]
