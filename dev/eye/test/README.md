# Eye Magic's and Progress's tests

`../release.sh` runs them all. One test on its own: `./build.sh`, serve `site/` on port 8769, then `node <name>_test.js`.

- `common.js`: the invented title (The Night Ferry), its read, mix and board, and how a test reports: `ok`, `known`.
- `mockfs.js`: the Recordings and Titles folders in memory. It lists every write an app makes, can write as somebody else, and can be as slow as Google Drive.
- `made-up/`: the art, drawn by `make_fixtures.py`.
- `../private/` (from Drive, never committed): replays of his real boards and plans.
