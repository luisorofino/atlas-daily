# Contributing

Thank you for helping. You can write in English or Spanish.

## Before you start

- **A mistake in the data, a bug or an idea:** open an [issue](https://github.com/luisorofino/atlas-daily/issues). For a mistake in the data, add a link where it can be checked.
- **A small fix:** send the pull request directly.
- **A new feature, or a change to the database, the API or accounts:** open an issue first, so that nobody works on something that won't be merged.
- **A security problem:** don't open an issue. See [SECURITY.md](SECURITY.md).

This is a hobby project, so an answer can take a while.

## Making a change

1. Fork the repository and start it as the [README](README.md#run-it-on-your-computer) says. You only need Docker.
2. Make a branch with one change in it.
3. Add or change a test if you changed how something behaves.
4. Run the [checks in the README](README.md#tests-and-checks). GitHub runs them on each pull request too.
5. Open the pull request and say what changes for the player, and how you tried it. If it changes how a page looks, add a screenshot.

## Where things go

| To add or change | Edit |
|---|---|
| A place, a capital, or another name to accept when typing | `data/places.toml`, and run `python3 data/build.py` |
| A name in Spanish | `data/languages/es.toml`, and run the same script |
| A language | See [`data/languages/README.md`](data/languages/README.md) |
| Flags that are too alike | `data/similar.toml`, and run the same script |
| A daily challenge | `backend/app/challenges.py` |
| One of our quizzes | `backend/app/our_quizzes.py` |
| A text of the pages | `frontend/src/text/`, in every language |
| The tables of the database | `backend/app/models.py`, and a new migration in `backend/migrations/versions/` |

The script needs Python 3.11 or later and an internet connection. Don't edit the files it writes, such as `backend/data/places.json`, because the next run replaces them.

## Rules

- **Every fact written by hand names its source,** next to it, where anyone can check it.
- **Borders and categories aren't decided by opinion.** They follow the position of the United Nations where it has one. The games leave out Kaliningrad on purpose.
- **Nothing from other companies while the app runs:** no analytics, no fonts or scripts from other sites, no calls to other services.
- **Store as little as possible about people.** If something new is stored, the privacy page has to say so.
- **Make room for more.** A new language, challenge, quiz or game should be a new entry in a list, not a change to the rules.
- **No secrets, and no real personal data,** also not in tests or screenshots.

## Licence of what you send

By sending a contribution, you agree that it is shared under the licence of the part it changes: [MIT](LICENSE) for the code, and [ODbL 1.0](backend/data/LICENSE) for the country data. You keep your copyright.

Only send what you wrote yourself or are allowed to share. For a flag, a picture or data made by someone else, say where it comes from and under which licence.
