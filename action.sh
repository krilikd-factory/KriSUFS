#!/system/bin/sh
# KriSUSFS — action button: print a quick status snapshot.
# shellcheck shell=sh disable=SC2154
MODDIR=${0%/*}
SUSFS=/data/adb/ksu/bin/susfs
PERSIST=/data/adb/krisusfs
[ -f "${MODDIR}/utils.sh" ] && . "${MODDIR}/utils.sh"
[ -f "${PERSIST}/config.sh" ] && . "${PERSIST}/config.sh"

echo "  👁  KriSUSFS  $(grep -m1 '^version=' "${MODDIR}/module.prop" | cut -d= -f2)"
echo "  ─────────────────────────────"
echo "  SUSFS      : $("${SUSFS}" show version 2>/dev/null) ($("${SUSFS}" show variant 2>/dev/null))"
echo "  Features   : $("${SUSFS}" show enabled_features 2>/dev/null | wc -l) enabled"
echo "  Kernel     : $(awk '{print $3}' /proc/version 2>/dev/null)"
echo "  Device     : $(resetprop ro.product.manufacturer 2>/dev/null) $(resetprop ro.product.model 2>/dev/null)"
echo "  Android    : $(resetprop ro.build.version.release 2>/dev/null) (API $(resetprop ro.build.version.sdk 2>/dev/null))"
echo "  Boot state : $(resetprop ro.boot.verifiedbootstate 2>/dev/null) / locked=$(resetprop ro.boot.flash.locked 2>/dev/null)"
echo "  ..5.u.S    : $([ -e /storage/emulated/0/..5.u.S ] && echo 'LEAK ⚠' || echo 'clean ✅')"
echo "  uname      : $(uname -r)"
echo "  ─────────────────────────────"
echo "  Open the WebUI for full control."
