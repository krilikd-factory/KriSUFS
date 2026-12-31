#!/system/bin/sh
# Something appeared in /data/local. Run by inotifyd: $1 = event, $2 = the directory, $3 = the name.
#   tmp            the folder was made anew: stock look, new watch, nothing in it is hidden yet
#   anything else  a leftover of a root tool, when it is one of TOOL_TRACES
# shellcheck shell=sh disable=SC2154
MODDIR=${0%/*}
PERSIST=/data/adb/krisusfs
[ -e "$2/$3" ] || exit 0
[ -f "${MODDIR}/utils.sh" ] && . "${MODDIR}/utils.sh"
[ -f "${PERSIST}/config.sh" ] && . "${PERSIST}/config.sh"

if [ "$3" != tmp ]; then
	[ "${cfg_hide_tool_traces}" = "1" ] || exit 0
	for _p in ${TOOL_TRACES}; do [ "${_p}" = "/data/local/$3" ] && sus_path_loop "${_p}"; done
	exit 0
fi
sleep 1   # whoever made it may still be setting its owner and mode
[ "${cfg_stock_tmp}" = "1" ] && stock_shell_tmp
if [ "${cfg_hide_tmp}" = "1" ]; then
	: >"${PERSIST}/.tmp_hidden"
	for _f in "$2/tmp"/*; do [ -e "${_f}" ] && sh "${MODDIR}/hide_new_tmp.sh" n "$2/tmp" "${_f##*/}"; done
	# the old watch ends by itself: its folder is gone
	inotifyd "${MODDIR}/hide_new_tmp.sh" "$2/tmp:nmy" >/dev/null 2>&1 &
fi
exit 0
