#!/bin/sh
# The manager installs module files as 0644. Every script handed to inotifyd is run by its path, so
# customize.sh must give it the execute bit back. Runs the chmod of customize.sh on 0644 copies.
set -eu
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
T="$(mktemp -d)"
trap 'rm -rf "$T"' EXIT
fail() { echo "FAIL exec bits: $*"; exit 1; }

cp "$ROOT"/*.sh "$T/"
chmod 0644 "$T"/*.sh
sed -n '/^chmod 0755 "${MODPATH}\/post-fs-data.sh"/,/[^\\]$/p' "$ROOT/customize.sh" > "$T/chmod.part"
[ -s "$T/chmod.part" ] || fail "no chmod of the module scripts in customize.sh"
MODPATH="$T" sh "$T/chmod.part"

progs="$(sed -n 's/^[[:space:]]*inotifyd "${MODDIR}\/\([^"]*\)".*/\1/p' "$ROOT"/*.sh | sort -u)"
[ -n "$progs" ] || fail "no script handed to inotifyd was found"
for f in $progs; do
	[ -x "$T/$f" ] || fail "$f is run by inotifyd but installed without the execute bit"
done
echo "PASS exec bits: $(echo $progs)"
