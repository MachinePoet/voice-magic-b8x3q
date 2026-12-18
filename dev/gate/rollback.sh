#!/usr/bin/env bash
# Puts the last good version of an app back, in one step.
#   dev/gate/rollback.sh voice              shows what's live and what it would go back to. Changes nothing
#   dev/gate/rollback.sh voice --publish    puts it back, as a new commit (nothing is erased, so going forward again is as easy)
#   dev/gate/rollback.sh eye --to <commit>  the version published in that commit, instead of the one before this
# Apps: voice (Voice Magic and Lucky Guff's page), eye (Eye Magic and both halves), progress.
# It puts back the built pages only. The sources stay as they are: find the cause and fix it there before the next release.
# The old page must be able to open files the newer one saved. If a release changed a file format, its notes say so: read them first.
set -u
cd "$(dirname "$0")"; HERE="$PWD"; . ./lib.sh; cd "$REPO"
case "${1:-}" in voice) PAGES="index.html guff.html sw.js";; eye) PAGES="board/index.html slice/index.html eye/index.html";; progress) PAGES="progress/index.html";;
  *) echo "Which app? rollback.sh voice | eye | progress"; exit 1;; esac
APP="$1"; shift; TO=""; GO=""
while [ $# -gt 0 ]; do case "$1" in --to) TO="${2:?--to needs a commit}"; shift 2;; --publish) GO=1; shift;; *) blocked "that option isn't one of these: --to, --publish (got: $1)";; esac; done
git fetch -q origin main || blocked "couldn't reach GitHub"
LIVE=$(git log -1 --format=%H FETCH_HEAD -- $PAGES)
if [ -z "$TO" ]; then
  git log -1 --format=%B "$LIVE" | grep -q '^Rolled back to ' && blocked "the last change to $APP was itself a step back. Say which version you want with --to <commit>. The versions: $(echo; git log -8 --format='  %h  %ad  %s' --date=format:'%b %d' FETCH_HEAD -- $PAGES)"
  TO=$(git log -1 --format=%H "$LIVE^" -- $PAGES)
fi
TO=$(git rev-parse -q --verify "$TO^{commit}") || blocked "there's no such version"
stampof(){ git show "$1:$2" 2>/dev/null | grep -oE "__LVM_BUILD='[0-9a-f]+" | head -1 | cut -d"'" -f2; }
echo "live now:  $(git log -1 --format='%h  %ad  %s' --date=format:'%b %d' "$LIVE")"
echo "goes back: $(git log -1 --format='%h  %ad  %s' --date=format:'%b %d' "$TO")"
SAME=1; for p in $PAGES; do a=$(stampof FETCH_HEAD $p); b=$(stampof "$TO" $p); git diff --quiet FETCH_HEAD "$TO" -- "$p" || { SAME=0; echo "  $p  ${a:-no stamp} -> ${b:-no stamp}"; }; done
[ $SAME -eq 1 ] && { echo "That's what is live already."; exit 0; }
[ -n "$GO" ] || { echo "Nothing was changed. Add --publish to do it."; exit 0; }
git diff --quiet && git diff --cached --quiet || blocked "this clone has changes of its own. Use a fresh clone"
[ "$(git rev-parse --abbrev-ref HEAD)" = main ] && [ "$(git rev-parse HEAD)" = "$(git rev-parse FETCH_HEAD)" ] || blocked "this clone isn't on the newest main. Bring it up to date first"
git checkout -q "$TO" -- $PAGES
[ -n "${SKIP_LEAK_FOR_SELFTEST:-}" ] || python3 dev/gate/leakcheck.py || { git checkout -q HEAD -- $PAGES; blocked "that old version has the author's words in it, so it can't go back up. Choose a later one with --to"; }
git commit -qm "$APP: back to the version of $(git log -1 --format=%ad --date=format:'%b %d' "$TO")" -m "Rolled back to $TO" && git push -q origin main || blocked "the push failed"
echo "PUBLISHED $(git log --oneline -1)"; echo "NEXT: check the live site, then copy the pages to Drive and read them back."
