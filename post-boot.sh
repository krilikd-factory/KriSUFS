#!/system/bin/sh
# KriSUSFS — late stage, launched in the background from boot-completed.sh.
# Two parts, on purpose:
#   Part 1 needs nothing from /sdcard and runs AT ONCE, so /data/adb and the other
#     storage-independent root tells are hidden the moment ksud is up.
#   Part 2 is the /sdcard marker sweep and the inotify watches. On an FBE device
#     primary storage mounts only after the first unlock, which can be far later
#     than boot, so it waits generously for /sdcard — and because it is Part 2 it
#     never holds Part 1 up.
# shellcheck shell=sh disable=SC2154
MODDIR=${0%/*}
SUSFS=/data/adb/ksu/bin/susfs
PERSIST=/data/adb/krisusfs
SD=/storage/emulated/0

[ -f "${MODDIR}/utils.sh" ] && . "${MODDIR}/utils.sh"
[ -f "${PERSIST}/config.sh" ] && . "${PERSIST}/config.sh"

_load() {   # <file> <fn>
	[ -f "$1" ] || return 0
	while IFS= read -r line || [ -n "${line}" ]; do
		case "${line}" in ''|\#*|' '*) continue ;; esac
		"$2" "${line}"
	done <"$1"
}

# ============================================================================
# Part 1 — storage-independent; runs immediately (no /sdcard needed).
# ============================================================================

# re-apply property spoofing after boot (some props are re-set late by vendor init);
# deferred to KRINTEGRITY when it is part of the stack.
if stack_props_owned; then
	ksufs_log "props: deferred to KRINTEGRITY"
else
	[ "${cfg_spoof_props}" = "1" ] && spoof_props
	[ "${cfg_spoof_patch_os}" = "1" ] && spoof_patch_os
	[ "${cfg_spoof_patch_vendor}" = "1" ] && spoof_patch_vendor
fi

# Package visibility is not a SUSFS path problem. KRINTEGRITY remains the sole
# HMA-OSS writer; KriSUSFS only hands it Duck and asks for a refresh once when
# the target was actually added. Root-manager, native-root, LSPosed and
# dangerous-app entries are covered by the owner's root_apps/xposed/sus_apps
# presets, never by ENOENT-ing their APKs for the whole device.
if stack_hma_target_handoff; then
	sh "${KRINTEGRITY_HMA_FEATURE}" >/dev/null 2>&1 &
fi

# ---- hide /data/adb — the single most reliable app-visible root tell --------
# /data is o+x, so any uid>=10000 app can stat /data/adb; on a stock device that
# path does not exist. add_sus_path_loop ENOENTs it for umounted app procs and
# re-applies on zygote spawn. Costs nothing until an app actually probes it. It
# needs NO /sdcard, so it must run before (never behind) the storage wait.
[ "${cfg_hide_data_adb}" = "1" ] && sus_path_loop "/data/adb"

# ---- /data/local/tmp: owner, mode and inode as on a stock phone -------------
if [ "${cfg_stock_tmp}" = "1" ]; then stock_shell_tmp; else rm -f "${PERSIST}/.tmp_ino"; fi

# ---- hide /data/local/tmp entries ------------------------------------------
# The boot pass hides what is there now; an inotify watch hides what appears later (reports, imports
# and logs other modules write while the phone runs), so nothing waits for the next reboot.
if [ "${cfg_hide_tmp}" = "1" ]; then
	: >"${PERSIST}/.tmp_hidden"
	for i in /data/local/tmp/*; do
		[ -e "${i}" ] && ! kept_visible "${i}" && sus_path_loop "${i}" && echo "${i##*/}" >>"${PERSIST}/.tmp_hidden"
	done
	# n = created; moved in is y in busybox and m in toybox's own help, so both are asked for (the
	# handler skips a name that is not there)
	inotifyd "${MODDIR}/hide_new_tmp.sh" /data/local/tmp:nmy 2>/dev/null &
fi

# ---- leftovers of other root tools ------------------------------------------
[ "${cfg_hide_tool_traces}" = "1" ] && hide_tool_traces

# /data/local hardly ever changes. If /data/local/tmp is made anew it has another inode and the watch
# above is on the deleted one; if a tool leaves its folder here, it should not wait for a reboot.
if [ "${cfg_stock_tmp}" = "1" ] || [ "${cfg_hide_tmp}" = "1" ] || [ "${cfg_hide_tool_traces}" = "1" ]; then
	inotifyd "${MODDIR}/watch_data_local.sh" /data/local:nmy 2>/dev/null &
fi

# ---- loop devices of the modules image, custom ROM leftovers ------------------
[ "${cfg_hide_module_loops}" = "1" ] && hide_module_loops
[ "${cfg_hide_rom_traces}" = "1" ] && hide_rom_traces

# ---- user custom lists ------------------------------------------------------
_load "${PERSIST}/custom_sus_path.txt"      sus_path
_load "${PERSIST}/custom_sus_path_loop.txt" sus_path_loop
_load "${PERSIST}/custom_sus_map.txt"       sus_map
_load "${PERSIST}/custom_kernel_umount.txt" kernel_umount
grep -q '^[^# ]' "${PERSIST}/custom_kernel_umount.txt" 2>/dev/null && /data/adb/ksud kernel notify-module-mounted 2>/dev/null

# ---- hide the stack's own zygisk libraries from /proc/self/maps --------------
[ "${cfg_hide_zygisk_maps}" = "1" ] && hide_zygisk_maps

# ---- hide the stack's own dex/odex/oat/vdex/art/jar from /proc/self/maps (OFF by default) ----
# Defensive: no confirmed app-visible dex leak from the stack; needs add_sus_map (safe no-op otherwise).
[ "${cfg_hide_dex_maps}" = "1" ] && hide_dex_maps

# ---- hide genuine framework-RRO idmaps from /proc/self/maps (cosmetic; needs add_sus_map) ----
# /data/resource-cache is device-encrypted but present at boot, so this belongs in Part 1 (no /sdcard).
[ "${cfg_hide_overlay_idmap}" = "1" ] && hide_overlay_idmaps

# ---- hide the stack's own module/bind mounts (surgical; needs add_sus_mount) -
[ "${cfg_hide_module_mounts}" = "1" ] && hide_module_mounts

# ---- priority uid filter: all apps (optional) or the root tools ---------------
# One or the other: a second call replaces the list of the first.
if [ "${cfg_uid_filter}" = "1" ] && [ -f /data/system/packages.list ]; then
	pkgs=$(awk '$2 >= 10000 {p=p (p?",":"") $1} END{print p}' /data/system/packages.list)
	[ -n "${pkgs}" ] && "${SUSFS}" set_priority_uid_filter "${pkgs}" 2>/dev/null
elif [ "${cfg_hide_tool_uids}" = "1" ]; then
	hide_tool_uids
fi

# ---- small property tweaks --------------------------------------------------
# ASB sets the phantom-process monitor through the global setting. Android reads that first and
# falls back to this property, so written next to ASB it only undid ASB's "stock" choice.
[ "${cfg_disable_child_restrict}" = "1" ] && ! asb_enabled &&
	resetprop -n persist.sys.fflag.override.settings_enable_monitor_phantom_procs false 2>/dev/null
# a property: KRINTEGRITY (adb_disabler) owns it when installed, so it is never set twice
[ "${cfg_hide_oem_unlock}" = "1" ] && ! stack_props_owned && rprop_if ro.oem_unlock_supported 0

update_date
# Global resetprop commit — but NOT when the attestation layer owns props: a late
# `-c --force` can flush/race KRINTEGRITY's just-set attestation properties.
stack_props_owned || resetprop -c --force 2>/dev/null
update_desc "Active ✅"
ksufs_log "post-boot: core hiding up; waiting for /sdcard"

# ============================================================================
# Part 2 — needs /sdcard mounted (FBE: only after the first unlock).
# wait_sdcard sleeps on the unlock property event (utils.sh) and falls back to a
# check every 2 s only where resetprop has no -w. Gives up after 30 min; the next
# boot re-runs this stage regardless.
# ============================================================================
if ! wait_sdcard "${SD}"; then
	ksufs_log "post-boot: /sdcard not mounted after wait; marker sweep + watches skipped until next boot"
	exit 0
fi

# ---- remove the "..5.u.S" susfs marker (one-shot; narrow watches below) ------
# We deliberately do NOT inotify-watch the /sdcard ROOT: that fires on EVERY file
# created anywhere on primary storage (every photo/download/app write) — a real
# battery/latency cost for a marker that is created once at boot. The boot sweep
# here plus the 3 narrow Android/{data,media,obb} watches cover the leak paths.
rm -rf "${SD}/..5.u.S" "${SD}/Android/data/..5.u.S" "${SD}/Android/media/..5.u.S" "${SD}/Android/obb/..5.u.S" 2>/dev/null

# ---- hide KernelSU manager directories on /sdcard ---------------------------
if [ "${cfg_hide_ksu_dirs}" = "1" ]; then
	sh "${MODDIR}/remove_markers.sh"
	for sub in data media obb; do
		inotifyd "${MODDIR}/remove_markers.sh" "${SD}/Android/${sub}":n 2>/dev/null &
	done
fi

# ---- hide non-standard /sdcard/Android entries (not data/media/obb) ----------
if [ "${cfg_hide_sdcard}" = "1" ]; then
	for i in "${SD}"/Android/*; do
		case "${i##*/}" in data|media|obb) continue ;; esac
		[ -e "${i}" ] && ! kept_visible "${i}" && sus_path_loop "${i}"
	done
fi

# ---- hide well-known root/analysis-tool traces in the /sdcard ROOT -----------
# Detectors enumerate primary storage for tell-tale tool folders (e.g. MT
# Manager's /sdcard/MT2). These sit at the /sdcard root, so the Android/* sweep
# above never reaches them. Only hide entries that actually exist; add your own
# tools to custom_sus_path_loop.txt (WebUI -> "Свои пути"): add_sus_path runs before /sdcard is there.
if [ "${cfg_hide_sdcard}" = "1" ]; then
	for name in MT2; do
		[ -e "${SD}/${name}" ] && ! kept_visible "${SD}/${name}" && sus_path_loop "${SD}/${name}"
	done
fi

# ---- custom-recovery folders in the /sdcard ROOT ----------------------------
# A recovery leaves its backups and logs here; they are hidden, never deleted (they are the user's).
if [ "${cfg_hide_recovery}" = "1" ]; then
	for name in TWRP Fox OrangeFox PBRP; do
		[ -e "${SD}/${name}" ] && ! kept_visible "${SD}/${name}" && sus_path_loop "${SD}/${name}"
	done
fi

ksufs_log "post-boot: /sdcard swept, watches up"
