#!/bin/sh
# The late stage (post-boot.sh) must hide the storage-independent root tells (/data/adb and the
# rest) BEFORE it waits for /sdcard, and run the /sdcard marker sweep + inotify watches only AFTER
# that wait. On an FBE device primary storage mounts only after the first unlock, so coupling the
# two means a late unlock both delays /data/adb hiding and makes the sweep/watches fire against an
# unmounted /sdcard. This guards the part-one / part-two split against a regression.
#   sh tests/boot_order.sh
set -eu
ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
f="$ROOT/post-boot.sh"
fail() { echo "FAIL boot order: $*" >&2; exit 1; }
ln() { grep -nF -- "$1" "$f" | head -1 | cut -d: -f1; }

wait_ln=$(ln 'until [ -e "${SD}/Android"')
[ -n "$wait_ln" ] || fail "no /sdcard wait found in post-boot.sh"

adb_ln=$(ln 'sus_path_loop "/data/adb"')
[ -n "$adb_ln" ] || fail "the /data/adb hide was not found"
[ "$adb_ln" -lt "$wait_ln" ] || fail "/data/adb is hidden only after the /sdcard wait (late unlock would delay it)"

sweep_ln=$(ln 'rm -rf "${SD}/..5.u.S"')
[ -n "$sweep_ln" ] || fail "the marker sweep was not found"
[ "$sweep_ln" -gt "$wait_ln" ] || fail "the marker sweep runs before /sdcard is confirmed mounted"

ino_ln=$(ln 'inotifyd "${MODDIR}/remove_markers.sh"')
[ -n "$ino_ln" ] || fail "the inotify watch was not found"
[ "$ino_ln" -gt "$wait_ln" ] || fail "the inotify watch is set before /sdcard is confirmed mounted"

echo "PASS boot order: storage-independent hiding precedes the /sdcard wait; sweep + watches follow it"
