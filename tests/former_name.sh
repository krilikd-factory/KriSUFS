#!/bin/sh
# Up to v0.1.3 the module was called KriSUFS (id krisufs, data in /data/adb/krisufs). To the manager
# the new id is another module, so customize.sh must take the settings over and have the old module
# removed: two copies would run side by side, or the user's lists would be lost with the old data dir.
#   sh tests/former_name.sh
set -eu
ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
T="$(mktemp -d)"
trap 'rm -rf "$T"' EXIT
fail() { echo "FAIL former name: $*" >&2; exit 1; }
SH="${TEST_SH:-sh}"

A="$T/adb"
stage() {   # a phone with KernelSU, and the module unpacked where the manager stages it
	rm -rf "$A" "$T/mod"; mkdir -p "$A/ksu/bin" "$A/modules" "$T/mod/tools"
	printf '#!/bin/sh\necho v2.2.0\n' > "$T/mod/tools/susfs"
	printf '#!/bin/sh\n:\n' > "$A/ksud"; chmod 0755 "$A/ksud"
	for f in "$ROOT"/*.sh; do sed "s#/data/adb#$A#g" "$f" > "$T/mod/${f##*/}"; done
}
old() {     # KriSUFS v0.1.3 with settings of its owner
	mkdir -p "$A/modules/krisufs" "$A/krisufs/fake_files"
	sed 's/^cfg_debug_log=[^ ]*/cfg_debug_log=1/' "$ROOT/config.sh" > "$A/krisufs/config.sh"
	echo /sdcard/mine > "$A/krisufs/custom_sus_path.txt"
	printf 'rm -rf "%s"\n' "$A/krisufs" > "$A/modules/krisufs/uninstall.sh"
}
install() { # sources customize.sh the way the installer does; prints whether it asked for a hot install
	( cd "$T"; KSU=true ARCH=arm64 KSU_HAS_HOT_INSTALL=true MODPATH="$T/mod" "$SH" -c '
		ui_print() { echo "$1"; }; abort() { echo "ABORT $1"; exit 1; }; MODULE_HOT_INSTALL_REQUEST=no
		. "$MODPATH/customize.sh"; echo "hot=$MODULE_HOT_INSTALL_REQUEST"' ) > "$T/out" 2>&1 || fail "customize.sh: $(cat "$T/out")"
}
reboot() {  # ksud: modules marked for removal go first, by their own uninstall.sh
	for m in "$A"/modules/*/; do [ -e "$m/remove" ] || continue; sh "$m/uninstall.sh"; rm -rf "$m"; done
}
kept() { grep -q '^cfg_debug_log=1' "$A/krisusfs/config.sh" && [ "$(cat "$A/krisusfs/custom_sus_path.txt")" = /sdcard/mine ]; }

stage; old; install
kept || fail "the settings or lists were not taken over"
[ -e "$A/modules/krisufs/remove" ] && [ -e "$A/modules/krisufs/disable" ] || fail "the old module stays active"
grep -q '^hot=no' "$T/out" || fail "a hot install next to the old module: $(cat "$T/out")"
reboot
[ ! -e "$A/modules/krisufs" ] && [ ! -e "$A/krisufs" ] && kept || fail "after the reboot: $(ls "$A" "$A/modules")"

# an update of KriSUSFS itself: the newer settings win, nothing is copied back
sed -i 's/^cfg_debug_log=1/cfg_debug_log=0/' "$A/krisusfs/config.sh"; install
grep -q '^cfg_debug_log=0' "$A/krisusfs/config.sh" && grep -q '^hot=true' "$T/out" || fail "an ordinary update"

# KriSUSFS already set up and KriSUFS flashed again: its settings do not replace the current ones
old; install
grep -q '^cfg_debug_log=0' "$A/krisusfs/config.sh" && [ -e "$A/modules/krisufs/remove" ] || fail "KriSUFS beside a set-up KriSUSFS"

# data dir left behind by a removed KriSUFS: taken over, then dropped
stage; old; rm -rf "$A/modules/krisufs"; install
kept && [ ! -e "$A/krisufs" ] || fail "a left-over data dir"

# the copy fails: the old data stays, the old module is only switched off
stage; old; printf '#!/bin/sh\ncase "$1" in -af) exit 1 ;; esac\nexec /bin/cp "$@"\n' > "$T/cp"; chmod 0755 "$T/cp"
PATH="$T:$PATH" install; rm -f "$T/cp"
[ -s "$A/krisufs/custom_sus_path.txt" ] && [ ! -e "$A/modules/krisufs/remove" ] && [ -e "$A/modules/krisufs/disable" ] || fail "a failed copy loses the old settings"
install   # the next try has to make up for it, and only then may the old data go
kept && [ -e "$A/modules/krisufs/remove" ] && [ ! -e "$A/krisusfs/.krisufs_not_taken_over" ] || fail "the second try after a failed copy: $(cat "$T/out")"
reboot; kept && [ ! -e "$A/krisufs" ] || fail "after the second try"

# killed in the middle of the copy: what lies aside is not mistaken for the settings
stage; old; mkdir -p "$A/krisusfs.new"; : > "$A/krisusfs.new/config.sh"; install
kept && [ ! -e "$A/krisusfs.new" ] || fail "an interrupted copy"

# KriSUFS flashed after KriSUSFS: its installer knows nothing of the new id, the next boot switches it off
rm -rf "$A/modules/krisufs"; mkdir -p "$A/modules/krisufs" "$A/modules/krisusfs"; cp "$T/mod/"*.sh "$A/modules/krisusfs/"
sh "$A/modules/krisusfs/post-fs-data.sh" >/dev/null 2>&1 || :
[ -e "$A/modules/krisufs/disable" ] || fail "KriSUFS runs beside KriSUSFS"

# a phone that never had it
stage; install
[ -f "$A/krisusfs/config.sh" ] && [ ! -e "$A/krisufs" ] && grep -q '^hot=true' "$T/out" && ! grep -q KriSUFS "$T/out" || fail "a clean install: $(cat "$T/out")"

# uninstalling drops both data dirs, but not the one of a KriSUFS that is still installed
mkdir -p "$A/krisufs"; sh "$T/mod/uninstall.sh"; [ ! -e "$A/krisusfs" ] && [ ! -e "$A/krisufs" ] || fail "uninstall leaves data"
mkdir -p "$A/krisufs" "$A/modules/krisufs"; sh "$T/mod/uninstall.sh"; [ -e "$A/krisufs" ] || fail "uninstall took the data of the old module"

echo "PASS former name: settings taken over, one module after the reboot"
