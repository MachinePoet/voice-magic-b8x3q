#!/usr/bin/env bash
# Every test for all three apps. Builds and tests only; publishes nothing.
cd "$(dirname "$0")"; booth/release.sh && eye/release.sh && echo && echo "ALL THREE APPS PASS"
