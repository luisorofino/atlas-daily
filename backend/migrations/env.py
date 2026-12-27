"""Run by Alembic. Uses the same database settings and tables as the app."""

from logging.config import fileConfig

from alembic import context

from app.db import Base, engine

# When models are added, import their module here so Alembic can see the tables.

fileConfig(context.config.config_file_name)

with engine.connect() as connection:
    context.configure(connection=connection, target_metadata=Base.metadata)
    with context.begin_transaction():
        context.run_migrations()
