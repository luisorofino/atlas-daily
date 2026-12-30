"""Set up the database user the running app connects with, and print its address.

Migrations need a user that may change tables. The app doesn't, so it gets its own,
which may only do what is listed below. If someone finds a hole in the app, they
can't delete tables or change the list of places through it.

start.sh runs this at every start, after the migrations.
"""

import hashlib
import hmac

from sqlalchemy import URL, Connection, create_engine, make_url, text

from app.config import settings

APP_USER = "atlas_app"

# What the app may do with each table. A new table has to be added here; until then the
# app can't even read it.
ALLOWED = {
    "places": "SELECT",
    "place_names": "SELECT",
    "users": "SELECT, INSERT, UPDATE, DELETE",
    "sessions": "SELECT, INSERT, DELETE",
    "daily_sets": "SELECT, INSERT",
    "daily_questions": "SELECT, INSERT",
    "attempts": "SELECT, INSERT, UPDATE",
    "answers": "SELECT, INSERT",
    "quizzes": "SELECT, INSERT, UPDATE, DELETE",
    "quiz_scores": "SELECT, INSERT, UPDATE, DELETE",
}


def app_url(owner_url: URL) -> URL:
    """The address for the app's user.

    Its password is calculated from the owner's, so there is no second secret to keep.
    The calculation only works in one direction: it can't be used to find the owner's.
    """
    key = (owner_url.password or "").encode()
    password = hmac.new(key, APP_USER.encode(), hashlib.sha256).hexdigest()
    return owner_url.set(username=APP_USER, password=password)


def set_up(connection: Connection, password: str) -> None:
    def run(statement: str) -> None:
        connection.execute(text(statement))

    query = text("SELECT 1 FROM pg_roles WHERE rolname = :name")
    if not connection.scalar(query, {"name": APP_USER}):
        run(f"CREATE ROLE {APP_USER}")
    # These statements can't take parameters. The password is only 0-9 and a-f.
    run(f"ALTER ROLE {APP_USER} LOGIN PASSWORD '{password}'")
    # A query that takes this long is a mistake or an attack.
    run(f"ALTER ROLE {APP_USER} SET statement_timeout = '10s'")

    run(f"GRANT USAGE ON SCHEMA public TO {APP_USER}")
    # Start from nothing, so removing a line above also removes the permission.
    run(f"REVOKE ALL ON ALL TABLES IN SCHEMA public FROM {APP_USER}")
    for table, actions in ALLOWED.items():
        run(f"GRANT {actions} ON {table} TO {APP_USER}")
    # The counters that number new rows.
    run(f"GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO {APP_USER}")


def main() -> None:
    url = app_url(make_url(settings.database_url))
    # begin() commits at the end, or undoes everything on an error.
    with create_engine(settings.database_url).begin() as connection:
        set_up(connection, url.password or "")
    print(url.render_as_string(hide_password=False))


if __name__ == "__main__":
    main()
