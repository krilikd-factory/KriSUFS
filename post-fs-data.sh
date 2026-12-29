#!/system/bin/sh
# KriSUSFS — early stage. Enable the SUSFS features that must be in place before
# zygote and apps start, so nothing caches the unhidden state.
# shellcheck shell=sh disable=SC2154
MODDIR=${0%/*}
SUSFS=/data/adb/ksu/bin/susfs
DEST_BIN=/data/adb/ksu/bin
PERSIST=/data/adb/krisusfs

[ -f "${MODDIR}/utils.sh" ] && . "${MODDIR}/utils.sh"
[ -f "${PERSIST}/config.sh" ] && . "${PERSIST}/config.sh"

# restore the SUSFS CLI (a manager update can wipe /data/adb/ksu/bin), but never
# downgrade a richer one already in place — e.g. a CLI that exposes add_sus_mount.
if [ -f "${PERSIST}/susfs" ]; then
	_need=0
	[ -x "${DEST_BIN}/susfs" ] || _need=1
	if [ "${_need}" = "0" ] && "${PERSIST}/susfs" 2>&1 | grep -q add_sus_mount && ! "${DEST_BIN}/susfs" 2>&1 | grep -q add_sus_mount; then
		_need=1   # upgrade: ours has add_sus_mount, the installed one does not
	fi
	if [ "${_need}" = "1" ]; then
		cp -pf "${PERSIST}/susfs" "${DEST_BIN}/susfs"; chmod 0755 "${DEST_BIN}/susfs"
		ln -sf "${DEST_BIN}/susfs" "${DEST_BIN}/ksu_susfs"
	fi
fi

# fresh logs
: >"${PERSIST}/log.txt" 2>/dev/null
: >"${PERSIST}/logs.txt" 2>/dev/null

# hide sus mounts from non-root procs (do it early so zygote never caches them)
[ "${cfg_hide_sus_mounts}" = "1" ] && "${SUSFS}" hide_sus_mnts_for_non_su_procs 1 2>/dev/null

# spoof avc denials -> hides the 'su' domain from /proc enumeration
[ "${cfg_avc_log_spoof}" = "1" ] && "${SUSFS}" enable_avc_log_spoofing 1 2>/dev/null

# susfs internal logging
if [ "${cfg_debug_log}" = "1" ]; then
	"${SUSFS}" enable_log 1 2>/dev/null
else
	"${SUSFS}" enable_log 0 2>/dev/null
fi

# ---- uname spoof (stable + consistent with /proc/version) -------------------
if [ "${cfg_custom_uname}" = "1" ]; then
	set_uname "${cfg_uname_release:-default}" "${cfg_uname_version:-default}"
elif [ "${cfg_spoof_uname}" = "1" ]; then
	ensure_uname_cache
	set_uname "${CFG_UNAME_REL}" "${CFG_UNAME_VER}"
fi

# ---- boot parameters: /proc/bootconfig or /proc/cmdline without the unlock tells ----
# Early, before zygote and apps can read them. Not a property: done next to KRINTEGRITY as well.
[ "${cfg_spoof_cmdline}" = "1" ] && spoof_cmdline

# ---- property + security-patch spoof (early pass) ---------------------------
# Deferred to KRINTEGRITY when it is part of the stack (it owns attestation props).
if stack_props_owned; then
	ksufs_log "props: deferred to KRINTEGRITY"
else
	[ "${cfg_spoof_props}" = "1" ] && spoof_props
	[ "${cfg_spoof_patch_os}" = "1" ] && spoof_patch_os
	[ "${cfg_spoof_patch_vendor}" = "1" ] && spoof_patch_vendor
fi

# the module under its former name, flashed again after this one: one of the two is enough
_old="${MODDIR%/*}/krisufs"
if [ -d "${_old}" ] && [ ! -f "${_old}/disable" ]; then
	touch "${_old}/disable" 2>/dev/null && ksufs_log "KriSUFS (former name) disabled"
fi

# drop the stale /data/adb/susfs4ksu left by the old susfs4ksu module (never ours);
# only when that module is gone or disabled, so an active one is left alone.
if [ -d /data/adb/susfs4ksu ] && { [ ! -d "${MODDIR%/*}/susfs4ksu" ] || [ -f "${MODDIR%/*}/susfs4ksu/disable" ]; }; then
	rm -rf /data/adb/susfs4ksu 2>/dev/null && ksufs_log "removed stale /data/adb/susfs4ksu"
fi

ksufs_log "post-fs-data done"
