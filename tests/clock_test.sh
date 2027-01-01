#!/usr/bin/env bash
cd "$(dirname "$0")/.."; t(){ r=$(NOW=$(TZ=Asia/Jerusalem date -d "$1" +%s) NOSLEEP=1 bash scripts/clock.sh "$2" 2>/dev/null); [ "$r" = "run=$3" ] && echo "ok  $1 (last $2) -> $3" || { echo "FAIL $1 $2: $r"; exit 1; }; }
t "2027-01-05 20:07" 2027-01-05 false; t "2027-01-06 00:20" 2027-01-05 false; t "2027-01-06 02:10" 2027-01-05 true
t "2027-01-06 03:20" 2027-01-06 false; t "2027-01-06 04:40" 2027-01-05 true;  t "2027-07-06 02:00" 2027-07-05 true
t "2027-07-06 01:30" 2027-07-05 false; t "2027-01-06 18:37" 2027-01-06 false; t "2027-01-06 09:00" "" true
