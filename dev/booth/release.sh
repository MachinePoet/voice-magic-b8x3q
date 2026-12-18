#!/usr/bin/env bash
# Voice Magic's release gate. Builds, runs every test, checks nothing of the author's would go public, and refuses to publish if anything fails.
#   ./release.sh                             build and test only
#   MSG="what changed" ./release.sh --publish   the same, then commit and push if all of it passes
# First, unzip test-fixtures-private.zip from Drive (00 Studio\Tools\voice-magic-app\dev) into dev/booth. The gate doesn't run without it.
# After a publish, copy index.html to Drive (00 Studio\Tools\voice-magic-app\index.html) and read it back.
set -u
cd "$(dirname "$0")"; HERE="$(pwd)"; PORT=8765; JOBS="${JOBS:-4}"; LOG="$HERE/test/gate-logs"
. ../gate/lib.sh
rm -rf "$LOG"; mkdir -p "$LOG" test/shots out
for f in replay_test.js scripts_test.js reads_replay_test.js fixtures/reads/reads.json fixtures/state.json fixtures/boss_places.json fixtures/david_places.json fixtures/david_takes.json fixtures/scripts/boss.md; do
  [ -s "private/$f" ] || blocked "the private replays of his real sessions are missing (private/$f). Unzip test-fixtures-private.zip from Drive into dev/booth."; done

echo "== the safety tools"; ../gate/selftest.sh || blocked "the way back doesn't work"
echo "== build"
python3 build.py test >/dev/null && python3 build.py >/dev/null || blocked "the build failed"
cp new/guff.html test/guff.html   # Lucky Guff's page, tested as it is now (until Dec 15 the gate tested an old copy from a zip)
echo "build $(grep -oE "__LVM_BUILD='[0-9a-f]+" out/index.html | cut -d"'" -f2)"
echo "== nothing of his goes public"; leak_check --as dev/booth/out/index.html=index.html
echo "== every test, $JOBS at a time"; serve test
run_all "$HERE"/test/*_test.js "$HERE"/private/*_test.js

if [ "${1:-}" = "--publish" ]; then
  cp out/index.html "$REPO/index.html"; cp new/guff.html "$REPO/guff.html"
  publish "${MSG:?say what changed, in plain words: MSG=\"...\" ./release.sh --publish}" index.html guff.html .gitignore dev/README.md dev/test_all.sh dev/gate dev/booth
  echo "NEXT: copy $REPO/index.html and guff.html to Drive and read them back."
fi
