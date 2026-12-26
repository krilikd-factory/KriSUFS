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
sus_mount()     { "${SUSFS}" add_sus_mount "$1" 2>/dev/null && ksufs_log "[sus_mount] $1"; }
sus_map()       { "${SUSFS}" add_sus_map "$1" 2>/dev/null && ksufs_log "[sus_map] $1"; }
set_uname()     { "${SUSFS}" set_uname "$1" "$2" 2>/dev/null && ksufs_log "[uname] $1 | $2"; }
kernel_umount() {
	"${KSUD}" kernel umount add -f 2 "$1" 2>/dev/null && ksufs_log "[kumount] $1"
}

# Does the installed susfs CLI expose a given verb? (cached; safe no-op probe)
_SUSFS_VERBS=''
susfs_supports() {
	[ -n "${_SUSFS_VERBS}" ] || _SUSFS_VERBS=$({ "${SUSFS}"; "${SUSFS}" --help; "${SUSFS}" help; } 2>&1)
	case "${_SUSFS_VERBS}" in *"$1"*) return 0 ;; *) return 1 ;; esac
}

# --- KRILIKD stack coordination ----------------------------------------------
# KriSUFS is one piece of the stack (KRILIKD kernel + KriZygisk + ASB +
# KRINTEGRITY). Android property / security-patch spoofing is the attestation
# layer's job. When that layer is installed and enabled we DEFER all prop
# spoofing to it, so two modules never fight over the same resetprop. Standalone,
# KriSUFS still does its own, so it is useful on its own too.
#   The attestation layer = KRINTEGRITY (or its upstream parts that OWN boot /
#   build properties: specter, playintegrityfork). tricky_store is NOT counted:
#   it handles keystore/TEE attestation, not system properties.
stack_props_owned() {
	for m in krintegrity specter playintegrityfork; do
		[ -d "${MODULES_DIR}/${m}" ] && [ ! -f "${MODULES_DIR}/${m}/disable" ] && return 0
	done
	return 1
}

# Which enabled module declares a KernelSU feature as its own (managedFeatures in its
# module.prop)? Prints the module id, fails when nobody does.
feature_owner() {   # <feature>
	for _fo in $(grep -lE "^managedFeatures=(.*[^a-z_])?$1([^a-z_]|\$)" "${MODULES_DIR}"/*/module.prop 2>/dev/null); do
		_fo=${_fo%/module.prop}
		[ -f "${_fo}/disable" ] || [ -f "${_fo}/remove" ] || { echo "${_fo##*/}"; return 0; }
	done
	return 1
}

# AutoSystemBoost has its own user-facing settings for some of what KriSUFS also sets; while it
# runs, those are the ones that count.
asb_enabled() {
	_ab="${MODULES_DIR}/AutoSystemBoost"
	[ -d "${_ab}" ] && [ ! -f "${_ab}/disable" ] && [ ! -f "${_ab}/remove" ]
}
# With its log feature off ASB sets no size, and then the KriSUFS switch still applies.
asb_owns_log_size() { asb_enabled && [ -n "$(getprop persist.logd.size 2>/dev/null)" ]; }

# --- stable, KMI-consistent uname (cached in config.sh) ----------------------
# Spoof uname -r to a stock-looking GKI string whose android<rel>-<sublevel>
# MATCHES /proc/version's KMI (a mismatched sublevel is itself a detector trigger),
# and keep it STABLE across reboots (per-boot randomisation defeats caches and
# "install & forget"). set_uname cannot rewrite /proc/version, so its localversion
# token stays — that is a kernel-build concern, not KriSUFS's.
ensure_uname_cache() {
	_kver=$(awk '{print $3}' /proc/version 2>/dev/null | grep -oE '^[0-9]+\.[0-9]+\.[0-9]+')
	[ -n "${_kver}" ] || return 0
	_and=$(grep -oE 'android[0-9]+-[0-9]+' /proc/version 2>/dev/null | head -n 1)
	# expected release prefix for THIS kernel (keeps the real android<rel>-<sublevel>)
	if [ -n "${_and}" ]; then _want="${_kver}-${_and}-g"; else _want="${_kver}-g"; fi
	# reuse the cached release while it still matches that prefix (no per-boot drift)
	case "${CFG_UNAME_REL}" in "${_want}"*) return 0 ;; esac
	_uuid=$(cat /proc/sys/kernel/random/uuid 2>/dev/null | tr -d '-')
	_gh=$(printf '%s' "${_uuid}" | cut -c1-8); _gh=${_gh:-0a1b2c3d}
	_ab=$(printf '%s' "${_uuid}" | tr -cd '0-9' | cut -c1-11); while [ "${#_ab}" -lt 11 ]; do _ab="${_ab}0"; done
	CFG_UNAME_REL="${_want}${_gh}-ab${_ab}"
	CFG_UNAME_VER="#1 SMP PREEMPT $(resetprop ro.build.date 2>/dev/null | tr -s ' ')"
	sed -i "s|^CFG_UNAME_REL=.*|CFG_UNAME_REL='${CFG_UNAME_REL}'|" "${PERSIST}/config.sh" 2>/dev/null
	sed -i "s|^CFG_UNAME_VER=.*|CFG_UNAME_VER='${CFG_UNAME_VER}'|" "${PERSIST}/config.sh" 2>/dev/null
}

# --- module & map hiding (lightest path: surgical SUSFS, no per-app umount) ---
# Hide the stack's own zygisk libraries from /proc/self/maps scanners.
# Best-effort: sus_map keys on the file's dev+inode, so it covers payloads mapped
# directly from modules/*/zygisk/*.so. It cannot catch libs loaded via memfd/anon
# mappings, nor an injected loader that lives outside that path — those need a
# loader-specific lever (a KriZygisk concern), not a wider sus_map here.
hide_zygisk_maps() {
	for so in "${MODULES_DIR}"/*/zygisk/*.so; do
		[ -f "${so}" ] && sus_map "${so}"
	done
}

# Hide the stack's own module/bind mounts (and, optionally, the ColorOS oplusex
# overlays) from app-visible /proc/self/mountinfo WITHOUT unmounting them — pure
# cosmetic line-suppression, so the mount stays live and files stay accessible.
# This is the clean primitive for the "Umount modules = OFF" (lightest) setup;
# it needs susfs add_sus_mount. If the installed CLI lacks it, this is a safe
# no-op (we never sus_path an OEM file — that breaks it and does not clear the
# mountinfo line).
hide_module_mounts() {
	if ! susfs_supports add_sus_mount; then
		ksufs_log "module-mounts: susfs CLI has no add_sus_mount -> skipped (keep it surgical, nothing broken)"
		return 0
	fi
	# the stack's own bind mounts (root field under /adb/… e.g. ASB/KriZygisk on OEM my_* partitions).
	# mountinfo fields 4 (root) and 5 (mount point) are at fixed positions, before the optional fields.
	awk '$4 ~ /^\/adb\//{print $5}' /proc/self/mountinfo 2>/dev/null \
		| sort -u | while IFS= read -r mp; do [ -n "${mp}" ] && sus_mount "${mp}"; done
	# optional cosmetic: ColorOS oplusex overlays (genuine stock false positive in Native Detector)
	if [ "${cfg_hide_oplusex_overlays}" = "1" ]; then
		awk '{for(i=6;i<=NF;i++) if($i=="-"){ft=$(i+1);break}} ft=="oplus_overlay"{print $5}' /proc/self/mountinfo 2>/dev/null \
			| sort -u | while IFS= read -r mp; do [ -n "${mp}" ] && sus_mount "${mp}"; done
	fi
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
