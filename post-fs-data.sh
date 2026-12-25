#!/system/bin/sh
# KriSUFS — early stage. Enable the SUSFS features that must be in place before
# zygote and apps start, so nothing caches the unhidden state.
# shellcheck shell=sh disable=SC2154
MODDIR=${0%/*}
SUSFS=/data/adb/ksu/bin/susfs
DEST_BIN=/data/adb/ksu/bin
PERSIST=/data/adb/krisufs

[ -f "${MODDIR}/utils.sh" ] && . "${MODDIR}/utils.sh"
[ -f "${PERSIST}/config.sh" ] && . "${PERSIST}/config.sh"

# restore the SUSFS CLI (a manager update can wipe /data/adb/ksu/bin)
[ -f "${PERSIST}/susfs" ] && { cp -pf "${PERSIST}/susfs" "${DEST_BIN}/susfs"; chmod 0755 "${DEST_BIN}/susfs"; ln -sf "${DEST_BIN}/susfs" "${DEST_BIN}/ksu_susfs"; }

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

# ---- uname spoof ------------------------------------------------------------
if [ "${cfg_custom_uname}" = "1" ]; then
	set_uname "${cfg_uname_release:-default}" "${cfg_uname_version:-default}"
elif [ "${cfg_spoof_uname}" = "1" ]; then
	kver=$(awk '{print $3}' /proc/version 2>/dev/null | grep -oE '^[0-9]+\.[0-9]+\.[0-9]+')
	uver="#1 SMP PREEMPT $(resetprop ro.build.date 2>/dev/null | tr -s ' ')"
	variant=$("${SUSFS}" show variant 2>/dev/null)
	rnd() { shuf -i "$1"-"$2" -n 1 2>/dev/null || echo "$1"; }
	if [ "${variant}" = "GKI" ]; then
		kmi=$(/data/adb/ksud boot-info current-kmi 2>/dev/null | cut -d'-' -f1)
		urel="${kver}-${kmi}-$(rnd 1 9)-g$(rnd 10000000 99999999)-ab$(rnd 10000000 99999999)"
	else
		urel="${kver}-g$(rnd 10000000 99999999)"
	fi
	set_uname "${urel}" "${uver}"
fi

# ---- property + security-patch spoof (early pass) ---------------------------
# Deferred to KRINTEGRITY when it is part of the stack (it owns attestation props).
if stack_props_owned; then
	ksufs_log "props: deferred to KRINTEGRITY"
else
	[ "${cfg_spoof_props}" = "1" ] && spoof_props
	[ "${cfg_spoof_patch_os}" = "1" ] && spoof_patch_os
	[ "${cfg_spoof_patch_vendor}" = "1" ] && spoof_patch_vendor
fi

ksufs_log "post-fs-data done"
