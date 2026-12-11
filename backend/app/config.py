from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application configuration, loaded from environment variables / .env."""

    database_url: str = (
        "postgresql+psycopg://ticket_app:ticket_app_pw@127.0.0.1:5432/ticket_booking"
    )
    test_database_url: str = (
        "postgresql+psycopg://ticket_app:ticket_app_pw@127.0.0.1:5432/ticket_booking_test"
    )

    jwt_secret: str = "dev-only-secret-change-me"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60
    bcrypt_rounds: int = 12

    cors_origins: str = "http://localhost:5173"

    admin_name: str = "Admin"
    admin_email: str = "admin@example.com"
    admin_password: str = "AdminPass123!"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
