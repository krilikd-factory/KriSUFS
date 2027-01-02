#!/bin/sh
# Runs the boot scripts in a scratch folder with stubbed tools and checks that a setting another
# module of the stack owns is left to that module.
#   sh tests/stack_owners.sh
set -eu
ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
fail() { echo "FAIL stack owners: $*" >&2; exit 1; }

M="$T/adb/modules"; B="$T/adb/ksu/bin"
mkdir -p "$M/krisusfs" "$B" "$T/adb/krisusfs" "$T/sd/Android"
for f in utils.sh boot-completed.sh post-boot.sh; do
  sed -e "s#/data/adb#$T/adb#g" -e "s#/data/local#$T/local#g" -e "s#/storage/emulated/0#$T/sd#g" \
    "$ROOT/$f" > "$M/krisusfs/$f"
done
mv "$M/krisusfs/post-boot.sh" "$M/krisusfs/late.sh"
: > "$M/krisusfs/post-boot.sh"
sed -e 's/^cfg_debug_log=.*/cfg_debug_log=1/' "$ROOT/config.sh" > "$T/adb/krisusfs/config.sh"
# Every stub writes its name and arguments to the same list.
for c in susfs logcat resetprop inotifyd; do printf '#!/bin/sh\necho "%s $*" >> "%s/calls"\n' "$c" "$T" > "$B/$c"; done
printf '#!/bin/sh\necho "ksud $*" >> "%s/calls"\n' "$T" > "$T/adb/ksud"
printf '#!/bin/sh\n[ "$1" = persist.logd.size ] && cat "%s/logd_size" 2>/dev/null\n' "$T" > "$B/getprop"
chmod +x "$B"/* "$T/adb/ksud"

module() { # <id> <managedFeatures or nothing>
  mkdir -p "$M/$1"
  { echo "id=$1"; [ -z "${2:-}" ] || echo "managedFeatures=$2"; } > "$M/$1/module.prop"
}
set_cfg() { sed -i "s/^$1=[^ ]*/$1=$2/" "$T/adb/krisusfs/config.sh"; }
boot_completed() { : > "$T/calls"; : > "$T/adb/krisusfs/logs.txt"; sh "$M/krisusfs/boot-completed.sh"; wait; }
late_stage() { : > "$T/calls"; sh "$M/krisusfs/late.sh"; }
called() { grep -qxF -- "$1" "$T/calls"; }

# ---- kernel_umount belongs to the module that declares it ----
module krisusfs; module other su_compat,kernel_umount_extra,kernel_umount2,2kernel_umount
set_cfg cfg_kernel_umount 0
boot_completed
called 'ksud feature set kernel_umount 0' || fail "without an owner the switch is not applied"
for v in kernel_umount su_compat,kernel_umount 'avc_spoof, kernel_umount'; do
  module krizygisk "$v"
  boot_completed
  grep -q 'feature set kernel_umount' "$T/calls" && fail "kernel_umount was written over its owner ($v)"
  called 'ksud feature set su_compat 1' || fail "the other features were dropped as well"
  grep -q 'owned by krizygisk' "$T/adb/krisusfs/logs.txt" || fail "the log does not name the owner"
done
for f in disable remove; do
  : > "$M/krizygisk/$f"
  boot_completed
  called 'ksud feature set kernel_umount 0' || fail "an owner with a $f file still holds kernel_umount"
  rm -f "$M/krizygisk/$f"
done

# ---- the logcat size stays with KriSUSFS: logd takes none from the property AutoSystemBoost sets ----
boot_completed
called 'logcat -G 256K' || fail "without AutoSystemBoost the log is not resized"
module AutoSystemBoost
echo 32K > "$T/logd_size"
boot_completed
called 'logcat -G 256K' || fail "the shrink switch does nothing next to AutoSystemBoost"
set_cfg cfg_shrink_log 0
boot_completed
grep -q '^logcat -G' "$T/calls" && fail "the log was resized with the switch off"

# ---- the phantom-process limit follows AutoSystemBoost while it is enabled ----
phantom='resetprop -n persist.sys.fflag.override.settings_enable_monitor_phantom_procs false'
set_cfg cfg_hide_ksu_dirs 0
: > "$M/AutoSystemBoost/disable"
late_stage
called "$phantom" || fail "a disabled AutoSystemBoost still holds the phantom-process limit"
rm -f "$M/AutoSystemBoost/disable"
late_stage
called "$phantom" && fail "the phantom-process choice made in AutoSystemBoost was overridden"
grep -q '^ksud module config set override.description' "$T/calls" || fail "the late stage stopped early"

# ---- ro.oem_unlock_supported is a property: KRINTEGRITY (adb_disabler) sets it when installed ----
printf '#!/bin/sh\necho "resetprop $*" >> "%s/calls"\n[ "$*" = ro.oem_unlock_supported ] && echo 1\nexit 0\n' "$T" > "$B/resetprop"
oem='resetprop -n ro.oem_unlock_supported 0'
late_stage
called "$oem" || fail "standalone, the OEM-unlock state is not hidden"
module krintegrity
late_stage
called "$oem" && fail "ro.oem_unlock_supported was set over KRINTEGRITY"
: > "$M/krintegrity/disable"
late_stage
called "$oem" || fail "a disabled KRINTEGRITY still holds ro.oem_unlock_supported"
rm -rf "$M/krintegrity"

echo "PASS stack owners: kernel_umount, the phantom-process limit and ro.oem_unlock_supported are left to the enabled module that sets them, the log size is not"
