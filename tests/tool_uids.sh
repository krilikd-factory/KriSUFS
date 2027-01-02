#!/bin/sh
# getpriority() UID filter for the root tools, on a fake packages.list with a recording susfs stub:
#   - one call that lists the installed tools (built-in names, the com.termux / bin.mt. / org.lsposed
#     families, custom_uid_filter.txt with CRLF), never a launcher, media or a system UID;
#   - no call when no tool is installed, or the CLI lacks the verb;
#   - post-boot.sh: the all-apps filter (cfg_uid_filter=1) wins, the two never both run.
#   sh tests/tool_uids.sh
set -eu
ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
fail() { echo "FAIL tool uids ($S): $*" >&2; exit 1; }
B="$T/bin"; mkdir -p "$B" "$T/r/data/system" "$T/p"
cat >"$B/susfs" <<'X'
#!/bin/sh
case "${1:-}" in ''|--help|help) echo "add_sus_path ${VERB-set_priority_uid_filter}"; exit 0 ;; esac
echo "$*" >>"$CALLS"
X
printf '#!/bin/sh\nexec busybox ash "$@"\n' >"$B/ash"
chmod +x "$B"/*
export CALLS="$T/calls"
PL="$T/r/data/system/packages.list"
cat >"$PL" <<'L'
com.android.launcher3 10100 0 /data/user/0/com.android.launcher3 default:targetSdkVersion=36 3003
com.android.providers.media.module 10101 0 /data/user/0/com.android.providers.media.module default 3003
android 1000 0 /data/system default none
com.sukisu.nova 10200 0 /data/user/0/com.sukisu.nova default 3003
com.speedsoftware.rootexplorer 10201 0 /data/user/0/com.speedsoftware.rootexplorer default 3003
com.termux.api 10702 0 /data/user/0/com.termux.api default 3003
org.lsposed.manager 10710 0 /data/user/0/org.lsposed.manager default 3003
bin.mtx.reader 10711 0 /data/user/0/bin.mtx.reader default 3003
org.example.tool 10720 0 /data/user/0/org.example.tool default 3003
org.example.rooted 10721 0 /data/user/0/org.example.rooted default 3003
org.example.detector 10722 0 /data/user/0/org.example.detector default 3003
L
printf 'org.example.tool\r\n# com.android.launcher3\nnot a;package\n' >"$T/p/custom_uid_filter.txt"
run() { : >"$CALLS"; PATH="$B:$PATH" "$S" -c '
	cfg_debug_log=0; . "$1/utils.sh"; SUSFS="$2/bin/susfs"; PERSIST="$2/p"; KRISUSFS_ROOT="$2/r"; eval "$3"' x "$ROOT" "$T" "$1"; }
one() { [ "$(cat "$CALLS")" = "$1" ] || fail "$2: $(cat "$CALLS")"; }
# the filter block of post-boot.sh, with the fake packages.list
sed -n '/^# ---- priority uid filter/,/^# ---- small property tweaks/p' "$ROOT/post-boot.sh" |
	sed "s#/data/system/packages.list#$PL#g" >"$T/block"
grep -q 'hide_tool_uids' "$T/block" || { S=post-boot; fail "the filter block does not call hide_tool_uids"; }

TOOLS="com.sukisu.nova,com.speedsoftware.rootexplorer,com.termux.api,org.lsposed.manager,org.example.tool"
for S in dash mksh ash; do
	command -v "$S" >/dev/null 2>&1 || [ -x "$B/$S" ] || continue
	[ "$S" = ash ] && { command -v busybox >/dev/null 2>&1 || continue; }
	run hide_tool_uids; one "set_priority_uid_filter $TOOLS" "not exactly the installed tools"
	# what HMA-OSS found to be root tools; its detector and accessibility sets stay visible
	H="$T/r/data/misc/hide_my_applist_x"; mkdir -p "$H" "$T/r/data/adb/modules/hma_oss_zygisk"
	printf '{"cache":{"detector_apps":["org.example.detector"],"root_apps":["org.example.rooted","not.installed"],"xposed":[],\n"accessibility_apps":["com.android.launcher3"]},"allAppsList":["com.android.providers.media.module"]}' >"$H/preset_cache_v2.json"
	run hide_tool_uids; one "set_priority_uid_filter $TOOLS,org.example.rooted" "HMA root tools"
	mkdir -p "$T/r/data/adb/krintegrity"; mv "$H/preset_cache_v2.json" "$T/r/data/adb/krintegrity/hma_preset_cache.json"
	printf '{"cache":{"root_ap' >"$H/preset_cache_v2.json"
	run hide_tool_uids; one "set_priority_uid_filter $TOOLS,org.example.rooted" "HMA is collecting its sets again"
	mv "$T/r/data/adb/krintegrity/hma_preset_cache.json" "$H/preset_cache_v2.json"
	: >"$T/r/data/adb/modules/hma_oss_zygisk/disable"
	run hide_tool_uids; one "set_priority_uid_filter $TOOLS" "HMA is off"
	rm -r "$T/r/data/adb/modules/hma_oss_zygisk"
	run hide_tool_uids; one "set_priority_uid_filter $TOOLS" "HMA was removed"
	rm -r "$H" "$T/r/data/adb/modules"

	VERB='' run hide_tool_uids; one "" "called a verb the CLI lacks"
	cp "$PL" "$T/pl"; grep -v -e nova -e rootexplorer -e termux -e lsposed -e example "$T/pl" >"$PL"
	run hide_tool_uids; one "" "a call with no tool installed"
	cp "$T/pl" "$PL"

	run "cfg_uid_filter=1; cfg_hide_tool_uids=1; . $T/block"
	[ "$(wc -l <"$CALLS")" -eq 1 ] || fail "both filters ran: $(cat "$CALLS")"
	grep -q '^set_priority_uid_filter com.android.launcher3,com.android.providers.media.module,' "$CALLS" ||
		fail "cfg_uid_filter=1 is not the all-apps filter: $(cat "$CALLS")"
	run "cfg_uid_filter=0; cfg_hide_tool_uids=1; . $T/block"; one "set_priority_uid_filter $TOOLS" "cfg_hide_tool_uids=1"
	run "cfg_uid_filter=0; cfg_hide_tool_uids=0; . $T/block"; one "" "both off"
done

S=page
grep -q '^cfg_hide_tool_uids=1' "$ROOT/config.sh" || fail "cfg_hide_tool_uids is not on by default"
grep -q '^cfg_uid_filter=0' "$ROOT/config.sh" || fail "the all-apps filter is on by default"
grep -q 'custom_uid_filter.txt' "$ROOT/customize.sh" || fail "custom_uid_filter.txt is not created on install"
for k in t_hide_tool_uids s_hide_tool_uids f_uid n_uid; do
	n=$(grep -oE "\"?$k\"?: ?\"" "$ROOT/webroot/app.js" | wc -l)
	[ "$n" -eq 15 ] || fail "$k has $n languages of 15"
done
echo "PASS tool uids: only the installed root tools are filtered, the all-apps filter wins when it is on"
