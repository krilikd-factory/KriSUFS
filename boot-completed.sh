#!/system/bin/sh
# KriSUSFS — boot-completed stage. Flip the KernelSU features (they are only
# honoured once ksud is up) and launch the late path-hiding pass.
# shellcheck shell=sh disable=SC2154
MODDIR=${0%/*}
KSUD=/data/adb/ksud
PERSIST=/data/adb/krisusfs

[ -f "${MODDIR}/utils.sh" ] && . "${MODDIR}/utils.sh"
[ -f "${PERSIST}/config.sh" ] && . "${PERSIST}/config.sh"

ksu_feature() {   # <name> <0|1>
	if [ "$2" = "1" ]; then "${KSUD}" feature set "$1" 1 2>/dev/null
	else "${KSUD}" feature set "$1" 0 2>/dev/null; fi
}
ksu_feature su_compat     "${cfg_su_compat}"
# KriZygisk picks who unmounts for apps (the kernel or itself) and sets this feature to match.
# Writing our own value after it left nobody, or both, doing the work until Zygote restarted.
if _owner=$(feature_owner kernel_umount); then
	ksufs_log "kernel_umount: owned by ${_owner}"
else
	ksu_feature kernel_umount "${cfg_kernel_umount}"
fi
ksu_feature selinux_hide  "${cfg_selinux_hide}"
# AVC spoof: the working lever on KernelSU-Next is the native ksud feature
# (ID 10003). The susfs enable_avc_log_spoofing call in post-fs-data is kept as a
# fallback for kernels that compile that susfs feature instead.
ksu_feature avc_spoof     "${cfg_avc_log_spoof}"
"${KSUD}" feature save 2>/dev/null

# shrink the logcat ring buffer: small enough to limit a scraper's window, but not
# so small it starves AutoSystemBoost's log-based features (64K did; 256K is the
# stack-friendly floor). Runs next to ASB as well: it only sets persist.logd.size, which logd
# ignores on phones since Android 13, so this command is what really sets the buffer.
[ "${cfg_shrink_log}" = "1" ] && logcat -G 256K 2>/dev/null

# hide the adb control socket
[ "${cfg_hide_adb_socket}" = "1" ] && sus_path_loop "/dev/socket/adbd"

update_desc "Waiting for late stage ⏱️"

# late path-hiding pass (backgrounded): core hiding runs at once, the /sdcard sweep waits for unlock
sh "${MODDIR}/post-boot.sh" &

ksufs_log "boot-completed done"
