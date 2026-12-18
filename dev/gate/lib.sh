# Shared by every app's release gate. Source it after setting: HERE, APP, LOG, PORT, JOBS.
# A test passes only if it exits clean, prints no FAIL, ends with "ERR none", and judged at least one thing (an "ok" or PASS line).
REPO="$(git -C "$HERE" rev-parse --show-toplevel)"
blocked(){ echo; echo "BLOCKED: $*"; echo "Nothing was published."; exit 1; }

serve(){ # serve <dir>
  if curl -s -o /dev/null -m 1 "http://localhost:$PORT/"; then blocked "something is already running on port $PORT, so the tests could be reading an old build. Stop it and run the gate again."; fi
  ( cd "$1" && exec python3 -m http.server "$PORT" >/dev/null 2>&1 ) & SRV=$!; trap 'kill $SRV 2>/dev/null' EXIT
  for i in $(seq 1 40); do curl -s -o /dev/null -m 2 "http://localhost:$PORT/" && return 0; sleep 0.25; done; blocked "the test server didn't start"; }

run_one(){ t="$1"; n="$(basename "$t" .js)"; out="$LOG/$n.txt"; lim=300; [[ "$n" =~ ^(e2e_test|breaks_test|pairs_test|hands_test)$ ]] && lim=600
  arg="shots/$n.png"; [ "$n" = "e2e_test" ] && arg="shots/e2e"
  ( cd "$HERE/test" && timeout $lim node "$t" "$arg" ) >"$out" 2>&1; code=$?; why=""
  [ $code -eq 124 ] && why="ran past $lim s"; [ -z "$why" ] && [ $code -ne 0 ] && why="exit $code"
  grep -qE '^FAIL' "$out" && why="${why:-a check failed}"; grep -q '^ERR none' "$out" || why="${why:-the page threw an error, or the test never finished}"
  grep -qE 'TimeoutError|UnhandledPromise' "$out" && why="${why:-timed out}"
  grep -qE '^(ok  |PASS)' "$out" || why="${why:-it judged nothing}"
  if [ -n "$why" ]; then echo "FAIL $n ($why)"; else echo "ok   $n"; fi; }
export -f run_one; export HERE LOG

run_all(){ # run_all <test files...>, absolute paths
  printf '%s\n' "$@" | xargs -P "$JOBS" -I{} bash -c 'run_one {}' | sort | tee "$LOG/summary.txt"
  ALL=$(wc -l <"$LOG/summary.txt"); BAD=$(grep -c '^FAIL' "$LOG/summary.txt")
  [ "$ALL" -eq "$#" ] || blocked "$# tests were meant to run and only $ALL did"
  KN=$(grep -h '^KNOWN' "$LOG"/*_test.txt 2>/dev/null | sort -u)
  if [ "$BAD" -ne 0 ]; then
    for n in $(grep '^FAIL' "$LOG/summary.txt" | awk '{print $2}'); do echo "--- $n"; grep -E '^(FAIL|ERR)|Error' "$LOG/$n.txt" | head -8; done
    blocked "$BAD of $ALL tests failed. Logs: $LOG"; fi
  echo; echo "ALL $ALL TESTS PASS ($(cat "$LOG"/*_test.txt | grep -c '^ok  ') checks)"
  [ -n "$KN" ] && { echo "Known bugs, waiting for the author's word:"; echo "$KN" | sed 's/^KNOWN /  - /'; }; return 0; }

leak_check(){ python3 "$REPO/dev/gate/leakcheck.py" "$@" || blocked "see the list above"; }

publish(){ # publish "<message>" <paths...>: only those paths, checked again for leaks, and only on top of the newest main
  local msg="$1"; shift; cd "$REPO"
  [ "$(git rev-parse --abbrev-ref HEAD)" = main ] || blocked "this clone isn't on main"
  git fetch -q origin main || blocked "couldn't reach GitHub"
  [ "$(git rev-parse HEAD)" = "$(git rev-parse FETCH_HEAD)" ] || blocked "someone published since this clone was made. Bring it up to date and run the gate again."
  leak_check; git add -- "$@"
  local left; left=$( { git diff --name-only; git ls-files -o --exclude-standard; } | sort -u ); [ -n "$left" ] && { echo "NOT IN THIS PUBLISH (the other gate's, or forgotten?):"; echo "$left" | sed 's/^/  /'; }
  git diff --cached --quiet && { echo "Nothing new to publish."; return 0; }
  git commit -qm "$msg" && git -c push.negotiate=true push -q origin main || blocked "the push failed"
  echo "PUBLISHED $(git log --oneline -1)"; }
