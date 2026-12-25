#!/system/bin/sh
# KriSUFS shared helpers. Sourced by customize.sh and the boot scripts.
# shellcheck shell=sh disable=SC2034,SC2154
PATH=/data/adb/ksu/bin:$PATH
KSUD=/data/adb/ksud
MODULES_DIR=/data/adb/modules
SUSFS=/data/adb/ksu/bin/susfs
PERSIST=/data/adb/krisufs
DEST_BIN=/data/adb/ksu/bin

ksufs_log() {
	[ "${cfg_debug_log}" = "1" ] || return 0
	echo "$1" >>"${PERSIST}/logs.txt"
}

# --- susfs path/mount/map wrappers ------------------------------------------
sus_path()      { "${SUSFS}" add_sus_path "$1" 2>/dev/null && ksufs_log "[sus_path] $1"; }
sus_path_loop() { "${SUSFS}" add_sus_path_loop "$1" 2>/dev/null && ksufs_log "[sus_path_loop] $1"; }
sus_map()       { "${SUSFS}" add_sus_map "$1" 2>/dev/null && ksufs_log "[sus_map] $1"; }
set_uname()     { "${SUSFS}" set_uname "$1" "$2" 2>/dev/null && ksufs_log "[uname] $1 | $2"; }
kernel_umount() {
	"${KSUD}" kernel umount add -f 2 "$1" 2>/dev/null && ksufs_log "[kumount] $1"
}

# --- KRILIKD stack coordination ----------------------------------------------
# KriSUFS is one piece of the stack (KRILIKD kernel + KriZygisk + ASB +
# KRINTEGRITY). Property / security-patch spoofing is KRINTEGRITY's job
# (attestation). When it is installed and enabled we DEFER all prop spoofing to
# it, so two modules never fight over the same resetprop. Standalone, KriSUFS
# still does its own, so it is useful on its own too.
stack_props_owned() {
	[ -d /data/adb/modules/krintegrity ] && [ ! -f /data/adb/modules/krintegrity/disable ]
}

# --- property helpers --------------------------------------------------------
rprop_n() { resetprop -n "$1" "$2"; }
rprop_if() {        # set only if the prop exists and differs
	_cur=$(resetprop "$1")
	[ -z "${_cur}" ] || [ "${_cur}" = "$2" ] || resetprop -n "$1" "$2"
}

spoof_props() {
	rprop_if ro.secure 1
	rprop_if ro.debuggable 0
	rprop_if ro.adb.secure 1
	rprop_if ro.build.type user
	rprop_if ro.build.tags release-keys
	rprop_if ro.build.keys release-keys
	rprop_if ro.boot.verifiedbootstate green
	rprop_if ro.boot.flash.locked 1
	rprop_if ro.boot.veritymode enforcing
	rprop_if ro.boot.vbmeta.device_state locked
	rprop_if vendor.boot.verifiedbootstate green
	rprop_if ro.boot.warranty_bit 0
	rprop_if ro.warranty_bit 0
	rprop_if ro.vendor.warranty_bit 0
	rprop_if ro.secureboot.lockstate locked
	rprop_if ro.boot.realmebootstate green
	rprop_if ro.boot.realme.lockstate 1
	rprop_if persist.sys.usb.config mtp
	resetprop -d service.adb.root 2>/dev/null
	resetprop -d service.adb.tcp.port 2>/dev/null
	# clean fingerprint markers
	_fp=$(resetprop ro.build.fingerprint)
	if [ -n "${_fp}" ]; then
		_nf=$(echo "${_fp}" | sed -e 's/userdebug/user/g' -e 's/test-keys/release-keys/g')
		[ "${_nf}" = "${_fp}" ] || rprop_if ro.build.fingerprint "${_nf}"
	fi
	resetprop -c --force 2>/dev/null
}

# security patch -> an "aged to the 1st/5th" current value (BASIC/DEVICE friendly)
spoof_patch_os() {
	[ -n "${CFG_YEAR}" ] || return 0
	if [ "${CFG_DAY}" -ge 5 ] 2>/dev/null; then
		rprop_if ro.build.version.security_patch "${CFG_YEAR}-${CFG_MONTH}-01"
	elif [ "${CFG_MONTH}" -ge 2 ] 2>/dev/null; then
		rprop_if ro.build.version.security_patch "${CFG_YEAR}-$(printf '%02d' "$((CFG_MONTH-1))")-01"
	else
		rprop_if ro.build.version.security_patch "$((CFG_YEAR-1))-12-01"
	fi
}
spoof_patch_vendor() {
	[ -n "${CFG_YEAR}" ] || return 0
	if [ "${CFG_DAY}" -ge 5 ] 2>/dev/null; then
		rprop_if ro.vendor.build.security_patch "${CFG_YEAR}-${CFG_MONTH}-05"
	elif [ "${CFG_MONTH}" -ge 2 ] 2>/dev/null; then
		rprop_if ro.vendor.build.security_patch "${CFG_YEAR}-$(printf '%02d' "$((CFG_MONTH-1))")-05"
	else
		rprop_if ro.vendor.build.security_patch "$((CFG_YEAR-1))-12-05"
	fi
}

update_date() {
	sed -i "s/^CFG_YEAR=.*/CFG_YEAR='$(date +%Y)'/"  "${PERSIST}/config.sh" 2>/dev/null
	sed -i "s/^CFG_MONTH=.*/CFG_MONTH='$(date +%m)'/" "${PERSIST}/config.sh" 2>/dev/null
	sed -i "s/^CFG_DAY=.*/CFG_DAY='$(date +%d)'/"     "${PERSIST}/config.sh" 2>/dev/null
}

# live module.prop description (status line, like the other house modules)
update_desc() {
	_status=$1
	_ver=$("${SUSFS}" show version 2>/dev/null)
	_variant=$("${SUSFS}" show variant 2>/dev/null)
	_feat=$("${SUSFS}" show enabled_features 2>/dev/null | wc -l)
	_kver=$(awk '{print $3}' /proc/version 2>/dev/null | grep -oE '^[0-9]+\.[0-9]+\.[0-9]+')
	case "${_ver}" in
		v2*) : ;;
		*) _status="Not working ❌" ;;
	esac
	"${KSUD}" module config set override.description \
		"[👁 ${_status} · kernel ${_kver} · SUSFS ${_ver} (${_variant}) · ${_feat} features] Lean SUSFS root-hiding, masonic WebUI." 2>/dev/null
}
