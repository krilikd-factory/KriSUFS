#!/bin/sh
# Section [G] of the VFS probe lists live mounts made by root with their owner, on a fake
# /proc/1/mountinfo: a SUSFS-id bind of ASB, a module bind with an ordinary id, and nothing of the
# stock mounts. The list is capped at 40 lines with a total, and says what it cannot see.
#   sh tests/root_mounts.sh
set -eu
ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
fail() { echo "FAIL root mounts: $*" >&2; exit 1; }
P="$ROOT/diagnostics/vfs_probe.sh"
sed -n '/^# G: /,/^prog 7 100/p' "$P" >"$T/g"
[ -s "$T/g" ] || fail "the probe has no section G"
cat >"$T/mi" <<'M'
22 1 0:21 / /proc rw,nosuid,nodev,noexec,relatime shared:11 - proc proc rw
35 1 253:5 / /my_product ro,relatime shared:20 - erofs /dev/block/dm-5 ro
2000000101 35 254:44 /adb/asb/mmfeed_patched/my_product/etc/Multimedia_Feedback_List.xml /my_product/etc/Multimedia_Feedback_List.xml ro,relatime - f2fs /dev/block/dm-44 rw
612 40 254:44 /adb/modules/some_mod/system/etc/x.conf /system/etc/x.conf ro,relatime - f2fs /dev/block/dm-44 rw
2000000202 35 0:88 / /debug_ramdisk rw,relatime - tmpfs magisk rw
M
g() { ( W="$T"; prog() { :; }; sep() { :; }; KL_MOUNTINFO1="$1"; . "$T/g" ) >"$T/out"; }
g "$T/mi"
grep -q '^  - /my_product/etc/Multimedia_Feedback_List.xml  владелец=AutoSystemBoost ' "$T/out" ||
	fail "the ASB bind is not listed with its owner: $(cat "$T/out")"
grep -q '^  - /system/etc/x.conf  владелец=some_mod ' "$T/out" || fail "a module bind with an ordinary id is missing"
grep -q '^  - /debug_ramdisk  владелец=неизвестен  root=/ ' "$T/out" || fail "a SUSFS-id mount of unknown owner is missing"
grep -q -e ' /proc ' -e '/my_product ' "$T/out" && fail "a stock mount is listed: $(cat "$T/out")"
grep -q '^  всего: 3$' "$T/out" || fail "no total"
grep -q 'NoMount, open_redirect' "$T/out" || fail "no note about files replaced without a mount"

i=0; : >"$T/big"
while [ "$i" -lt 45 ]; do echo "$((2000000000 + i)) 1 0:1 / /m$i rw - tmpfs x rw" >>"$T/big"; i=$((i + 1)); done
g "$T/big"
[ "$(grep -c '^  - ' "$T/out")" -eq 40 ] || fail "the list is not capped at 40"
grep -q '^  … и ещё 5$' "$T/out" || fail "no count of the rest"
g "$T/none"; grep -q 'не проверено' "$T/out" || fail "an unreadable mountinfo is not said"

# read-only: no mount or unmount in the new section
sed 's/#.*//' "$T/g" | grep -qE '(^|[^a-z_])(mount|umount|add_sus_[a-z_]*)[[:space:]]' && fail "section G writes"
echo "PASS root mounts: root-made mounts listed with owner, capped, stock mounts left out"
