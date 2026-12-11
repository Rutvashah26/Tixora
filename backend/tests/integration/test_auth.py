"""Integration tests for /api/auth endpoints."""

import json
from datetime import datetime, timedelta, timezone

import jwt
import pytest

from app.config import get_settings
from tests.conftest import DEFAULT_PASSWORD, assert_error


def test_register_creates_user_and_returns_safe_profile(register):
    response = register()

    assert response.status_code == 201
    body = response.json()
    assert body["name"] == "Ada Lovelace"
    assert body["email"] == "ada@example.com"
    assert body["role"] == "user"
    assert "id" in body and "createdAt" in body
    assert "password" not in json.dumps(body).lower()
    assert "hash" not in json.dumps(body).lower()


def test_register_rejects_duplicate_email_regardless_of_case(register):
    register()

    response = register(email="ADA@EXAMPLE.COM")

    assert_error(response, 409, "EMAIL_ALREADY_EXISTS")


@pytest.mark.parametrize(
    "payload",
    [
        {"name": "Ada", "email": "not-an-email", "password": DEFAULT_PASSWORD},
        {"name": "Ada", "email": "ada@example.com", "password": "short"},
        {"name": "", "email": "ada@example.com", "password": DEFAULT_PASSWORD},
        {"email": "ada@example.com", "password": DEFAULT_PASSWORD},
        {"name": "Ada", "email": "ada@example.com"},
    ],
)
def test_register_rejects_invalid_input(client, payload):
    response = client.post("/api/auth/register", json=payload)

    assert_error(response, 400, "VALIDATION_ERROR")


def test_registration_cannot_self_assign_admin(client):
    response = client.post(
        "/api/auth/register",
        json={
            "name": "Mallory",
            "email": "mallory@example.com",
            "password": DEFAULT_PASSWORD,
            "role": "admin",
        },
    )

    assert response.status_code == 201
    assert response.json()["role"] == "user"


def test_login_returns_token_and_profile(register, client):
    register()

    response = client.post(
        "/api/auth/login",
        json={"email": "ada@example.com", "password": DEFAULT_PASSWORD},
    )

    assert response.status_code == 200
    body = response.json()
    assert isinstance(body["token"], str) and body["token"]
    assert body["user"]["email"] == "ada@example.com"
    assert body["user"]["role"] == "user"


def test_login_is_case_insensitive_on_email(register, client):
    register()

    response = client.post(
        "/api/auth/login",
        json={"email": "ADA@Example.COM", "password": DEFAULT_PASSWORD},
    )

    assert response.status_code == 200


@pytest.mark.parametrize(
    ("email", "password"),
    [("ada@example.com", "WrongPass123!"), ("nobody@example.com", DEFAULT_PASSWORD)],
)
def test_login_failure_is_generic(register, client, email, password):
    register()

    response = client.post("/api/auth/login", json={"email": email, "password": password})

    assert_error(response, 401, "INVALID_CREDENTIALS")
    assert response.json()["error"]["message"] == "Invalid email or password"


def test_protected_endpoint_requires_token(client):
    response = client.get("/api/events")

    assert_error(response, 401, "UNAUTHORIZED")


def test_protected_endpoint_rejects_garbage_token(client):
    response = client.get("/api/events", headers={"Authorization": "Bearer nope"})

    assert_error(response, 401, "UNAUTHORIZED")


def test_protected_endpoint_rejects_expired_token(register, client):
    register()
    login_response = client.post(
        "/api/auth/login",
        json={"email": "ada@example.com", "password": DEFAULT_PASSWORD},
    )
    user_id = login_response.json()["user"]["id"]

    settings = get_settings()
    expired = jwt.encode(
        {
            "sub": user_id,
            "role": "user",
            "iat": datetime.now(timezone.utc) - timedelta(hours=2),
            "exp": datetime.now(timezone.utc) - timedelta(hours=1),
        },
        settings.jwt_secret,
        algorithm=settings.jwt_algorithm,
    )

    response = client.get("/api/events", headers={"Authorization": f"Bearer {expired}"})

    assert_error(response, 401, "UNAUTHORIZED")


def test_user_token_cannot_reach_admin_endpoint(client, user_headers):
    headers = user_headers()

    response = client.post(
        "/api/events",
        headers=headers,
        json={
            "code": "EVT-1",
            "name": "Nope",
            "venue": "Somewhere",
            "category": "concert",
            "dateTime": "2030-02-01T12:00:00Z",
            "ticketPrice": 10,
            "seatsAvailable": 10,
        },
    )

    assert_error(response, 403, "FORBIDDEN")
