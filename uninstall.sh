#!/system/bin/sh
# KriSUSFS — uninstall. Leave the SUSFS CLI in place (other modules may use it)
# but drop KriSUSFS's persistent data. shellcheck shell=sh
PERSIST=/data/adb/krisusfs
rm -rf "${PERSIST}" 2>/dev/null
# the data dir of the former name (KriSUFS), unless that module is still installed
[ -d /data/adb/modules/krisufs ] || rm -rf /data/adb/krisufs 2>/dev/null
:
