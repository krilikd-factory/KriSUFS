#!/system/bin/sh
# KriSUFS — boot-completed stage. Flip the KernelSU features (they are only
# honoured once ksud is up) and launch the late path-hiding pass.
# shellcheck shell=sh disable=SC2154
MODDIR=${0%/*}
KSUD=/data/adb/ksud
PERSIST=/data/adb/krisufs

[ -f "${MODDIR}/utils.sh" ] && . "${MODDIR}/utils.sh"
[ -f "${PERSIST}/config.sh" ] && . "${PERSIST}/config.sh"

ksu_feature() {   # <name> <0|1>
	if [ "$2" = "1" ]; then "${KSUD}" feature set "$1" 1 2>/dev/null
	else "${KSUD}" feature set "$1" 0 2>/dev/null; fi
}
ksu_feature su_compat     "${cfg_su_compat}"
ksu_feature kernel_umount "${cfg_kernel_umount}"
ksu_feature selinux_hide  "${cfg_selinux_hide}"
"${KSUD}" feature save 2>/dev/null

# shrink the logcat ring buffer (smaller window for a detector to scrape)
[ "${cfg_shrink_log}" = "1" ] && logcat -G 64K 2>/dev/null

# hide the adb control socket
[ "${cfg_hide_adb_socket}" = "1" ] && sus_path_loop "/dev/socket/adbd"

update_desc "Waiting for late stage ⏱️"

# late path-hiding pass (backgrounded; waits for /sdcard to settle)
sh "${MODDIR}/post-boot.sh" &

ksufs_log "boot-completed done"
