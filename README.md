# Atlas Daily

A geography game about countries, capitals, flags and maps, in English and Spanish.

**Play it at https://atlas-daily.onrender.com.** The server is on a free plan and sleeps when nobody uses it, so the first visit can take up to a minute.

![Three daily challenges: classic, on the map and by shape](.github/images/daily.jpg)

- **Daily challenges:** the same for everyone, with one attempt at each, leaderboards and streaks.
- **Practice:** flags, capitals, shapes and places on the map, with options or typed answers.
- **Quizzes:** name every country, the 20 biggest, the capitals of Europe... or make your own.
- **Games:** neighbours, routes by land, and bigger or smaller.
- **Map and countries:** 195 countries, 49 dependencies and 8 unrecognised places.

Only the daily challenges, the high scores and making quizzes need an account.

| Naming every country | Joining two countries by land |
|---|---|
| ![A world map with the countries already named in green](.github/images/quiz.jpg) | ![A map from Egypt to Iran](.github/images/route.jpg) |

## How it works

```
Browser --> static site (React, TypeScript)
   |
   +--/api/*--> server (Python, FastAPI) --> database (PostgreSQL)
```

- **The daily runs on the server.** It keeps the clock and checks the answers, and doesn't send the right one before you reply.
- **Practice and games run in the browser.** They only need the list of places.
- **Quizzes are in between.** The browser has the answers, to accept them as you type, and the server counts the result again.
- **No outside services while it runs.** The country data, flags and maps are files in this repository, made by the scripts in `data/`.

| Folder | What is in it |
|---|---|
| `frontend/` | The pages, and the rules of practice and the games |
| `backend/app/` | The server: accounts, daily challenges and quizzes |
| `backend/migrations/` | The changes to the structure of the database |
| `data/` | The hand-written data and the scripts that build the files |
| `render.yaml` | How it is hosted on [Render](https://render.com) |

Good places to start reading:

- [`challenges.py`](backend/app/challenges.py): the daily challenges. A new one is an entry in a list.
- [`our_quizzes.py`](backend/app/our_quizzes.py) and [`recipes.py`](backend/app/recipes.py): each quiz is a small recipe, and one game plays them all.
- [`data/languages/README.md`](data/languages/README.md): how to add a language.

## Run it on your computer

You only need Docker with Compose.

| To | Run |
|---|---|
| Start everything | `docker compose up -d --build` |
| Watch the logs | `docker compose logs -f` |
| Stop (the data is kept) | `docker compose down` |

| Address | What |
|---|---|
| http://localhost:5173 | The app. To sign up, the invite code is `laptop` |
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

## Questions, mistakes and contributions

Open an [issue](https://github.com/luisorofino/atlas-daily/issues). For a security problem, see [SECURITY.md](SECURITY.md).

To change something yourself, read [CONTRIBUTING.md](CONTRIBUTING.md).

Borders and categories follow the position of the United Nations where it has one. [`data/places.toml`](data/places.toml) has every correction made by hand, with its source.

## Licences

The code is under the [MIT licence](LICENSE). The data and the pictures have their own:

| What | Licence |
|---|---|
| Country data in `backend/data/` and the borders in `frontend/src/borders.json`, from [mledoze/countries](https://github.com/mledoze/countries) | [ODbL 1.0](backend/data/LICENSE) |
| Population: World Bank, [Population, total](https://data.worldbank.org/indicator/SP.POP.TOTL), 2024. We selected places, rounded the figures on the site, and added others from the sources in [`data/figures.toml`](data/figures.toml), such as [Statistics Norway](https://www.ssb.no/en) (also CC BY 4.0) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| Flags, mostly from [flag-icons](https://github.com/lipis/flag-icons) | [MIT](frontend/public/flags/LICENSE.txt), and some in the [public domain](data/flags/README.md) |
| Maps and shapes, from [Natural Earth](https://www.naturalearthdata.com) | Public domain |
| Typefaces, [Overpass](https://github.com/RedHatOfficial/Overpass) and [Besley](https://github.com/indestructible-type/Besley) | SIL Open Font License 1.1 |

[`backend/data/README.md`](backend/data/README.md) has the exact versions. The site also publishes the notices of the packages it includes, in [`licences.txt`](https://atlas-daily.onrender.com/licences.txt). Built with [Claude Code](https://claude.com/claude-code).
