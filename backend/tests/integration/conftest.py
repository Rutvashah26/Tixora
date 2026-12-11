import pytest
from sqlalchemy import text


@pytest.fixture(autouse=True)
def clean_database(engine):
    """Every integration test starts from an empty, migrated database."""
    with engine.begin() as conn:
        conn.execute(
            text("TRUNCATE TABLE bookings, events, users RESTART IDENTITY CASCADE")
        )
    yield
