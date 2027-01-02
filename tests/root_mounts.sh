#!/bin/sh
# Section [G] of the VFS probe lists live mounts made by root with their owner, on a fake
# /proc/1/mountinfo: a SUSFS-id bind of ASB, a module bind with an ordinary id, and nothing of the
# stock mounts. Mounts of one owner in a common directory are one line with a count and three examples,
# every owner is shown, the total counts mounts. A folder under /data/adb is given to the only enabled
# module whose scripts name it.
#   sh tests/root_mounts.sh
set -eu
ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
fail() { echo "FAIL root mounts: $*" >&2; exit 1; }
P="$ROOT/diagnostics/vfs_probe.sh"
sed -n '/^# G: /,/^prog 7 99/p' "$P" >"$T/g"
[ -s "$T/g" ] || fail "the probe has no section G"
cat >"$T/mi" <<'M'
22 1 0:21 / /proc rw,nosuid,nodev,noexec,relatime shared:11 - proc proc rw
35 1 253:5 / /my_product ro,relatime shared:20 - erofs /dev/block/dm-5 ro
2000000101 35 254:44 /adb/asb/mmfeed_patched/my_product/etc/Multimedia_Feedback_List.xml /my_product/etc/Multimedia_Feedback_List.xml ro,relatime - f2fs /dev/block/dm-44 rw
612 40 254:44 /adb/modules/some_mod/system/etc/x.conf /system/etc/x.conf ro,relatime - f2fs /dev/block/dm-44 rw
2000000202 35 0:88 / /debug_ramdisk rw,relatime - tmpfs magisk rw
M
g() { ( W="$T"; prog() { :; }; sep() { :; }; MODS="$T/mods"; KL_MOUNTINFO1="$1"; . "$T/g" ) >"$T/out"; }
g "$T/mi"
grep -q '^  - /my_product/etc/Multimedia_Feedback_List.xml  владелец=AutoSystemBoost ' "$T/out" ||
	fail "the ASB bind is not listed with its owner: $(cat "$T/out")"
grep -q '^  - /system/etc/x.conf  владелец=some_mod ' "$T/out" || fail "a module bind with an ordinary id is missing"
grep -q '^  - /debug_ramdisk  владелец=неизвестен  root=/ ' "$T/out" || fail "a SUSFS-id mount of unknown owner is missing"
grep -q -e ' /proc ' -e '/my_product ' "$T/out" && fail "a stock mount is listed: $(cat "$T/out")"
grep -q '^  всего: 3$' "$T/out" || fail "no total"
grep -q 'NoMount, open_redirect' "$T/out" || fail "no note about files replaced without a mount"

# one file per country, 109 of them, next to a module with one mount and an unknown one
M="$T/mods"; mkdir -p "$M/geo_demo/bin" "$M/lone_demo" "$M/off_demo" "$M/two_a" "$M/two_b" "$M/krisusfs"
i=0; : >"$T/big"
while [ "$i" -lt 109 ]; do echo "$((2000000000 + i)) 1 0:1 /adb/modules/geo_demo/r/c$i/list.xml /my_region/c$i/etc/list.xml rw - f2fs x rw" >>"$T/big"; i=$((i + 1)); done
cat >>"$T/big" <<'M'
701 1 0:1 /adb/demo.fold/a /system/etc/a rw - f2fs x rw
702 1 0:1 /adb/demo.fold/b /system/etc/b rw - f2fs x rw
703 1 0:1 /adb/shared/c /system/etc/c rw - f2fs x rw
704 1 0:1 /adb/nobody/d /system/etc/d rw - f2fs x rw
705 1 0:1 /adb/commented/e /system/etc/e rw - f2fs x rw
706 1 0:1 /adb/lone_demo/f /system/etc/f rw - f2fs x rw
M
echo 'D=/data/adb/demo.fold; mount -o bind "$D/a" /system/etc/a' >"$M/geo_demo/bin/late.sh"
echo 'rm -rf /data/adb/demo.fold' >"$M/off_demo/service.sh"; : >"$M/off_demo/disable"
echo 'x=/data/adb/demoXfold; y=/data/adb/demo.folder; z=/data/adb/shared/x' >"$M/two_a/service.sh"; echo 'z=/data/adb/shared' >"$M/two_b/service.sh"
echo '# not ours: /data/adb/commented' >>"$M/two_b/service.sh"; echo 'p=/data/adb/nobody' >"$M/krisusfs/utils.sh"
g "$T/big"
grep -q '^  - /my_region/\*/  владелец=geo_demo  маунтов: 109 (id SUSFS: 109, обычный: 0)$' "$T/out" || fail "not grouped by country: $(cat "$T/out")"
grep -q '^      /my_region/c0/etc/list.xml, [^,]*, [^,]* … (+106)$' "$T/out" || fail "not three examples: $(cat "$T/out")"
grep -q '^  - /system/etc/  владелец=geo_demo (по папке)  маунтов: 2 ' "$T/out" || fail "the owner of a folder is not found: $(cat "$T/out")"
grep -q '^  - /system/etc/f  владелец=lone_demo (по папке) ' "$T/out" || fail "a folder with the name of a module"
grep -q '^  - /system/etc/  владелец=неизвестен  маунтов: 3 ' "$T/out" || fail "a folder two, none or only a comment name must stay unknown: $(cat "$T/out")"
grep -q '^  всего: 115$' "$T/out" || fail "the total"
[ "$(wc -l <"$T/out")" -lt 20 ] || fail "still long"
grep -q "^demo.fold	geo_demo$" "$T/own" || fail "the owner is not handed to the recommendations"
i=0; : >"$T/deep"; while [ "$i" -lt 60 ]; do echo "$((2000000000 + i)) 1 0:1 /adb/modules/geo_demo/$i /odm/r$i/a$i/b$i/f rw - f2fs x rw" >>"$T/deep"
	echo "$((2000000100 + i)) 1 0:1 /adb/modules/mod$i/x /odm/etc/x$i rw - f2fs x rw" >>"$T/deep"; i=$((i + 1)); done
g "$T/deep"; i=0; while [ "$i" -lt 60 ]; do grep -q "владелец=mod$i " "$T/out" || fail "owner mod$i is not shown"; i=$((i + 1)); done
grep -q '^  всего: 120$' "$T/out" || fail "the total of many owners"; grep -q 'geo_demo  маунтов: 60 ' "$T/out" || fail "a country in the middle of the path: $(cat "$T/out")"
g "$T/none"; grep -q 'не проверено' "$T/out" || fail "an unreadable mountinfo is not said"

# read-only: no mount or unmount in the new section
sed 's/#.*//' "$T/g" | grep -qE '(^|[^a-z_])(mount|umount|add_sus_[a-z_]*)[[:space:]]' && fail "section G writes"
echo "PASS root mounts: root-made mounts grouped with owner, every owner shown, stock mounts left out"
