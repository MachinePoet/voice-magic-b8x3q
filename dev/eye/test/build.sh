#!/usr/bin/env bash
# Builds Eye Magic's halves, its shell and Progress into test/site, laid out as they're served.
set -eu; cd "$(dirname "$0")"; S="${ESITE:-$PWD/site}"; rm -rf "$S"; mkdir -p "$S/mb" shots
for a in boardroom:board slice:slice eye:eye progress:progress; do python3 "../../${a%%:*}/build.py" >/dev/null; mkdir -p "$S/${a##*:}"; cp "../../${a%%:*}/out/index.html" "$S/${a##*:}/index.html"; done
echo ok > "$S/index.html"
M=.tools/node_modules/mediabunny/dist/bundles/mediabunny.min.mjs
[ -s "$M" ] || { mkdir -p .tools; npm i --silent --no-audit --no-fund --prefix .tools mediabunny@1.66.5 >/dev/null 2>&1 || true; }
[ -s "$M" ] || { echo "the video writer (mediabunny 1.66.5) couldn't be fetched from npm"; exit 1; }
X=.tools/node_modules/mp4-muxer/build/mp4-muxer.mjs
[ -s "$X" ] || npm i --silent --no-audit --no-fund --prefix .tools mp4-muxer@5.1.3 >/dev/null 2>&1 || true
[ -s "$X" ] || { echo "the animatic's video writer (mp4-muxer 5.1.3) couldn't be fetched from npm"; exit 1; }
cp "$M" "$S/mb/"
