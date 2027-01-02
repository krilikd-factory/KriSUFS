#!/bin/sh
# custom_keep_visible.txt spares entries of the automatic sweeps over /data/local/tmp and /sdcard,
# on a fake tree with a recording susfs stub (/data/local/tmp and /storage/emulated/0 are rewritten
# into the temp dir, in the scripts and in the list):
#   - the boot sweeps of post-boot.sh and the inotify handler hide everything else as before;
#   - /sdcard/... entries match the /storage/emulated/0 paths the sweeps build; CRLF lines work;
#   - comments, a lone * and entries outside the two areas spare nothing;
#   - an empty file changes nothing.
#   sh tests/keep_visible.sh
set -eu
ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
fail() { echo "FAIL keep visible ($S): $*" >&2; exit 1; }
B="$T/bin"; TMP="$T/r/data/local/tmp"; SDC="$T/sd"
mkdir -p "$B" "$TMP" "$SDC/Android/data" "$SDC/Android/com.tool" "$SDC/MT2" "$SDC/TWRP" "$T/m" "$T/adb/krisusfs"
: >"$TMP/a.txt"; : >"$TMP/keep-me-1"; : >"$TMP/new.log"; : >"$TMP/keep-me-2"
cat >"$B/susfs" <<'X'
#!/bin/sh
case "${1:-}" in ''|--help|help) echo "add_sus_path_loop"; exit 0 ;; esac
echo "$*" >>"$CALLS"
X
printf '#!/bin/sh\n:\n' >"$B/inotifyd"
printf '#!/bin/sh\nexec busybox ash "$@"\n' >"$B/ash"
chmod +x "$B"/*
export CALLS="$T/calls"
fix() { sed -e "s#/data/adb/ksu/bin/susfs#$B/susfs#" -e "s#/data/adb/krisusfs#$T/adb/krisusfs#" \
	-e "s#/data/local/tmp#$TMP#g" -e "s#/storage/emulated/0#$SDC#g"; }
for f in utils.sh hide_new_tmp.sh; do fix <"$ROOT/$f" >"$T/m/$f"; done
chmod +x "$T/m/hide_new_tmp.sh"
{ sed -n '/^# ---- hide \/data\/local\/tmp entries/,/^# ---- leftovers of other root tools/p' "$ROOT/post-boot.sh"
  sed -n '/^# ---- hide non-standard \/sdcard\/Android entries/,/^ksufs_log "post-boot: \/sdcard swept/p' "$ROOT/post-boot.sh"
} | fix >"$T/sweep"
grep -q 'kept_visible' "$T/sweep" || { S=post-boot; fail "the sweeps do not ask kept_visible"; }
K="$T/adb/krisusfs/custom_keep_visible.txt"
sweep() { : >"$CALLS"; PATH="$B:$PATH" "$S" -c '
	cfg_debug_log=0; . "$1/m/utils.sh"; MODDIR="$1/m"; SD="$2"
	cfg_hide_tmp=1 cfg_hide_sdcard=1 cfg_hide_recovery=1; . "$1/sweep"' x "$T" "$SDC"; sort -o "$CALLS" "$CALLS"; }
ev() { : >"$CALLS"; : >"$T/adb/krisusfs/.tmp_hidden"; PATH="$B:$PATH" "$S" "$T/m/hide_new_tmp.sh" n "$TMP" "$1"; }
all="add_sus_path_loop $SDC/Android/com.tool
add_sus_path_loop $SDC/MT2
add_sus_path_loop $SDC/TWRP
add_sus_path_loop $TMP/a.txt
add_sus_path_loop $TMP/keep-me-1
add_sus_path_loop $TMP/keep-me-2
add_sus_path_loop $TMP/new.log"
is() { [ "$(cat "$CALLS")" = "$(printf '%s\n' "$1" | sed '/^$/d' | sort)" ] || fail "$2: $(cat "$CALLS")"; }

for S in dash mksh ash; do
	[ "$S" = ash ] && { command -v busybox >/dev/null 2>&1 || continue; }
	[ "$S" = ash ] || command -v "$S" >/dev/null 2>&1 || continue
	: >"$K"; sweep; is "$all" "an empty list changed the sweep"
	rm -f "$K"; sweep; is "$all" "no list changed the sweep"
	printf '# %s/a.txt\n*\n/data/adb/*\n%s/keep-me-*\r\n/sdcard/MT2/\n%s/Android/com.tool\n' "$TMP" "$TMP" "$SDC" >"$K"
	sweep; is "add_sus_path_loop $SDC/TWRP
add_sus_path_loop $TMP/a.txt
add_sus_path_loop $TMP/new.log" "the boot sweeps"
	ev keep-me-2; is "" "the inotify handler hid a kept entry"
	ev new.log; is "add_sus_path_loop $TMP/new.log" "the inotify handler spared an entry not listed"
done
# the WebUI warns about a last path part made of wildcards only, and about nothing narrower
S=page
if command -v node >/dev/null 2>&1; then
	node -e '
		const src = require("fs").readFileSync(process.argv[1], "utf8");
		const m = src.match(/function keepWarn\(\) \{ \$\("keep-warn"\)\.hidden = !(\/.*\/m)\.test/);
		if (!m) { console.error("no keepWarn regex"); process.exit(1); }
		const re = eval(m[1]);
		const warn = ["*", "/data/local/tmp/*", "/sdcard/*/", "/sdcard/**", "/sdcard/?*", "/sdcard/MT2\n/data/local/tmp/* "];
		const ok = ["", "/data/local/tmp/keep-*", "/sdcard/MT2", "/sdcard/MT?", "# comment", "# /sdcard/*\n/sdcard/MT2"];
		for (const w of warn) if (!re.test(w)) { console.error("no warning for " + JSON.stringify(w)); process.exit(1); }
		for (const o of ok) if (re.test(o)) { console.error("warning for " + JSON.stringify(o)); process.exit(1); }
	' "$ROOT/webroot/app.js" || fail "the broad-pattern warning"
fi
grep -q 'custom_keep_visible.txt' "$ROOT/customize.sh" || fail "custom_keep_visible.txt is not created on install"
for k in f_keep n_keep w_keep n_umount; do
	n=$(grep -oE "\"?$k\"?: ?\"" "$ROOT/webroot/app.js" | wc -l)
	[ "$n" -eq 15 ] || fail "$k has $n languages of 15"
done
echo "PASS keep visible: listed entries spared by the boot sweeps and the watch, everything else hidden as before"
