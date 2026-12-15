# Voice Magic's tests

`../release.sh` runs them all. One test on its own: build with `python3 build.py test` in `dev/booth`, serve this folder on port 8765, then `node <name>_test.js`.

- `made-up/`: invented scripts, an invented mix plan and two generated videos. Nothing here is the author's.
- `judge.js`: what the tests that only print have to print. A test that starts with `require('./judge')` is judged there.
- `../private/` (from Drive, never committed): replays of his real sessions and scripts.
