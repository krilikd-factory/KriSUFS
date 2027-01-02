#!/system/bin/sh
# KriSUSFS shared helpers. Sourced by customize.sh and the boot scripts.
# shellcheck shell=sh disable=SC2034,SC2154
PATH=/data/adb/ksu/bin:$PATH
KSUD=/data/adb/ksud
MODULES_DIR=/data/adb/modules
SUSFS=/data/adb/ksu/bin/susfs
PERSIST=/data/adb/krisusfs
DEST_BIN=/data/adb/ksu/bin

ksufs_log() {
	[ "${cfg_debug_log}" = "1" ] || return 0
	echo "$1" >>"${PERSIST}/logs.txt"
}

# --- susfs path/mount/map wrappers ------------------------------------------
# A refusal is logged too ("[tag !] path rc=N"), so a missing entry in logs.txt tells apart a file
# that was not there from one the kernel would not take.
_susfs_do() {   # <tag> <verb> <args...>
	_sd_tag=$1; shift
	if "${SUSFS}" "$@" 2>/dev/null; then
		shift; ksufs_log "[${_sd_tag}] $*"
	else
		_sd_rc=$?; shift; ksufs_log "[${_sd_tag} !] $* rc=${_sd_rc}"; return "${_sd_rc}"
	fi
}
sus_path()      { _susfs_do sus_path add_sus_path "$1"; }
sus_path_loop() { _susfs_do sus_path_loop add_sus_path_loop "$1"; }
sus_mount()     { _susfs_do sus_mount add_sus_mount "$1"; }
sus_map()       { _susfs_do sus_map add_sus_map "$1"; }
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
# KriSUSFS is one piece of the stack (KRILIKD kernel + KriZygisk + ASB +
# KRINTEGRITY). Android property / security-patch spoofing is the attestation
# layer's job. When that layer is installed and enabled we DEFER all prop
# spoofing to it, so two modules never fight over the same resetprop. Standalone,
# KriSUSFS still does its own, so it is useful on its own too.
#   The attestation layer = KRINTEGRITY (or its upstream parts that OWN boot /
#   build properties: specter, playintegrityfork). tricky_store is NOT counted:
#   it handles keystore/TEE attestation, not system properties.
stack_props_owned() {
	for m in krintegrity specter playintegrityfork; do
		[ -d "${MODULES_DIR}/${m}" ] && [ ! -f "${MODULES_DIR}/${m}/disable" ] && return 0
	done
	return 1
}

# The boot parameters are not a property, but they must tell the same story as the boot-state
# properties. When KRINTEGRITY (or specter) owns those and the user turned its boot-state step
# off, the properties show the real state, so /proc/bootconfig is left real as well.
stack_boot_state_off() {
	for _bs_mod in krintegrity specter; do
		_bs_root="${MODULES_DIR}/${_bs_mod}"
		[ -d "${_bs_root}" ] && [ ! -f "${_bs_root}/disable" ] && [ ! -f "${_bs_root}/remove" ] || continue
		for _bs_key in toggle_prop_handler toggle_boot_state_props; do
			_bs_val=$(cat "${MODULES_DIR%/*}/${_bs_mod}/config/val/${_bs_key}.val" 2>/dev/null)
			[ "${_bs_val}" = "0" ] && { echo "${_bs_mod} ${_bs_key}"; return 0; }
		done
		return 1
	done
	return 1
}

# PackageManager visibility belongs to KRINTEGRITY's HMA-OSS integration, not to
# SUSFS path hiding. Hand off only the detector package and let the existing
# owner generate root_apps/xposed/sus_apps presets. Return success only when the
# owner file changed, so the caller triggers at most one refresh per handoff.
stack_hma_target_handoff() {
	for _sh_mod in krintegrity specter; do
		_sh_root="${MODULES_DIR}/${_sh_mod}"
		[ -d "${_sh_root}" ] && [ ! -f "${_sh_root}/disable" ] && [ ! -f "${_sh_root}/remove" ] || continue
		_sh_data="/data/adb/${_sh_mod}"
		_sh_features="${_sh_root}/features/hma.sh"
		[ -d "${_sh_data}" ] && [ -f "${_sh_features}" ] || return 1
		_sh_targets="${_sh_data}/hma_targets.txt"
		_sh_pkg="com.eltavine.duckdetector"
		grep -Fxq "${_sh_pkg}" "${_sh_targets}" 2>/dev/null && return 1
		_sh_tmp="${_sh_targets}.krisusfs.$$"
		if [ -f "${_sh_targets}" ]; then
			cp "${_sh_targets}" "${_sh_tmp}" 2>/dev/null || return 1
		else
			: > "${_sh_tmp}" || return 1
		fi
		printf '%s\n' "${_sh_pkg}" >> "${_sh_tmp}" || { rm -f "${_sh_tmp}"; return 1; }
		if cat "${_sh_tmp}" > "${_sh_targets}" 2>/dev/null; then
			rm -f "${_sh_tmp}"
			chmod 0600 "${_sh_targets}" 2>/dev/null
			KRINTEGRITY_HMA_FEATURE="${_sh_features}"
			export KRINTEGRITY_HMA_FEATURE
			ksufs_log "HMA handoff: ${_sh_pkg} added to ${_sh_mod} detector targets"
			return 0
		fi
		rm -f "${_sh_tmp}"
		return 1
	done
	return 1
}

# Which enabled module declares a KernelSU feature as its own (managedFeatures in its
# module.prop)? Prints the module id, fails when nobody does.
feature_owner() {   # <feature>
	for _fo in $(grep -lE "^managedFeatures=(.*[^a-z0-9_])?$1([^a-z0-9_]|\$)" "${MODULES_DIR}"/*/module.prop 2>/dev/null); do
		_fo=${_fo%/module.prop}
		[ -f "${_fo}/disable" ] || [ -f "${_fo}/remove" ] || { echo "${_fo##*/}"; return 0; }
	done
	return 1
}

ksu_feature() {   # <name> <0|1>
	if [ "$2" = "1" ]; then "${KSUD:-/data/adb/ksud}" feature set "$1" 1 2>/dev/null
	else "${KSUD:-/data/adb/ksud}" feature set "$1" 0 2>/dev/null; fi
}

# A setting the WebUI has just saved, applied to the running system. Only those the kernel takes in
# both directions; anything else fails, and the next boot applies it.
apply_live() {   # <config key> <0|1>
	case "$1" in
		cfg_su_compat)     _al=su_compat ;;
		cfg_selinux_hide)  _al=selinux_hide ;;
		cfg_kernel_umount) _al=kernel_umount; ! feature_owner kernel_umount >/dev/null || return 1 ;;
		cfg_avc_log_spoof) # either lever may be the one this kernel has, see boot-completed.sh
			"${SUSFS}" enable_avc_log_spoofing "$2" >/dev/null 2>&1; _al=avc_spoof ;;
		cfg_hide_sus_mounts) "${SUSFS}" hide_sus_mnts_for_non_su_procs "$2" >/dev/null 2>&1; return ;;
		cfg_debug_log)     "${SUSFS}" enable_log "$2" >/dev/null 2>&1; return ;;
		*) return 1 ;;
	esac
	ksu_feature "${_al}" "$2" >/dev/null && "${KSUD:-/data/adb/ksud}" feature save >/dev/null 2>&1
}

# AutoSystemBoost has its own user-facing setting for the phantom-process limit; while it is
# enabled, that is the one that counts.
asb_enabled() {
	_ab="${MODULES_DIR}/AutoSystemBoost"
	[ -d "${_ab}" ] && [ ! -f "${_ab}/disable" ] && [ ! -f "${_ab}/remove" ]
}

# --- stable, KMI-consistent uname (cached in config.sh) ----------------------
# Spoof uname -r to a stock-looking GKI string whose android<rel>-<sublevel>
# MATCHES /proc/version's KMI (a mismatched sublevel is itself a detector trigger),
# and keep it STABLE across reboots (per-boot randomisation defeats caches and
# "install & forget"). set_uname cannot rewrite /proc/version, so its localversion
# token stays — that is a kernel-build concern, not KriSUSFS's.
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

# --- waiting for /sdcard -----------------------------------------------------
# On an FBE device /sdcard is mounted only after the first unlock, which can come long after
# boot. vold sets sys.user.0.ce_available=true when the user's credential-encrypted storage
# is unlocked, and `resetprop -w NAME` sleeps on the property area's futex until NAME appears:
# no wake-ups while the phone sits locked. -w is used only while the property is still unset,
# so both of its forms (wait until it exists, wait until it changes) return on that one event.
# If resetprop lacks -w, or there is no resetprop, the old check every 2 s is the fallback;
# the storage itself mounts a moment after the event, so the same loop also covers that gap.
# Gives up after 30 min, like before; the next boot runs the stage again.
wait_sdcard() {   # <sdcard dir>; 0 when <dir>/Android exists
	_ws_sd=$1
	[ -e "${_ws_sd}/Android" ] && return 0
	_ws_rp=$(command -v resetprop 2>/dev/null) || _ws_rp=""
	[ -n "${_ws_rp}" ] || [ ! -x "${KSU_BIN:-/data/adb/ksu/bin}/resetprop" ] || _ws_rp="${KSU_BIN:-/data/adb/ksu/bin}/resetprop"
	if [ -n "${_ws_rp}" ] && [ -z "$(getprop sys.user.0.ce_available 2>/dev/null)" ]; then
		if "${_ws_rp}" -w sys.user.0.ce_available >/dev/null 2>&1; then
			ksufs_log "post-boot: user storage unlocked (property event)"
		else
			ksufs_log "post-boot: resetprop has no -w; checking /sdcard every 2 s"
		fi
	fi
	_ws_n=0
	until [ -e "${_ws_sd}/Android" ] || [ "${_ws_n}" -ge 900 ]; do sleep 2; _ws_n=$((_ws_n+1)); done
	[ -e "${_ws_sd}/Android" ]
}

# --- module & map hiding (surgical SUSFS; sus_map acts in apps with "Umount modules" on) ---
# Hide the stack's own zygisk libraries from /proc/self/maps scanners.
# Best-effort: sus_map keys on the file's dev+inode, so it covers payloads mapped
# directly from modules/*/zygisk/*.so. It cannot catch libs loaded via memfd/anon
# mappings, nor an injected loader that lives outside that path — those need a
# loader-specific lever (a KriZygisk concern), not a wider sus_map here.
hide_zygisk_maps() {
	_zm_n=0
	for so in "${MODULES_DIR}"/*/zygisk/*.so; do
		[ -f "${so}" ] && sus_map "${so}" && _zm_n=$((_zm_n+1))
	done
	# A zygisk/ dir without a library is logged, so a payload that is missing at this point
	# (an update in flight, a disabled ABI) shows up in the log instead of a silent gap.
	for _zm_d in "${MODULES_DIR}"/*/zygisk; do
		[ -d "${_zm_d}" ] || continue
		set -- "${_zm_d}"/*.so
		[ -f "$1" ] || ksufs_log "zygisk-maps: ${_zm_d%/zygisk} has a zygisk/ dir but no .so"
	done
	ksufs_log "zygisk-maps: ${_zm_n} libraries hidden"
	unset _zm_n _zm_d
}

# Hide the stack's own dex/odex/oat/vdex/art/jar payloads from /proc/self/maps scanners.
# A Zygisk-style module can leave a foreign .dex/.oat/.vdex/.art VMA in an app's OWN
# /proc/self/maps; a native detector reading its own maps (checkArtDexMaps) flags such a
# mapping as injection. sus_map keys on the file's dev+inode, so this drops the VMA for the
# stack's on-disk payloads under ${MODULES_DIR}. HONEST SCOPE: it cannot catch dex mapped via
# memfd/anon or loaded by an in-memory ClassLoader, nor cross-checks — those are a loader
# (KriZygisk) concern. No confirmed app-visible dex leak from this stack was found, so this is
# defensive hardening of unproven value and is OFF by default. add_sus_map is on the new-ABI
# CLI; safe no-op if the CLI lacks it.
hide_dex_maps() {
	susfs_supports add_sus_map || { ksufs_log "dex-maps: susfs CLI has no add_sus_map -> skipped"; return 0; }
	[ -d "${MODULES_DIR}" ] || return 0
	find "${MODULES_DIR}" -type f \
		\( -name '*.dex' -o -name '*.odex' -o -name '*.oat' -o -name '*.vdex' -o -name '*.art' -o -name '*.jar' \) \
		2>/dev/null | while IFS= read -r _dexf; do
			[ -f "${_dexf}" ] && sus_map "${_dexf}"
		done
}

# Hide the genuine framework-RRO idmaps (and their backing overlay .apk) that a framework-targeting
# RRO mmaps into EVERY app process. Native Detector reads its OWN /proc/self/maps and flags the mapped
# @idmap as "Found Injection". These are genuine stock Google/vendor RROs (a false positive), so this
# is cosmetic and OFF by default. The read surface is a maps VMA, so the lever is add_sus_map, NOT
# sus_path (sus_path ENOENTs a lookup but cannot drop an already-mapped VMA; AGENTS.md also bars a
# file-breaking sus_path on an OEM file). add_sus_map IS on the new-ABI CLI, so unlike the oplusex mount
# hiding this one actually works on a KernelSU-Next kernel. Safe no-op if the CLI lacks add_sus_map.
hide_overlay_idmaps() {
	susfs_supports add_sus_map || { ksufs_log "overlay-idmap: susfs CLI has no add_sus_map -> skipped"; return 0; }
	for idmap in /data/resource-cache/*FrameworkOverlay*.apk@idmap; do
		[ -f "${idmap}" ] || continue   # glob did not expand (no match) -> skip
		sus_map "${idmap}"
		# hide the backing overlay apk VMA too (strip @idmap, turn @ into /), so a hidden idmap cannot
		# be cross-referenced against a still-visible apk.
		_apk=$(printf '%s' "${idmap##*/}" | sed -e 's/@idmap$//' -e 's/@/\//g')
		[ -f "/${_apk}" ] && sus_map "/${_apk}"
	done
}

# Honest log for the OnePlus oplusex "Inconsistent Mount" false positive (see hide_module_mounts).
# Fires only when the user asked for the (off-by-default) cosmetic hide but we will not / cannot do
# it safely, so the state is explained in the log instead of silently ignored.
oplusex_false_positive_note() {
	[ "${cfg_hide_oplusex_overlays}" = "1" ] || return 0
	ksufs_log "oplusex: Native Detector 'Inconsistent Mount' on /system_ext/**/oplusex/com.oplus.* is a STOCK OnePlus false positive (it shows on non-rooted OnePlus too). No safe userspace hide on this CLI: add_sus_mount is gone (new-ABI) and try_umount would break live ColorOS overlays. Left visible on purpose, and it is harmless: it is the detector's OWN false positive (fixable only detector-side), and the kernel's mnt_id-based mount hiding does not orphan these overlays, so there is nothing to cure on-device."
}

# Hide the stack's own module/bind mounts (and, optionally, the ColorOS oplusex
# overlays) from app-visible /proc/self/mountinfo WITHOUT unmounting them — pure
# cosmetic line-suppression, so the mount stays live and files stay accessible.
# This covers apps with "Umount modules" off too; it needs susfs add_sus_mount.
# If the installed CLI lacks it, this is a safe no-op (we never sus_path an OEM
# file: that breaks it and does not clear the mountinfo line).
#
# On "Inconsistent Mount" (Native Detector): the detector reads /proc/self/mountinfo and flags any
# child record whose parent-id (field 2) names a mount-id (field 1) that is MISSING from the app's
# view — a hidden parent that orphaned its children. So OVER-hiding is what manufactures this detect:
# hide a parent, its children turn "inconsistent". That is why we suppress only our OWN /adb-rooted
# bind mounts (and, if asked, the oplusex CHILD lines themselves), never a stock parent, and never
# with a bare "overlay" match.
hide_module_mounts() {
	if ! susfs_supports add_sus_mount; then
		# new-ABI susfs CLI (KernelSU-Next, SUSFS v2.x) dropped add_sus_mount — there is no verb left
		# to line-suppress an arbitrary mount. The only mount lever is the kernel's
		# hide_sus_mnts_for_non_su_procs (cfg_hide_sus_mounts), which hides KSU-made sus mounts, not
		# stock ones. Safe no-op here; nothing broken.
		ksufs_log "module-mounts: susfs CLI has no add_sus_mount (new-ABI KSU-Next) -> line-suppression skipped"
		oplusex_false_positive_note
		return 0
	fi
	# the stack's own bind mounts (root field under /adb/… e.g. ASB/KriZygisk on OEM my_* partitions).
	# mountinfo fields 4 (root) and 5 (mount point) are at fixed positions, before the optional fields.
	awk '$4 ~ /^\/adb\//{print $5}' /proc/self/mountinfo 2>/dev/null \
		| sort -u | while IFS= read -r mp; do [ -n "${mp}" ] && sus_mount "${mp}"; done
	# optional cosmetic: ColorOS oplusex overlays (stock OnePlus false positive in Native Detector).
	# Only reached on a CLI that DOES expose add_sus_mount. Match by mount-POINT (field 5) containing
	# "/oplusex/" — covers both the framework and lib64 families — unioned with the oplus_overlay
	# fs-type match (the generic "overlay" token alone is deliberately NOT matched: it would also catch
	# /product/overlay, RROs and our own magic mounts). Line-suppression only; the mount stays live, so
	# the oplus jars/.so keep loading. We suppress the oplusex CHILD lines themselves, never their
	# parent, so hiding them creates no new orphan (see the "Inconsistent Mount" note above).
	if [ "${cfg_hide_oplusex_overlays}" = "1" ]; then
		{
			awk '$5 ~ /\/oplusex\//{print $5}' /proc/self/mountinfo 2>/dev/null
			awk '{for(i=6;i<=NF;i++) if($i=="-"){ft=$(i+1);break}} ft=="oplus_overlay"{print $5}' /proc/self/mountinfo 2>/dev/null
		} | sort -u | while IFS= read -r mp; do [ -n "${mp}" ] && sus_mount "${mp}"; done
	fi
}

# --- boot parameters ------------------------------------------------------------
# An unlocked bootloader shows in the kernel's own parameters, which apps read straight from
# /proc/bootconfig (GKI: androidboot.* live there) or /proc/cmdline (older kernels), no property
# involved. SUSFS can serve a file in their place (set_cmdline_or_bootconfig). The copy changes
# only the unlock tells, every other parameter stays byte for byte, and when the real file holds
# no tell (a locked bootloader) nothing is set at all.
spoof_cmdline() {
	susfs_supports set_cmdline_or_bootconfig || { ksufs_log "cmdline: susfs CLI has no set_cmdline_or_bootconfig -> skipped"; return 0; }
	_bs_off=$(stack_boot_state_off) && { ksufs_log "cmdline: ${_bs_off}=0, boot state left real to match the properties"; return 0; }
	_src="${KRISUSFS_ROOT:-}/proc/cmdline"   # KRISUSFS_ROOT: a test tree, empty on the phone
	grep -q 'androidboot\.' "${KRISUSFS_ROOT:-}/proc/bootconfig" 2>/dev/null && _src="${KRISUSFS_ROOT:-}/proc/bootconfig"
	_fake="${PERSIST}/fake_files/${_src##*/}"
	mkdir -p "${PERSIST}/fake_files"
	sed -E -e 's/(androidboot\.verifiedbootstate *= *"?)(orange|yellow|red)/\1green/g' \
		-e 's/(androidboot\.vbmeta\.device_state *= *"?)unlocked/\1locked/g' \
		-e 's/(androidboot\.warranty_bit *= *"?)1/\10/g' \
		-e 's/(androidboot\.flash\.locked *= *"?)0/\11/g' \
		-e '/^androidboot\.(verifiedbooterror|verifyerrorpart) *=/d' \
		-e 's/ ?androidboot\.(verifiedbooterror|verifyerrorpart)=[^ ]*//g' \
		"${_src}" >"${_fake}.new" 2>/dev/null || { rm -f "${_fake}.new"; return 0; }
	if [ ! -s "${_fake}.new" ] || cmp -s "${_src}" "${_fake}.new"; then
		rm -f "${_fake}.new"; ksufs_log "cmdline: ${_src} holds no unlock tell -> left as it is"; return 0
	fi
	mv -f "${_fake}.new" "${_fake}" && chmod 0600 "${_fake}" &&
		"${SUSFS}" set_cmdline_or_bootconfig "${_fake}" 2>/dev/null && ksufs_log "[cmdline] ${_src} served from ${_fake}"
}

# --- loop devices of the modules image ----------------------------------------------
# A module image mounted through a loop device leaves /proc/fs/ext4/loopN and
# /proc/fs/jbd2/loopN-8 that any app can list. APEX images are loop devices too, and those are
# stock, so only loops whose backing file sits under /data/adb are hidden.
hide_module_loops() {
	_R=${KRISUSFS_ROOT:-}
	for _lb in "${_R}"/sys/block/loop*/loop/backing_file; do
		[ -r "${_lb}" ] || continue
		case "$(cat "${_lb}" 2>/dev/null)" in /data/adb/*) ;; *) continue ;; esac
		_dev=${_lb#"${_R}"/sys/block/}; _dev=${_dev%%/*}
		for _p in "${_R}/proc/fs/ext4/${_dev}" "${_R}/proc/fs/f2fs/${_dev}" "${_R}/proc/fs/jbd2/${_dev}"-*; do
			[ -e "${_p}" ] && sus_path "${_p#"${_R}"}"
		done
	done
	return 0
}

# --- custom ROM leftovers --------------------------------------------------------------
# /system/addon.d exists only on custom ROMs (recovery's OTA survival hooks) and lineage/crdroid
# ship their own init scripts. Apps can stat both; init and recovery read them as root, which
# SUSFS never hides from, so hiding them breaks nothing. On a stock ROM none exist: a no-op.
hide_rom_traces() {
	_R=${KRISUSFS_ROOT:-}
	for _rt in "${_R}"/system/addon.d "${_R}"/system/etc/init/*lineage*.rc "${_R}"/system/etc/init/*crdroid*.rc \
		"${_R}"/system_ext/etc/init/*lineage*.rc "${_R}"/system_ext/etc/init/*crdroid*.rc; do
		[ -e "${_rt}" ] && sus_path "${_rt#"${_R}"}"
	done
	return 0
}

# --- /data/local/tmp the way init creates it --------------------------------------------
# init makes the folder on the first boot: shell:shell, 0771, an inode next to its parent. A module
# or a cleaner that recreates it leaves another owner or mode and a high inode, and a detector reads
# all three with one lstat. Owner and mode are put back for real; the inode cannot be changed, so
# SUSFS shows apps another one. The number is not a constant (the same one on every phone would be a
# mark of its own): it is the first inode after /data/local that nothing in the top three levels of
# /data uses, kept between boots while it stays free. Root keeps seeing the real one.
TMP_INO_MAX=10000
stock_shell_tmp() {
	_R=${KRISUSFS_ROOT:-}; _st=/data/local/tmp; _st_keep="${PERSIST}/.tmp_ino"   # "<real> <shown>"
	[ -d "${_R}${_st}" ] && [ ! -L "${_R}${_st}" ] || return 0
	_st_om=$(stat -c '%u:%g %a' "${_R}${_st}" 2>/dev/null)
	case "${_st_om}" in
		''|'2000:2000 771') : ;;
		*) chown 2000:2000 "${_R}${_st}" && chmod 0771 "${_R}${_st}" && ksufs_log "tmp: owner/mode ${_st_om} -> 2000:2000 771" ;;
	esac
	_st_ino=$(stat -c %i "${_R}${_st}" 2>/dev/null); _st_up=$(stat -c %i "${_R}${_st%/*}" 2>/dev/null)
	case "${_st_ino}:${_st_up}" in :*|*:|*[!0-9:]*) ksufs_log "tmp: inode unreadable"; return 0 ;; esac
	_st_old=0; [ -f "${_st_keep}" ] && read -r _ _st_old <"${_st_keep}"
	case "${_st_old}" in ''|*[!0-9]*) _st_old=0 ;; esac
	if [ "${_st_ino}" -le "${TMP_INO_MAX}" ]; then
		rm -f "${_st_keep}"; ksufs_log "tmp: inode ${_st_ino} is stock-like -> left as it is"; return 0
	fi
	if [ "${_st_up}" -ge "${TMP_INO_MAX}" ]; then
		rm -f "${_st_keep}"; ksufs_log "tmp: /data/local itself has inode ${_st_up}, a low one below it would stand out -> left as it is"; return 0
	fi
	susfs_supports add_sus_kstat_statically || { rm -f "${_st_keep}"; ksufs_log "tmp: susfs CLI has no add_sus_kstat_statically -> inode left"; return 0; }
	_st_new=$(find "${_R}/data" -xdev -maxdepth 3 -exec stat -c %i {} + 2>/dev/null |
		awk -v b="${_st_up}" -v m="${TMP_INO_MAX}" -v o="${_st_old}" '{ u[$1] }
			END { if (!NR) exit; if (o+0 > b+0 && o+0 <= m+0 && !(o in u)) { print o; exit }
			      for (i = b+1; i <= m; i++) if (!(i in u)) { print i; exit } }')
	[ -n "${_st_new}" ] || { rm -f "${_st_keep}"; ksufs_log "tmp: no free inode next to /data/local -> left"; return 0; }
	if _susfs_do sus_kstat add_sus_kstat_statically "${_st}" "${_st_new}" default default default default default \
		default default default default default default; then
		echo "${_st_ino} ${_st_new}" >"${_st_keep}"
	else
		rm -f "${_st_keep}"
	fi
	return 0
}

# --- leftovers of other root tools --------------------------------------------------------
# Fixed paths under /data that root tools leave in the open and detectors ask for by name. Only what
# exists is hidden, nothing is deleted, and the tools themselves read them as root or system, which
# SUSFS never hides from. Folders with everyday names (Download/advanced and the like) are left out:
# they can be the user's own, and hiding them would take them out of the file manager too.
TOOL_TRACES="/data/local/stryker /data/local/MIO /data/local/luckys /data/DNA /data/gpu_freq_table.conf
/data/swap_config.conf /data/system/AppRetention /data/system/NoActive /data/system/Freezer"
hide_tool_traces() {
	_R=${KRISUSFS_ROOT:-}
	for _tt in ${TOOL_TRACES}; do
		[ -e "${_R}${_tt}" ] && sus_path_loop "${_tt}"
	done
	return 0
}

# --- exceptions from the automatic hiding ---------------------------------------------------
# custom_keep_visible.txt: full paths, shell patterns allowed. It spares entries of the sweeps over
# /data/local/tmp and /sdcard only: /data/adb and the user's own lists are never affected.
kept_visible() {   # <path>
	[ -s "${PERSIST}/custom_keep_visible.txt" ] || return 1
	_kv_cr=$(printf '\r')
	while IFS= read -r _kv || [ -n "${_kv}" ]; do
		_kv=${_kv%"${_kv_cr}"}; _kv=${_kv%/}
		case "${_kv}" in /sdcard/*) _kv="/storage/emulated/0/${_kv#/sdcard/}" ;; esac
		case "${_kv}" in /data/local/tmp/*|/storage/emulated/0/*) ;; *) continue ;; esac
		# shellcheck disable=SC2254 # a pattern on purpose
		case "$1" in ${_kv}) ksufs_log "[kept visible] $1"; return 0 ;; esac
	done <"${PERSIST}/custom_keep_visible.txt"
	return 1
}

# --- UIDs of running root tools -------------------------------------------------------------
# HMA hides a package from PackageManager, but getpriority(PRIO_USER, uid) still answers while it
# runs, and a live UID without a package is a finding. Only the tools are filtered: with every app
# filtered, launcher and media go silent too, which no stock phone does. An app keeps seeing its own
# UID. Names that are not installed cost nothing.
TOOL_PKGS="me.weishu.kernelsu com.rifsxd.ksunext com.sukisu.ultra com.sukisu.nova com.resukisu.resukisu
com.resukisu.resukisu.dev org.frknkrc44.hma_oss com.termux ru.maximoff.apktool bin.mt.plus bin.mt.plus.canary
com.speedsoftware.rootexplorer scorpion.ksuwebui.sn io.github.a13e300.ksuwebui"
# Packages HMA-OSS itself found to be root tools: it hides them, so their live UID must not stay.
# Its detector, ROM and accessibility sets are left out: those hold ordinary and system apps.
# grep -o, not sed: the file is one long line, and captured groups make it quadratic on Android.
hma_tool_pkgs() {
	_hr="${KRISUSFS_ROOT:-}/data"
	[ -d "${_hr}/adb/modules/hma_oss_zygisk" ] && [ ! -e "${_hr}/adb/modules/hma_oss_zygisk/disable" ] || return 0
	# After an HMA update the file is being collected again at boot; KRINTEGRITY keeps the last one.
	_hf="${_hr}/adb/krintegrity/hma_preset_cache.json"
	for _hc in "${_hr}"/misc/hide_my_applist*/preset_cache_v2.json; do
		tr -d '\r\n' <"${_hc}" 2>/dev/null | grep -qE '"root_apps"[[:space:]]*:[[:space:]]*\[[^]]*\]' && _hf=${_hc}
	done
	[ -r "${_hf}" ] || return 0
	tr -d '\r\n' <"${_hf}" |
		grep -oE '"(root_apps|xposed|sus_apps|shizuku_dhizuku)"[[:space:]]*:[[:space:]]*\[[^]]*\]' |
		sed 's/^[^[]*//' | grep -oE '"[A-Za-z0-9_.]+"' | tr -d '"'
	return 0
}
hide_tool_uids() {
	_ul="${KRISUSFS_ROOT:-}/data/system/packages.list"
	[ -r "${_ul}" ] || return 0
	susfs_supports set_priority_uid_filter || { ksufs_log "tool-uids: susfs CLI has no set_priority_uid_filter -> skipped"; return 0; }
	# shellcheck disable=SC2086 # one name per line
	_pk=$({ printf '%s\n' ${TOOL_PKGS}; hma_tool_pkgs; sed 's/\r$//' "${PERSIST}/custom_uid_filter.txt" 2>/dev/null; } |
		awk 'NR==FNR { if ($1 ~ /^[A-Za-z0-9_.]+$/) w[$1]; next }
			(($1 in w) || $1 ~ /^(com\.termux|bin\.mt\.|org\.lsposed)/) && $2%100000 >= 10000 && $2%100000 <= 19999 {
				p = p (p ? "," : "") $1 }
			END { print p }' - "${_ul}")
	[ -n "${_pk}" ] || return 0
	_susfs_do uid_filter set_priority_uid_filter "${_pk}"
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
# ${CFG_MONTH#0}: busybox ash reads 08 and 09 as broken octal numbers
spoof_patch_os() {
	[ -n "${CFG_YEAR}" ] || return 0
	if [ "${CFG_DAY}" -ge 5 ] 2>/dev/null; then
		rprop_if ro.build.version.security_patch "${CFG_YEAR}-${CFG_MONTH}-01"
	elif [ "${CFG_MONTH}" -ge 2 ] 2>/dev/null; then
		rprop_if ro.build.version.security_patch "${CFG_YEAR}-$(printf '%02d' "$((${CFG_MONTH#0}-1))")-01"
	else
		rprop_if ro.build.version.security_patch "$((CFG_YEAR-1))-12-01"
	fi
}
spoof_patch_vendor() {
	[ -n "${CFG_YEAR}" ] || return 0
	if [ "${CFG_DAY}" -ge 5 ] 2>/dev/null; then
		rprop_if ro.vendor.build.security_patch "${CFG_YEAR}-${CFG_MONTH}-05"
	elif [ "${CFG_MONTH}" -ge 2 ] 2>/dev/null; then
		rprop_if ro.vendor.build.security_patch "${CFG_YEAR}-$(printf '%02d' "$((${CFG_MONTH#0}-1))")-05"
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
