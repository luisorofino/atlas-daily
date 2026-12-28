# Languages

English is the base: its names come from `mledoze/countries` and `data/places.toml`. Every other language has one file here, such as `es.toml`.

## Adding a language

For French, for example:

1. **Places:** copy `es.toml` to `fr.toml`. Set `code_in_source` to `fra`, and write the capitals and the names that need a correction. Then run `python3 data/build.py`, which makes `backend/data/names/fr.json`. It stops if two places end up with the same name.
2. **Spelling:** add the articles and the word for "and" to `data/spelling.toml`, before running the script.
3. **Server messages:** copy `backend/app/messages/es.json` to `fr.json` and translate it.
4. **Challenges:** add `"fr"` to each name and description in `backend/app/challenges.py`.
5. **Pages:** copy `frontend/src/text/es.tsx` to `fr.tsx`, translate it, and add one line in `frontend/src/languages.ts`.

The checks fail if anything is missing: the backend tests look for messages and challenges without a translation, and the frontend doesn't build if a text is missing.

The rules of the games, the database tables and the pages don't change.
