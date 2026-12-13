"""Application settings, loaded exclusively from the environment / ``.env``.

No secret has a hardcoded fallback: ``DATABASE_URL`` and ``JWT_SECRET``
are required, and the JWT secret must be a non-placeholder string of at
least 32 characters. Copy ``.env.example`` to ``.env`` and fill in real
values before running the app or the seed. The seeded admin password has
no default either; the seed refuses to create a new admin without one.
"""

from functools import lru_cache

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# Values that must never be accepted as a real JWT secret. The first two
# were former hardcoded fallbacks / example placeholders.
_PLACEHOLDER_SECRETS = {
    "dev-only-secret-change-me",
    "change-me-to-a-long-random-string",
    "replace-with-a-random-secret-at-least-32-characters",
}
# Note: tests/conftest.py injects its own clearly-labelled test-only secret
# via the environment; that path is intentionally not blocked here because
# the test harness, not production config, owns that value.


class Settings(BaseSettings):
    """Application configuration, loaded from environment variables / .env."""

    database_url: str = Field(min_length=1)
    # Only the test harness populates this (via TEST_DATABASE_URL); the
    # running app never connects to it, so it intentionally has no default
    # credential-bearing value.
    test_database_url: str = ""

    jwt_secret: str = Field(min_length=32)
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60
    bcrypt_rounds: int = 12

    cors_origins: str = "http://localhost:5173"

    admin_name: str = "Admin"
    admin_email: str = "admin@example.com"
    # No hardcoded fallback: the seed requires ADMIN_PASSWORD in env/.env
    # (see app.seed). Empty is accepted here so importing the app does not
    # depend on a seed-only credential.
    admin_password: str = ""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    @field_validator("jwt_secret")
    @classmethod
    def jwt_secret_must_be_real(cls, value: str) -> str:
        """Reject placeholder/development secrets (startup fails loudly)."""
        if value.strip().lower() in _PLACEHOLDER_SECRETS:
            raise ValueError(
                "JWT_SECRET must be set to a real random secret "
                "(see .env.example); placeholder values are not accepted"
            )
        return value

    @field_validator("database_url")
    @classmethod
    def database_url_must_not_be_placeholder(cls, value: str) -> str:
        """Reject .env.example placeholders such as ``<db-password>``."""
        if "<" in value or "replace-with" in value.lower():
            raise ValueError(
                "DATABASE_URL must be set to a real connection string "
                "(see .env.example); placeholder values are not accepted"
            )
        return value

    @field_validator("admin_password")
    @classmethod
    def admin_password_must_not_be_placeholder(cls, value: str) -> str:
        """Reject .env.example placeholders (empty stays empty; see seed)."""
        if value and ("<" in value or "replace-with" in value.lower()):
            raise ValueError(
                "ADMIN_PASSWORD must be set to a real password "
                "(see .env.example); placeholder values are not accepted"
            )
        return value

    @property
    def cors_origin_list(self) -> list[str]:
        """CORS origins as a list, split from the comma-separated setting."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    """Return the process-wide settings singleton."""
    return Settings()
