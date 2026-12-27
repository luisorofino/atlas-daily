# Atlas Daily

A geography quiz about countries, capitals and flags. Work in progress.

- [Plan and architecture](docs/PLAN.md)
- [Tasks](docs/TASKS.md)
- [Decisions](docs/DECISIONS.md)

## Run it locally

You only need Docker with Compose.

| To | Run |
|---|---|
| Start everything | `docker compose up -d --build` |
| Watch the logs | `docker compose logs -f` |
| Stop (the data is kept) | `docker compose down` |

| Address | What |
|---|---|
| http://localhost:5173 | The app |
| http://localhost:5173/api/docs | Try the API in the browser |

Code changes reload by themselves. After changing dependencies, start again with `--build`.

### Tests and checks

The first line runs the backend tests, against their own database. The frontend ones need the app's images, built by the start command.

```sh
docker compose run --rm --build test
docker compose run --rm test ruff check .
docker compose run --rm test ruff format --check .
docker compose run --rm --no-deps frontend npm run lint
docker compose run --rm --no-deps frontend npm test
docker compose run --rm --no-deps frontend npm run build
```
