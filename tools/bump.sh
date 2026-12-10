#!/usr/bin/env bash
# Set the cache tag in the three places that must agree, and fail loudly if any of them
# did not change.
#
# They have to agree because they do different jobs:
#   index.html   ?v= on the scripts it loads directly
#   js/config.js KOSHIKA_V, which builds the ?v= for the benches loaded on demand
#   sw.js        the service worker's cache name, which retires the old cache
#
# This script exists because they were being edited by hand, and js/config.js silently
# stopped matching: a find-and-replace that matches nothing writes the file back unchanged
# and reports success. Every bench loaded on demand was then served from an old cache under
# a URL that never changed. Hence the check at the end — a bump that does not change all
# three is an error, not a no-op.
set -euo pipefail
cd "$(dirname "$0")/.."
NEW="${1:-}"
[ -n "$NEW" ] || { echo "usage: tools/bump.sh <tag>   e.g. tools/bump.sh 20261211a" >&2; exit 2; }

perl -pi -e "s/v=\d{8}[a-z]+/v=$NEW/g"                      index.html
perl -pi -e "s/KOSHIKA_V = \"\d{8}[a-z]+\"/KOSHIKA_V = \"$NEW\"/" js/config.js
perl -pi -e "s/koshika-v\d{8}[a-z]+/koshika-v$NEW/g"        sw.js

fail=0
grep -q "v=$NEW"                 index.html   || { echo "index.html still has no v=$NEW"  >&2; fail=1; }
grep -q "KOSHIKA_V = \"$NEW\""   js/config.js || { echo "js/config.js was not updated"    >&2; fail=1; }
grep -q "koshika-v$NEW"          sw.js        || { echo "sw.js was not updated"           >&2; fail=1; }

stale=$(grep -ohE 'v=[0-9]{8}[a-z]+|KOSHIKA_V = "[0-9]{8}[a-z]+"|koshika-v[0-9]{8}[a-z]+' index.html js/config.js sw.js \
        | grep -oE '[0-9]{8}[a-z]+' | sort -u | grep -v "^$NEW$" || true)
[ -z "$stale" ] || { echo "these tags are still behind: $stale" >&2; fail=1; }

[ "$fail" = 0 ] || exit 1
echo "cache tag is now $NEW in all three files"
