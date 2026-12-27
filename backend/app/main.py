"""The web application."""

from fastapi import FastAPI

# Everything lives under /api, because the frontend passes only /api/* on to us.
app = FastAPI(
    title="Atlas Daily",
    docs_url="/api/docs",
    openapi_url="/api/openapi.json",
    redoc_url=None,
)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
