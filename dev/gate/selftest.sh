#!/usr/bin/env bash
# The safety tools, tested on a throwaway repository: rolling back, and the publish rules. Both gates run this first. Takes a few seconds and touches nothing real.
set -eu
cd "$(dirname "$0")"; G="$PWD"; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; export GIT_AUTHOR_NAME=test GIT_AUTHOR_EMAIL=test@example.com GIT_COMMITTER_NAME=test GIT_COMMITTER_EMAIL=test@example.com SKIP_LEAK_FOR_SELFTEST=1
no(){ echo "FAIL $1"; exit 1; }; N=0; yes(){ N=$((N+1)); }
git init -q -b main --bare "$T/origin.git"; git init -q -b main "$T/a"; cd "$T/a"; git remote add origin "$T/origin.git"; git config push.negotiate false; mkdir -p dev/gate board slice eye progress; cp "$G"/*.sh dev/gate/
page(){ echo "<script>window.__LVM_BUILD='$1';</script>" > "$2"; }
rel(){ page "$1" index.html; page "e$1" eye/index.html; page "b$1" board/index.html; page "f$1" slice/index.html; page "${2:-c0}" progress/index.html; echo g > guff.html; echo w > sw.js; git add -A; git commit -qm "release $1"; git push -q origin main; }
live(){ git --git-dir="$T/origin.git" show "main:$1" | grep -o "'[0-9a-f]*'" | tr -d "'"; }
rel a1; rel a2; rel a3
dev/gate/rollback.sh voice >/dev/null; [ "$(live index.html)" = a3 ] || no "looking changes nothing"; yes
dev/gate/rollback.sh voice --publish >/dev/null; [ "$(live index.html)" = a2 ] && [ "$(live eye/index.html)" = ea3 ] || no "one step puts the version before back, for that app only"; yes
dev/gate/rollback.sh voice --publish >/dev/null 2>&1 && no "a second step back must ask which version"; [ "$(live index.html)" = a2 ] || no "and change nothing"; yes
dev/gate/rollback.sh voice --to "$(git log --format=%H --grep='^release a1$')" --publish >/dev/null; [ "$(live index.html)" = a1 ] || no "a named version can be put back"; yes
dev/gate/rollback.sh eye --publish >/dev/null; [ "$(live eye/index.html)" = ea2 ] && [ "$(live board/index.html)" = ba2 ] && [ "$(live slice/index.html)" = fa2 ] && [ "$(live index.html)" = a1 ] || no "Eye Magic goes back with both its halves"; yes
git clone -q "$T/origin.git" "$T/b"; cd "$T/b"; git checkout -q main; cd "$T/a"; rel a4; cd "$T/b"; dev/gate/rollback.sh voice --publish >/dev/null 2>&1 && no "an out-of-date clone can't roll back"; [ "$(live index.html)" = a4 ] || no "an out-of-date clone changed the site"; yes
cd "$T/a"; echo x >> index.html; dev/gate/rollback.sh voice --publish >/dev/null 2>&1 && no "a clone with changes of its own can't roll back"; yes
echo "ok   the way back works ($N checks on a throwaway repository)"
