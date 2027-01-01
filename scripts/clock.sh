#!/usr/bin/env bash
# Should the nightly update run now? Target: 03:00 in Israel, summer and winter.
# GitHub starts scheduled runs hours late and not on a fixed delay, so the workflow is triggered every hour through the
# evening and night, and this check lets one run through: a run that arrives up to 70 minutes early waits for 03:00,
# one that arrives after 03:00 starts at once, and the rest stop here because the night's update was already done.
# Usage: clock.sh <date of the last update, YYYY-MM-DD>   prints run=true|false. NOW=<epoch> and NOSLEEP=1 are for tests.
set -euo pipefail
last="${1:-}"; now="${NOW:-$(date +%s)}"; export TZ=Asia/Jerusalem
today=$(date -d "@$now" +%F); target=$(date -d "$today 03:00" +%s); wait=$((target - now))
if [ "$last" = "$today" ]; then echo "run=false"; echo "already done today" >&2; exit 0; fi
if [ "$wait" -gt 4200 ]; then echo "run=false"; echo "too early: $((wait / 60)) minutes before 03:00" >&2; exit 0; fi
if [ "$wait" -gt 0 ]; then echo "waiting $((wait / 60)) minutes for 03:00" >&2; [ -n "${NOSLEEP:-}" ] || sleep "$wait"; fi
echo "run=true"
