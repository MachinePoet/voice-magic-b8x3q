#!/usr/bin/env bash
# Voice Magic release gate. Builds, runs every test, and refuses to publish if anything fails.
#   ./release.sh            build and test only
#   ./release.sh --publish  build, test, and if all pass: copy to the repo, commit and push
# After a publish, copy index.html to Drive (00 Studio\Tools\voice-magic-app\index.html) and read it back.
set -u
cd "$(dirname "$0")"
HERE="$(pwd)"; REPO="${REPO:-/home/claude/voice-magic-b8x3q}"; PORT=8765; JOBS="${JOBS:-4}"
LOG="$HERE/test/gate-logs"; rm -rf "$LOG"; mkdir -p "$LOG" "$HERE/test/shots"

# fixtures that hold the author's material live in Drive, not in the public repo
for f in test/scripts/boss.md test/fake_voice.wav; do
  [ -e "$f" ] || { echo "BLOCKED: missing test fixture $f. Unzip test-fixtures.zip from Drive (00 Studio\\Tools\\voice-magic-app\\dev) into test/."; exit 2; }
done

echo "== build"
python3 build.py test >/dev/null && python3 build.py >/dev/null || { echo "BLOCKED: build failed"; exit 1; }

echo "== serve on $PORT"
( cd test && python3 -m http.server $PORT >/dev/null 2>&1 ) & SRV=$!
trap 'kill $SRV 2>/dev/null' EXIT
for i in $(seq 1 30); do curl -s -o /dev/null -m 2 "http://localhost:$PORT/index.html" && break; sleep 0.3; done

echo "== run every test ($JOBS at a time)"
run_one(){ t="$1"; n="$(basename "$t" .js)"; out="$LOG/$n.txt"
  if [ "$n" = "e2e_test" ]; then (cd test && timeout 600 node "$n.js" "shots/e2e" all) >"$out" 2>&1; else (cd test && timeout 300 node "../$t" "shots/$n.png") >"$out" 2>&1; fi
  code=$?
  if [ $code -ne 0 ] || grep -q '^FAIL' "$out" || ! grep -q '^ERR none' "$out" || grep -qE 'Error:|TimeoutError' "$out"; then echo "FAIL $n (exit $code)"; else echo "ok   $n"; fi; }
export -f run_one; export LOG
ls test/*_test.js $(ls private/*_test.js 2>/dev/null) | xargs -P "$JOBS" -I{} bash -c 'run_one {}' | sort | tee "$LOG/summary.txt"

BAD=$(grep -c '^FAIL' "$LOG/summary.txt"); ALL=$(wc -l <"$LOG/summary.txt")
if [ "$BAD" -ne 0 ]; then
  echo; echo "BLOCKED: $BAD of $ALL tests failed. Nothing was published. Logs: $LOG"; grep '^FAIL' "$LOG/summary.txt"
  for n in $(grep '^FAIL' "$LOG/summary.txt" | awk '{print $2}'); do echo "--- $n"; grep -E '^(FAIL|ERR)|Error' "$LOG/$n.txt" | head -8; done
  exit 1
fi
echo; echo "ALL $ALL TESTS PASS"

if [ "${1:-}" = "--publish" ]; then
  cp out/index.html "$REPO/index.html"
  mkdir -p "$REPO/dev/booth/new" "$REPO/dev/booth/src" "$REPO/dev/booth/test"
  cp new/*.js new/body.html new/style.css "$REPO/dev/booth/new/"; cp src/app.js src/index.html "$REPO/dev/booth/src/"; cp build.py release.sh "$REPO/dev/booth/"
  cp test/*_test.js test/e2e_steps.js test/fake_voice.wav test/clip.webm test/README.md "$REPO/dev/booth/test/" 2>/dev/null
  cd "$REPO" && git add -A && git commit -qm "${MSG:-Voice Magic release}" && git -c push.negotiate=true push -q origin main && echo "PUBLISHED $(git log --oneline -1)"
  echo "NEXT: copy $REPO/index.html to Drive and read it back."
fi
