#!/system/bin/sh
# Hides a /data/local/tmp entry created after boot, the way post-boot.sh hides the ones that were
# there at boot. Run by inotifyd: $1 = event, $2 = the watched directory, $3 = the entry name.
# shellcheck shell=sh
SUSFS=/data/adb/ksu/bin/susfs
PERSIST=/data/adb/krisusfs
SEEN="${PERSIST}/.tmp_hidden"      # names hidden this boot: one kernel entry per name, not per event
_n=$3
# dot-names are other modules' scratch, created and removed within one run (.hma_probe and the like):
# hiding them would only grow the kernel list with paths that are already gone
case "${_n}" in ''|.*|*/*) exit 0 ;; esac
[ -e "$2/${_n}" ] || exit 0
grep -qxF "${_n}" "${SEEN}" 2>/dev/null && exit 0
# the exceptions of the boot sweep hold here too; utils.sh is read only when there are any
if [ -s "${PERSIST}/custom_keep_visible.txt" ] && [ -f "${0%/*}/utils.sh" ]; then
	. "${0%/*}/utils.sh"
	kept_visible "$2/${_n}" && exit 0
fi
"${SUSFS}" add_sus_path_loop "$2/${_n}" 2>/dev/null || exit 0
echo "${_n}" >>"${SEEN}"
grep -q '^cfg_debug_log=1' "${PERSIST}/config.sh" 2>/dev/null &&
	echo "[sus_path_loop+] $2/${_n}" >>"${PERSIST}/logs.txt"
exit 0
