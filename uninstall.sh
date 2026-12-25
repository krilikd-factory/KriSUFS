#!/system/bin/sh
# KriSUFS — uninstall. Leave the SUSFS CLI in place (other modules may use it)
# but drop KriSUFS's persistent data. shellcheck shell=sh
PERSIST=/data/adb/krisufs
rm -rf "${PERSIST}" 2>/dev/null
