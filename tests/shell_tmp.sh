#!/bin/sh
# /data/local/tmp as on a stock phone, and the leftovers of other root tools, on a fake tree with
# stubbed stat/chown/susfs (no root needed, nothing outside the temp dir is touched):
#   - a stock folder is left alone; a wrong owner or mode is put back;
#   - a high inode is shown to apps as a free one next to /data/local, never a used one, and the
#     number stays the same on the next boot while it is free;
#   - nothing is spoofed when /data/local itself has a high inode, or the CLI lacks the verb;
#   - only leftovers that exist are hidden;
#   - a folder made anew after boot gets the same treatment (watch_data_local.sh);
#   - the probe reports what an app sees.
#   sh tests/shell_tmp.sh
set -eu
ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
fail() { echo "FAIL shell tmp ($S): $*" >&2; exit 1; }
B="$T/bin"; mkdir -p "$B" "$T/r/data/local/tmp" "$T/r/data/system/NoActive" "$T/r/data/misc" "$T/adb/krisusfs"
D="$T/r/data"
# stat: inodes from $T/ino ("<path> <inode>"), owner and mode of the tmp folder from $T/om
cat >"$B/stat" <<X
#!/bin/sh
shift; f=\$1; shift
[ "\$f" = '%u:%g %a' ] && { cat "$T/om"; exit 0; }
for p; do i=\$(sed -n "s#^\$p ##p" "$T/ino"); i=\${i:-99999}
	[ "\$f" = %i ] && echo "\$i" || echo "\$(cat "$T/om") \$i"; done
X
printf '#!/bin/sh\necho "chown $*" >>"$CALLS"; echo "$1 771" >"%s"\n' "$T/om" >"$B/chown"
printf '#!/bin/sh\necho "chmod $*" >>"$CALLS"\n' >"$B/chmod"
printf '#!/bin/sh\necho "inotifyd $*" >>"$CALLS"\n' >"$B/inotifyd"
printf '#!/bin/sh\n:\n' >"$B/sleep"
cat >"$B/susfs" <<'X'
#!/bin/sh
case "${1:-}" in ''|--help|help) echo "add_sus_path_loop ${VERB-add_sus_kstat_statically}"; exit 0 ;; esac
echo "$*" >>"$CALLS"; exit "${RC:-0}"
X
/bin/chmod +x "$B"/*
export CALLS="$T/calls"
KEEP="$T/adb/krisusfs/.tmp_ino"
run() { : >"$CALLS"; PATH="$B:$PATH" "$S" -c '
	cfg_debug_log=0; . "$1/utils.sh"; SUSFS="$2/bin/susfs"; PERSIST="$2/adb/krisusfs"; KRISUSFS_ROOT="$2/r"; "$3"' x "$ROOT" "$T" "$1"; }
inodes() { printf '%s\n' "$D 3" "$D/local $1" "$D/local/tmp $2" "$D/system 101" "$D/misc 103" >"$T/ino"; }
D11="default default default default default default default default default default default"
one() { [ "$(cat "$CALLS")" = "$1" ] || fail "$2: $(cat "$CALLS")"; }

for S in dash bash mksh; do
	command -v "$S" >/dev/null 2>&1 || continue
	rm -f "$KEEP"; echo '2000:2000 771' >"$T/om"
	inodes 100 102; run stock_shell_tmp; one "" "touched a stock folder"
	inodes 100 734211; run stock_shell_tmp
	one "add_sus_kstat_statically /data/local/tmp 102 $D11" "not the first free inode after /data/local"
	[ "$(cat "$KEEP")" = "734211 102" ] || fail "the shown inode was not kept"
	echo "734211 150" >"$KEEP"; run stock_shell_tmp
	one "add_sus_kstat_statically /data/local/tmp 150 $D11" "the number changed between boots"
	echo "734211 103" >"$KEEP"; run stock_shell_tmp
	one "add_sus_kstat_statically /data/local/tmp 102 $D11" "a number taken since was shown again"
	echo "junk x" >"$KEEP"; run stock_shell_tmp
	one "add_sus_kstat_statically /data/local/tmp 102 $D11" "a damaged note was not survived"
	RC=1 run stock_shell_tmp || fail "a refusal by the kernel stopped the boot script"
	[ -e "$KEEP" ] && fail "a refused spoof was noted as done"
	inodes 500000 734211; run stock_shell_tmp; one "" "spoofed below a high /data/local"
	inodes 100 734211; VERB='' run stock_shell_tmp; one "" "called a verb the CLI lacks"
	inodes 100 102; echo '0:0 755' >"$T/om"; run stock_shell_tmp
	one "chown 2000:2000 $D/local/tmp
chmod 0771 $D/local/tmp" "owner and mode not put back"

	run hide_tool_traces; one "add_sus_path_loop /data/system/NoActive" "leftovers"

	# ---- the /data/local watch
	mkdir -p "$T/m"
	for f in utils.sh hide_new_tmp.sh watch_data_local.sh; do
		sed -e "s#/data/adb/ksu/bin/susfs#$B/susfs#" -e "s#/data/adb/krisusfs#$T/adb/krisusfs#" "$ROOT/$f" >"$T/m/$f"
	done
	printf 'cfg_stock_tmp=1\ncfg_hide_tmp=1\ncfg_hide_tool_traces=1\n' >"$T/adb/krisusfs/config.sh"
	inodes 100 734211; : >"$D/local/tmp/report.txt"; echo report.txt >"$T/adb/krisusfs/.tmp_hidden"; mkdir -p "$D/local/stryker" "$D/local/mine"
	ev() { : >"$CALLS"; PATH="$B:$PATH" KRISUSFS_ROOT="$T/r" "$S" "$T/m/watch_data_local.sh" n "$D/local" "$1"; command sleep 0.2; }
	ev tmp
	grep -q "^add_sus_kstat_statically /data/local/tmp 102 " "$CALLS" || fail "a folder made anew keeps its inode"
	grep -qx "add_sus_path_loop $D/local/tmp/report.txt" "$CALLS" || fail "an entry of the new folder is not hidden"
	grep -qx "inotifyd $T/m/hide_new_tmp.sh $D/local/tmp:nmy" "$CALLS" || fail "the new folder is not watched"
	ev stryker; one "add_sus_path_loop /data/local/stryker" "a leftover that came after boot"
	ev mine; one "" "a folder that is nobody's trace was hidden"
	ev gone; one "" "an entry already gone did something"
	rm -rf "$D/local/stryker" "$D/local/mine" "$D/local/tmp/report.txt"

	# ---- the probe, section F
	printf '#!/bin/sh\necho 0\n' >"$B/id"
	cat >"$B/su" <<'X'
#!/bin/sh
[ "$1" = 2000 ] && { echo 2000; exit; }
[ "$1" = 19999 ] && echo "$APP"
X
	/bin/chmod +x "$B/id" "$B/su"; mkdir -p "$T/mods"; echo '2000:2000 771' >"$T/om"; rm -f "$KEEP"
	probe() { PATH="$B:$PATH" APP="$1" KL_MODULES="$T/mods" KL_TMPDIR="$D/local/tmp" KL_TMPKEEP="$KEEP" \
		"$S" "$ROOT/diagnostics/vfs_probe.sh" 2>/dev/null | sed -n '/^\[F\]/,$p' >"$T/f"; }
	probe 734211; grep -q '^  ! inode 734211' "$T/f" || fail "probe: a visible high inode is not marked: $(cat "$T/f")"
	probe 102; grep -q '^  ok  inode: приложение видит 102' "$T/f" || fail "probe: the spoof is not recognised: $(cat "$T/f")"
	echo "734211 102" >"$KEEP"; probe 734211; grep -q '^  ·   inode 734211' "$T/f" || fail "probe: an unverifiable spoof is called a fault: $(cat "$T/f")"
	echo '0:0 755' >"$T/om"; probe 102; grep -q '^  ! владелец 0:0' "$T/f" || fail "probe: a wrong owner is not marked"
done

# ---- wiring: moved-in files count too, every new switch is in the page in all languages
grep -q '/data/local/tmp:nmy' "$ROOT/post-boot.sh" || fail "files moved into /data/local/tmp are not watched"
S=page
for k in stock_tmp hide_tool_traces; do
	grep -q "^cfg_$k=1" "$ROOT/config.sh" || fail "cfg_$k is not in config.sh"
	for p in t s; do
		n=$(grep -oE "\"?${p}_$k\"?: ?\"" "$ROOT/webroot/app.js" | wc -l)
		[ "$n" -eq 15 ] || fail "${p}_$k has $n languages of 15"
	done
done
echo "PASS shell tmp: owner, mode and inode as on a stock phone, tool leftovers hidden, late changes caught, the probe tells what an app sees"
