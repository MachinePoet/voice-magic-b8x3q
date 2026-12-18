# Sources

Every app is one self-contained HTML page, built from these sources.

| Folder | App | Served at | Gate |
|---|---|---|---|
| `booth/` | Lazarus Voice Magic | `/index.html` | `booth/release.sh` |
| `boardroom/` | Eye Magic, the Board half | `/board/` | `eye/release.sh` |
| `slice/` | Eye Magic, the Finish half | `/slice/` | `eye/release.sh` |
| `eye/` | Eye Magic, the page that joins the halves | `/eye/` | `eye/release.sh` |
| `progress/` | Progress | `/progress/` | `eye/release.sh` |
| `gate/` | What both gates share: the runner, the leak check, the build stamp | | |

## Where a line starts and ends (Voice Magic)

`booth/new/cuts.js` is the only place that decides where a straight read is cut. Recording, playing one line, retakes, scratch reads, "Cut into lines" and "Put every keeper on its place" all ask it.

- The moment the card moved is a hint, never a cut. The cutter picks one real pause for every line at once, from how long each pause is, how long each line takes to say, and when the card moved.
- A mark saved on a take: `t` where its voice starts, `z` where the line before stops being heard, `a` where this line starts being heard, `h` the raw moment the card moved, `v` 1 if it moved by itself.
- Marks saved before Dec 15 2026 have only `i` and `t`. `marksOf()` works the rest out when they're used, and never saves it.
- To change it: run `reads_test.js` (made up) and the private replay of his real reads, `reads_replay_test.js`. Both must hold.

## Opening his sessions (Voice Magic)

`booth/new/opening.js` runs before anything that can save. "Couldn't read it" is never "there's nothing there": it tries four times, and if it still can't read, or the sessions are gone while recordings or a folder remain, it stops and asks. The first write to a folder in a session looks at the copy that's there, and keeps it under its own name if it holds far more. `opening_test.js` makes each failure happen.

## Releasing

1. Unzip the private fixtures from Drive: `test-fixtures-private.zip` into `booth/`, `eye-fixtures-private.zip` into `eye/`. The gates don't run without them.
2. `./release.sh` builds and tests. `MSG="what changed" ./release.sh --publish` does the same, then pushes if everything passed.
3. Copy the pages to Drive and read them back. Check the live build stamp.

Never copy a build live by hand.

`dev/test_all.sh` runs both gates without publishing. Run it for every change: the apps share code.

## If a release goes wrong

`dev/gate/rollback.sh voice` (or `eye`, or `progress`) shows what's live and what it would go back to. Add `--publish` and the version before is back, as a new commit. Then check the live site and copy the pages to Drive, the same as after any release.

## Before a release that touches saving or opening

`node dev/eye/test/compare_builds.js <old pages> <new pages>` takes every real title through the live version and the new one, and compares what opens and what's saved.

## The rules the gates hold

- A test that judges nothing fails.
- A known bug is marked `KNOWN`, never hidden: the gate lists it every time until it's fixed. When it's fixed, change `known(` to `ok(`.
- This repository is public. Tests use invented titles only. The leak check blocks any words, pictures or sound of the author's. New made-up media goes on `gate/public-media.txt`.
