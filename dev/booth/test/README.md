# Voice Magic tests

Every bug the author has hit in Voice Magic has a test here that replays it. Run them all with `../release.sh` from `dev/booth`. It builds the app, runs every test, and refuses to publish if one fails.

## The rule

- **A bug is fixed only when a test replays it.** Write the test first, watch it fail, then fix.
- **Nothing goes live without the gate.** `./release.sh --publish` is the only way to publish.

## Fixtures

The tests need two kinds of fixture:
- **Kept here:** the synthetic ones, such as `fake_voice.wav`, a speech-like signal for the fake mic.
- **Kept in Drive:** fixtures that hold the author's material (scripts, returned takes, picture cuts), because this repository is public. They're in `00 Studio\Tools\voice-magic-app\dev\test-fixtures.zip`. Unzip that into this folder before running.

## The main tests

| Test | What it replays |
|---|---|
| `e2e_test.js` | A whole session: folder, script, mic, sound check, straight read, second voice, retake, translate, sounds, mix, Claude's plan edit, Listen, export, hand-off, Progress, reload, and restore after Chrome loses everything. |
| `insert_test.js` | A line added to the script after a straight read, then recorded. It must sit between its neighbours. |
| `david_fix_test.js` | The saved David layout from Dec 12, with a line on top of the read. Opening the scene must put it right. |
| `script_test.js` | A script changed in the folder comes in by itself, and the Refresh button. |
| `mic_test.js` | The chosen mic is remembered, and a Bluetooth mic is never picked on its own. |
| `health_test.js` | The in-app health check finds and fixes broken layouts and writes `booth-health.json`. |
| `sync_test.js` | Mix-plan edits from outside reach the open app, and the booth's own stale file never wins. |
| `company_test.js` | The casting pool belongs to no title. |

## Added Dec 13, 2026 (stability pass)
- `placed_test.js`: a scene with a picture is never reordered on open; lines that slip off their places go back.
- `reconnect_test.js`: reconnecting the folder writes nothing that's already there; automatic repairs can be undone and are logged.
- `picplan_test.js` also checks that a picture that stops loading comes back by itself.
- The gate also runs `private/*_test.js` when present. These replay the author's real sessions and are never published; their fixtures live in Drive under `dev/test-fixtures-private.zip`.
