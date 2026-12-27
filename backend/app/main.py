"""The web application."""

from collections.abc import Sequence
from typing import Annotated

from fastapi import Depends, FastAPI, Response
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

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
    flag: str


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
    return session.scalars(select(Place).order_by(Place.name)).all()
