"""The web application."""

from collections.abc import Sequence
from typing import Annotated

from fastapi import Depends, FastAPI, Response
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.db import get_session
from app.models import Place

# Everything lives under /api, because the frontend passes only /api/* on to us.
app = FastAPI(
    title="Atlas Daily",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
    redoc_url=None,
)

DbSession = Annotated[Session, Depends(get_session)]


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
