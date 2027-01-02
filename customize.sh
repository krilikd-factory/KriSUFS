#!/system/bin/sh
# KriSUSFS installer. shellcheck shell=sh disable=SC2154
SUSFS=/data/adb/ksu/bin/susfs
MODULES_DIR=/data/adb/modules
PERSIST=/data/adb/krisusfs
# up to v0.1.3 the module was called KriSUFS, with its own id and data dir
OLD_ID=krisufs
OLD_PERSIST=/data/adb/krisufs
DEST_BIN=/data/adb/ksu/bin

ui_print ""
ui_print "   ═══════════════════════════════════════════"
ui_print "           █████████████"
ui_print "       ████             ████"
ui_print "     ██      █████████      ██"
ui_print "   ██      ██         ██      ██"
ui_print "  █       ██   █████   ██       █"
ui_print "  █       ██   █████   ██       █"
ui_print "  █       ██   █████   ██       █"
ui_print "   ██      ██         ██      ██"
ui_print "     ██      █████████      ██"
ui_print "       ████             ████"
ui_print "           █████████████"
ui_print "             K R I S U S F S"
ui_print "              · the warded eye ·"
ui_print "   ═══════════════════════════════════════════"
ui_print "    👁  SUSFS mounts · path & trace hiding · uname"
ui_print "    ✦   KRILIKD  FACTORY   ·   packaged by krilikd"
ui_print "   ═══════════════════════════════════════════"
ui_print ""

# ---- compatibility ----------------------------------------------------------
if [ -z "${KSU}" ]; then
	abort "! KriSUSFS is for KernelSU (or a fork) only."
fi
if [ "${ARCH}" != "arm64" ]; then
	abort "! Only arm64 is supported."
fi
if [ ! -d "${DEST_BIN}" ]; then
	abort "! ${DEST_BIN} not found — is KernelSU set up?"
fi

# load helpers
[ -f "${MODPATH}/utils.sh" ] && . "${MODPATH}/utils.sh"

# ---- install the SUSFS CLI --------------------------------------------------
# NEVER clobber a CLI that is already there unless ours is strictly better: a
# CLI/kernel ABI mismatch makes every susfs call fail silently (2>/dev/null) and
# would break ASB's add_sus_kstat and KriZygisk's susfs probe too. Keep the
# installed (kernel-matched) one; replace it only when it is missing, or when ours
# adds add_sus_mount that the installed one lacks.
chmod 0755 "${MODPATH}/tools/susfs" 2>/dev/null
cli_has() { { "$1"; "$1" --help; } 2>&1 | grep -q "$2"; }
if [ ! -x "${DEST_BIN}/susfs" ]; then
	ui_print "- Installing SUSFS CLI into ${DEST_BIN}"
	cp -f "${MODPATH}/tools/susfs" "${DEST_BIN}/susfs"
elif cli_has "${MODPATH}/tools/susfs" add_sus_mount && ! cli_has "${DEST_BIN}/susfs" add_sus_mount; then
	ui_print "- Upgrading SUSFS CLI (bundled one adds add_sus_mount)"
	cp -f "${MODPATH}/tools/susfs" "${DEST_BIN}/susfs"
else
	ui_print "- Keeping the installed SUSFS CLI (kernel-matched)"
fi
chmod 0755 "${DEST_BIN}/susfs"
ln -sf "${DEST_BIN}/susfs" "${DEST_BIN}/ksu_susfs"   # compatibility alias

susfs_version=$("${DEST_BIN}/susfs" show version 2>/dev/null)
susfs_variant=$("${DEST_BIN}/susfs" show variant 2>/dev/null)
case "${susfs_version}" in
	v2.2.0|v2.3.0|v2.4.0|v2.5.0|v2.*)
		ui_print "  SUSFS ${susfs_version} (${susfs_variant}) detected" ;;
	"")
		ui_print "  ! Could not query SUSFS version — the kernel may lack SUSFS."
		ui_print "  ! Installing anyway; check the WebUI status after reboot." ;;
	*)
		ui_print "  ! Unexpected SUSFS version '${susfs_version}'; continuing." ;;
esac

# ---- one SUSFS manager at a time -------------------------------------------
for other in brene susfs4ksu susfs_manager ReSuSFS; do
	if [ -d "${MODULES_DIR}/${other}" ] && [ "${other}" != krisusfs ]; then
		touch "${MODULES_DIR}/${other}/disable" 2>/dev/null &&
			ui_print "  Disabled competing SUSFS module: ${other}"
	fi
done

# ---- drop the stale /data/adb/susfs4ksu left by the old susfs4ksu module -----
# KriSUSFS keeps all of its own data in ${PERSIST} (/data/adb/krisusfs); it never owns
# /data/adb/susfs4ksu. Remove that leftover so it does not linger in /data/adb — but only
# when the susfs4ksu module is gone or disabled here, so an intentionally active one is
# never touched.
if [ -d /data/adb/susfs4ksu ] && { [ ! -d "${MODULES_DIR}/susfs4ksu" ] || [ -f "${MODULES_DIR}/susfs4ksu/disable" ]; }; then
	rm -rf /data/adb/susfs4ksu 2>/dev/null &&
		ui_print "  Removed stale /data/adb/susfs4ksu (old SUSFS module leftover)"
fi

# ---- the module's former name ------------------------------------------------
# A new id is a new module for the manager: it would run next to the old one. Take the settings and
# lists over, then have the old module removed at the next boot (its uninstall.sh drops the old data
# dir). ksud does that before any boot script runs, so the two are never active together.
# The copy is made aside and moved in whole. If it fails, the marker makes the next install try again,
# and until it succeeds nothing of the old data is deleted.
_todo="${PERSIST}/.krisufs_not_taken_over"
_kept=1
if [ -d "${OLD_PERSIST}" ] && { [ ! -f "${PERSIST}/config.sh" ] || [ -e "${_todo}" ]; }; then
	rm -rf "${PERSIST}.new"
	if cp -af "${OLD_PERSIST}" "${PERSIST}.new" && rm -rf "${PERSIST}" && mv "${PERSIST}.new" "${PERSIST}"; then
		ui_print "  Settings and lists taken over from KriSUFS"
	else
		rm -rf "${PERSIST}.new"
		mkdir -p "${PERSIST}"; : >"${_todo}"
		_kept=0
		ui_print "  ! Could not copy the KriSUFS settings: ${OLD_PERSIST} is kept,"
		ui_print "  ! install KriSUSFS once more to try again"
	fi
fi
if [ -d "${MODULES_DIR}/${OLD_ID}" ]; then
	touch "${MODULES_DIR}/${OLD_ID}/disable" 2>/dev/null
	[ "${_kept}" = 1 ] && touch "${MODULES_DIR}/${OLD_ID}/remove" 2>/dev/null &&
		ui_print "  KriSUFS is now KriSUSFS: the old module goes away at the reboot"
elif [ "${_kept}" = 1 ]; then
	rm -rf "${OLD_PERSIST}" 2>/dev/null   # left behind by a module that is gone
fi

# ---- persistent data dir ----------------------------------------------------
ui_print "- Preparing ${PERSIST}"
mkdir -p "${PERSIST}/fake_files"
cp -pf "${DEST_BIN}/susfs" "${PERSIST}/susfs"   # keep a copy to restore each boot

for f in custom_sus_path.txt custom_sus_path_loop.txt custom_sus_map.txt custom_kernel_umount.txt \
	custom_uid_filter.txt custom_keep_visible.txt; do
	[ -f "${PERSIST}/${f}" ] || { : >"${PERSIST}/${f}"; ui_print "  + ${f}"; }
done

# seed config.sh, or merge any new keys into an existing one (keep user values)
if [ ! -f "${PERSIST}/config.sh" ]; then
	cp "${MODPATH}/config.sh" "${PERSIST}/config.sh"
	ui_print "  + config.sh (defaults)"
else
	while IFS='=' read -r key _; do
		case "${key}" in ''|\#*|' '*) continue ;; esac
		grep -q "^${key}=" "${PERSIST}/config.sh" 2>/dev/null || {
			grep "^${key}=" "${MODPATH}/config.sh" >>"${PERSIST}/config.sh"
			ui_print "  + new key ${key}"
		}
	done <"${MODPATH}/config.sh"
fi
. "${PERSIST}/config.sh" 2>/dev/null
update_date

chmod 0755 "${MODPATH}/post-fs-data.sh" "${MODPATH}/boot-completed.sh" \
	"${MODPATH}/post-boot.sh" "${MODPATH}/action.sh" \
	"${MODPATH}/remove_markers.sh" "${MODPATH}/hide_new_tmp.sh" \
	"${MODPATH}/watch_data_local.sh" 2>/dev/null # inotifyd runs them by path, so they need the x bit

# hot-install support (apply without reboot where the manager offers it); not while the module
# under the former name is still there, it goes away only at the reboot
[ "${KSU_HAS_HOT_INSTALL}" = "true" ] && [ ! -d "${MODULES_DIR}/${OLD_ID}" ] && export MODULE_HOT_INSTALL_REQUEST=true

# Honest card status, so it never contradicts the installer.
# Updating over an already-installed, enabled KriSUSFS does NOT drop protection: the running
# version stays mounted and armed until the reboot, so the card must not read "Waiting for
# reboot" (which implies the module is off). It is already active — the reboot only swaps in
# this build. Only a genuinely fresh install (no live module dir, or a disabled/removed one) is
# inactive until the first boot arms it.
if [ -d "${MODULES_DIR}/krisusfs" ] && [ ! -f "${MODULES_DIR}/krisusfs/disable" ] \
	&& [ ! -f "${MODULES_DIR}/krisusfs/remove" ]; then
	update_desc "Active ✅ · reboot applies the update"
	ui_print ""
	ui_print "  Updated. Protection stays active from the running version —"
	ui_print "  reboot when convenient to apply this build. No rush."
	ui_print ""
else
	update_desc "Inactive — reboot to arm ⏱️"
	ui_print ""
	ui_print "  Installed. Reboot to arm, then open the KriSUSFS WebUI."
	ui_print ""
fi
