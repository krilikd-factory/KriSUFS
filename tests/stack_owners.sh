#!/bin/sh
# Runs the boot scripts in a scratch folder with stubbed tools and checks that a setting another
# module of the stack owns is left to that module.
#   sh tests/stack_owners.sh
set -eu
ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
fail() { echo "FAIL stack owners: $*" >&2; exit 1; }

M="$T/adb/modules"; B="$T/adb/ksu/bin"
mkdir -p "$M/krisufs" "$B" "$T/adb/krisufs" "$T/sd/Android"
for f in utils.sh boot-completed.sh post-boot.sh; do
  sed -e "s#/data/adb#$T/adb#g" -e "s#/data/local#$T/local#g" -e "s#/storage/emulated/0#$T/sd#g" \
    "$ROOT/$f" > "$M/krisufs/$f"
done
mv "$M/krisufs/post-boot.sh" "$M/krisufs/late.sh"
: > "$M/krisufs/post-boot.sh"
sed -e 's/^cfg_debug_log=.*/cfg_debug_log=1/' "$ROOT/config.sh" > "$T/adb/krisufs/config.sh"
# Every stub writes its name and arguments to the same list.
for c in susfs logcat resetprop inotifyd; do printf '#!/bin/sh\necho "%s $*" >> "%s/calls"\n' "$c" "$T" > "$B/$c"; done
printf '#!/bin/sh\necho "ksud $*" >> "%s/calls"\n' "$T" > "$T/adb/ksud"
printf '#!/bin/sh\n[ "$1" = persist.logd.size ] && cat "%s/logd_size" 2>/dev/null\n' "$T" > "$B/getprop"
chmod +x "$B"/* "$T/adb/ksud"

module() { # <id> <managedFeatures or nothing>
  mkdir -p "$M/$1"
  { echo "id=$1"; [ -z "${2:-}" ] || echo "managedFeatures=$2"; } > "$M/$1/module.prop"
}
set_cfg() { sed -i "s/^$1=[^ ]*/$1=$2/" "$T/adb/krisufs/config.sh"; }
boot_completed() { : > "$T/calls"; : > "$T/adb/krisufs/logs.txt"; sh "$M/krisufs/boot-completed.sh"; wait; }
late_stage() { : > "$T/calls"; sh "$M/krisufs/late.sh"; }
called() { grep -qxF -- "$1" "$T/calls"; }

# ---- kernel_umount belongs to the module that declares it ----
module krisufs; module other su_compat,kernel_umount_extra
set_cfg cfg_kernel_umount 0
boot_completed
called 'ksud feature set kernel_umount 0' || fail "without an owner the switch is not applied"
for v in kernel_umount su_compat,kernel_umount 'avc_spoof, kernel_umount'; do
  module krizygisk "$v"
  boot_completed
  grep -q 'feature set kernel_umount' "$T/calls" && fail "kernel_umount was written over its owner ($v)"
  called 'ksud feature set su_compat 1' || fail "the other features were dropped as well"
  grep -q 'owned by krizygisk' "$T/adb/krisufs/logs.txt" || fail "the log does not name the owner"
done
for f in disable remove; do
  : > "$M/krizygisk/$f"
  boot_completed
  called 'ksud feature set kernel_umount 0' || fail "an owner with a $f file still holds kernel_umount"
  rm -f "$M/krizygisk/$f"
done

# ---- the logcat size follows AutoSystemBoost while it sets one ----
boot_completed
called 'logcat -G 256K' || fail "without AutoSystemBoost the log is not resized"
module AutoSystemBoost
boot_completed
called 'logcat -G 256K' || fail "AutoSystemBoost sets no log size, yet the switch is not applied"
echo 65536 > "$T/logd_size"
boot_completed
grep -q '^logcat -G' "$T/calls" && fail "the log size AutoSystemBoost set was replaced"
: > "$M/AutoSystemBoost/disable"
boot_completed
called 'logcat -G 256K' || fail "a disabled AutoSystemBoost still holds the log size"

# ---- so does the phantom-process limit ----
phantom='resetprop -n persist.sys.fflag.override.settings_enable_monitor_phantom_procs false'
set_cfg cfg_hide_ksu_dirs 0
late_stage
called "$phantom" || fail "a disabled AutoSystemBoost still holds the phantom-process limit"
rm -f "$M/AutoSystemBoost/disable"
late_stage
called "$phantom" && fail "the phantom-process choice made in AutoSystemBoost was overridden"
grep -q '^ksud module config set override.description' "$T/calls" || fail "the late stage stopped early"

echo "PASS stack owners: kernel_umount, the log size and the phantom-process limit are left to the enabled module that sets them"
