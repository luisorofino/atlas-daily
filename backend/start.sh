#!/bin/sh
# Bring the database and its data up to date, then start the server.
# Extra arguments go to uvicorn, e.g. --reload on the laptop.
set -e
alembic upgrade head
python -m app.load_places
# exec replaces this shell, so stop signals reach uvicorn.
exec uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}" "$@"
