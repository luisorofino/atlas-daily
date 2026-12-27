"""The web application."""

from collections.abc import Awaitable, Callable, Sequence
from typing import Annotated

from fastapi import Depends, FastAPI, Request, Response
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.config import settings
from app.db import get_session
from app.models import Place

# Everything lives under /api, because the frontend passes only /api/* on to us.
app = FastAPI(
    title="Atlas Daily",
    docs_url="/api/docs" if settings.api_docs else None,
    openapi_url="/api/openapi.json" if settings.api_docs else None,
    redoc_url=None,
)

DbSession = Annotated[Session, Depends(get_session)]


@app.middleware("http")
async def protect(
    request: Request, call_next: Callable[[Request], Awaitable[Response]]
) -> Response:
    """Add safe defaults to every answer. The pages have their own in render.yaml."""
    response = await call_next(request)
    # Take the answer for what it says it is, never for a page or a script.
    response.headers["X-Content-Type-Options"] = "nosniff"
    if not settings.api_docs:  # that page needs to load scripts
        response.headers["Content-Security-Policy"] = (
            "default-src 'none'; frame-ancestors 'none'"
        )
    # Nothing is kept by the browser or on the way, unless the endpoint allows it.
    response.headers.setdefault("Cache-Control", "no-store")
    return response


class PlaceOut(BaseModel):
    """What the browser gets for each place. The database id stays private."""

    code: str
    name: str
    category: str
    region: str
    subregion: str
    capitals: list[str]
    ask_capital: bool
    flag: str
    ask_flag: bool
    name_shortcuts: list[str]
    capital_shortcuts: list[str]


@app.get("/api/health")
def health() -> dict[str, str]:
    # No database here: the host calls this often, which would stop the free
    # database from sleeping and use up its monthly allowance.
    return {"status": "ok"}


@app.get("/api/places", response_model=list[PlaceOut])
def list_places(session: DbSession, response: Response) -> Sequence[Place]:
    # The list only changes when we publish a new version, so browsers may keep it
    # for an hour.
    response.headers["Cache-Control"] = "public, max-age=3600"
    # selectinload fetches all the capitals in one extra query. Without it there
    # would be one more query for every place.
    query = select(Place).options(selectinload(Place.capital_rows))
    return session.scalars(query.order_by(Place.name)).all()
