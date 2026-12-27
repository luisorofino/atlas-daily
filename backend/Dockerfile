FROM python:3.14-slim AS base
COPY --from=ghcr.io/astral-sh/uv:0.14.0 /uv /bin/uv
# The virtual environment lives outside /app, so mounting the source doesn't hide it.
ENV UV_PROJECT_ENVIRONMENT=/opt/venv \
    UV_PYTHON_DOWNLOADS=never \
    UV_COMPILE_BYTECODE=1 \
    PATH=/opt/venv/bin:$PATH
WORKDIR /app
# Dependencies first: this layer is rebuilt only when they change.
COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev
# uid 1000 matches the laptop user, so files created in mounted folders are yours.
RUN useradd --create-home --uid 1000 app

# For Docker Compose: adds the test tools. The source is mounted, not copied.
FROM base AS dev
RUN uv sync --locked
USER app
CMD ["./start.sh", "--reload"]

# For hosting. Last stage, so it is what a plain `docker build` produces.
FROM base AS prod
COPY . .
USER app
CMD ["./start.sh"]
