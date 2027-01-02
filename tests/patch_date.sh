#!/bin/sh
# The aged security patch date, in every month, under the shells that read 08 and 09 as octal
# (dash, busybox ash) and one that does not (mksh). On the 1st-4th the previous month is used.
#   sh tests/patch_date.sh
set -eu
ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
fail() { echo "FAIL patch date ($S): $*" >&2; exit 1; }
n=0
for S in dash "busybox ash" mksh; do
	command -v "${S%% *}" >/dev/null 2>&1 || continue
	for c in "01 03 2026-12" "02 03 2027-01" "08 03 2027-07" "09 03 2027-08" "10 03 2027-09" \
		"12 03 2027-11" "08 05 2027-08" "09 20 2027-09"; do
		set -- $c
		got=$($S -c '. "$1/utils.sh"; rprop_if() { echo "$1=$2"; }
			CFG_YEAR=2027 CFG_MONTH=$2 CFG_DAY=$3; spoof_patch_os; spoof_patch_vendor' x "$ROOT" "$1" "$2" 2>&1)
		want="ro.build.version.security_patch=$3-01
ro.vendor.build.security_patch=$3-05"
		[ "$got" = "$want" ] || fail "month $1 day $2: $got"
		n=$((n + 1))
	done
done
[ "$n" -gt 0 ] || { S=none; fail "no shell to run under"; }
echo "PASS patch date: $n dates right, August and September included"
