"""Controller layer: HTTP-facing translation between routers and services.

Layering (outer to inner): routers -> controllers -> services ->
repositories -> database. Routers only declare routes and dependencies;
controllers translate request schemas/query strings into service calls and
service results into response schemas. Controllers hold no session/DB
access.
"""

from app.controllers.auth import AuthController
from app.controllers.bookings import BookingController
from app.controllers.events import EventController

__all__ = ["AuthController", "BookingController", "EventController"]
