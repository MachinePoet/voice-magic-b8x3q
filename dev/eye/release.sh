#!/usr/bin/env bash
# The release gate for Eye Magic (its Board and Finish halves and the page that joins them) and Progress.
#   ./release.sh                             build and test only
#   MSG="what changed" ./release.sh --publish   the same, then commit and push if all of it passes
# First, unzip both private zips from Drive (00 Studio\Tools\voice-magic-app\dev): test-fixtures-private.zip into dev/booth and eye-fixtures-private.zip into dev/eye.
# The gate doesn't run without his real boards. After a publish, copy the four pages to the same places in the Drive app folder and read them back.
set -u
cd "$(dirname "$0")"; HERE="$(pwd)"; PORT=8769; JOBS="${JOBS:-3}"; LOG="$HERE/test/gate-logs"
. ../gate/lib.sh
rm -rf "$LOG"; mkdir -p "$LOG" test/shots
for f in private/replay_eye_test.js private/fixtures/david_board_v10.board.json private/fixtures/david_scene-01.mix.json private/fixtures/boss_board_v2.board.json private/fixtures/the-accountant_board.from-hub-v1.json ../booth/private/fixtures/state.json ../booth/private/fixtures/scripts/david.md; do
  [ -s "$f" ] || blocked "the private replays of his real boards are missing (dev/eye/$f). Unzip the private fixtures from Drive."; done
command -v ffprobe >/dev/null && command -v ffmpeg >/dev/null || blocked "ffmpeg and ffprobe are needed to check the films the Finish renders"

echo "== the safety tools"; ../gate/selftest.sh || blocked "the way back doesn't work"
echo "== build"; test/build.sh || blocked "the build failed"
PAGES="board slice eye progress"; for a in $PAGES; do echo "$a build $(grep -oE "__LVM_BUILD='[0-9a-f]+" "test/site/$a/index.html" | cut -d"'" -f2)"; done
echo "== nothing of his goes public"; leak_check --as $(for a in $PAGES; do echo "dev/eye/test/site/$a/index.html=$a/index.html"; done)
echo "== every test, $JOBS at a time"; serve test/site
run_all "$HERE"/test/*_test.js "$HERE"/private/*_test.js

if [ "${1:-}" = "--publish" ]; then
  for a in $PAGES; do cp "test/site/$a/index.html" "$REPO/$a/index.html"; done
  publish "${MSG:?say what changed, in plain words: MSG=\"...\" ./release.sh --publish}" board slice eye progress .gitignore dev/README.md dev/test_all.sh dev/gate dev/boardroom dev/slice dev/eye dev/progress
  echo "NEXT: copy board, slice, eye and progress (index.html in each) to Drive and read them back."
fi
