"""The web application."""

from collections.abc import Awaitable, Callable
from typing import Any

from fastapi import FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from sqlalchemy import select
from starlette.exceptions import HTTPException

from app import accounts, admin, daily, history, leaderboard, limits, players, quizzes
from app.config import settings
from app.db import DbSession
from app.languages import ChosenLanguage, known_language, translate
from app.models import Place, PlaceName

# Everything lives under /api, because the frontend passes only /api/* on to us.
app = FastAPI(
    title="Atlas Daily",
    docs_url="/api/docs" if settings.api_docs else None,
    openapi_url="/api/openapi.json" if settings.api_docs else None,
    redoc_url=None,
)

app.include_router(accounts.router)
app.include_router(daily.overview_router)
app.include_router(daily.router)
app.include_router(leaderboard.router)
app.include_router(history.router)
app.include_router(quizzes.router)
app.include_router(players.router)
app.include_router(admin.router)
app.add_middleware(limits.SmallRequests, most=10_000)


def explain(
    request: Request, status: int, detail: Any, headers: Any = None
) -> JSONResponse:
    """Say what went wrong, in the language of the page.

    All the messages go through here, so the code that raises them doesn't have to
    know about languages.
    """
    language = known_language(request.query_params.get("lang"))
    return JSONResponse({"detail": translate(language, detail)}, status, headers)


@app.exception_handler(HTTPException)
async def explain_problem(request: Request, error: HTTPException) -> Response:
    return explain(request, error.status_code, error.detail, error.headers)


@app.exception_handler(RequestValidationError)
async def explain_invalid(request: Request, error: RequestValidationError) -> Response:
    """The standard answer repeats what was sent, which can be a password."""
    return explain(request, 422, "Some fields are missing or not valid.")


def visitor(request: Request) -> str:
    """The visitor's address, as the host passes it on.

    Someone who tries can fake it, so this only stops simple floods. Limits that matter
    for security must not depend on it.
    """
    forwarded = request.headers.get("X-Forwarded-For", "").split(",")[0].strip()
    return forwarded[:45] or (request.client.host if request.client else "")


@app.middleware("http")
async def limit_requests(
    request: Request, call_next: Callable[[Request], Awaitable[Response]]
) -> Response:
    # The host checks our health all the time and must always get an answer.
    checked = request.url.path != "/api/health"
    if checked and (wait := limits.requests.use(visitor(request))):
        text = "Too many requests. Try again in a moment."
        return explain(request, 429, text, {"Retry-After": str(wait)})
    return await call_next(request)


# The last one added runs first, so this also covers the answers of the one above.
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
    """A place, with its words in one language. The database id stays private."""

    code: str
    name: str
    category: str
    region: str
    subregion: str
    capitals: list[str]
    ask_capital: bool
    flag: str
    ask_flag: bool
    shape: str | None
    population: int | None
    population_year: int | None
    area: float | None
    name_shortcuts: list[str]
    capital_shortcuts: list[str]


@app.get("/api/health")
def health() -> dict[str, str]:
    # No database here: the host calls this often, which would stop the free
    # database from sleeping and use up its monthly allowance.
    return {"status": "ok"}


@app.get("/api/places")
def list_places(
    session: DbSession, response: Response, language: ChosenLanguage
) -> list[PlaceOut]:
    # The list only changes when we publish a new version, so browsers may keep it
    # for an hour. Each language has its own address, so they aren't mixed up.
    response.headers["Cache-Control"] = "public, max-age=3600"
    query = select(Place, PlaceName).join(PlaceName)
    query = query.where(PlaceName.language == language).order_by(PlaceName.name)
    return [
        PlaceOut(
            code=place.code,
            name=words.name,
            category=place.category,
            region=place.region,
            subregion=place.subregion,
            capitals=words.capitals,
            ask_capital=words.ask_capital,
            flag=place.flag,
            ask_flag=place.ask_flag,
            shape=place.shape,
            population=place.population,
            population_year=place.population_year,
            area=place.area,
            name_shortcuts=words.name_shortcuts,
            capital_shortcuts=words.capital_shortcuts,
        )
        for place, words in session.execute(query)
    ]
