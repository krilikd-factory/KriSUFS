#!/bin/sh
# The automatic hiding added in v0.1.19, run against a fake /proc + /sys tree with a recording
# susfs stub (nothing touches this machine's /proc):
#   - spoof_cmdline cleans only the unlock tells of /proc/bootconfig (GKI) or /proc/cmdline,
#     leaves every other byte, and sets nothing when there is no tell;
#   - hide_module_loops hides only loops backed by a file under /data/adb, never APEX loops;
#   - hide_rom_traces hides addon.d and lineage init scripts, and is a no-op on a stock tree.
#   sh tests/auto_hiding.sh
set -eu
ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
fail() { echo "FAIL auto hiding: $*" >&2; exit 1; }
cat >"$T/susfs" <<'S'
#!/bin/sh
case "$1" in
  ''|--help|help) echo "set_cmdline_or_bootconfig add_sus_path add_sus_path_loop add_sus_map"; exit 0 ;;
esac
echo "$*" >>"$SUSFS_LOG"
S
chmod +x "$T/susfs"
export SUSFS_LOG="$T/calls"
run() { # <function>
	: >"$SUSFS_LOG"
	( cfg_debug_log=0; . "$ROOT/utils.sh"; SUSFS="$T/susfs"; PERSIST="$T/persist"; KRISUSFS_ROOT="$T/r"
	  MODULES_DIR="$T/adb/modules"; "$1" )
}
mkdir -p "$T/r/proc" "$T/persist"

# ---- GKI bootconfig, unlocked
cat >"$T/r/proc/bootconfig" <<'B'
androidboot.hardware = "qcom"
androidboot.verifiedbootstate = "orange"
androidboot.vbmeta.device_state = "unlocked"
androidboot.warranty_bit = "1"
androidboot.verifiedbooterror = "1"
androidboot.serialno = "abc123"
B
printf 'console=null androidboot.hardware=qcom\n' >"$T/r/proc/cmdline"
run spoof_cmdline
f="$T/persist/fake_files/bootconfig"
[ -f "$f" ] || fail "no fake bootconfig written"
grep -qx "set_cmdline_or_bootconfig $f" "$SUSFS_LOG" || fail "susfs not pointed at the fake bootconfig: $(cat "$SUSFS_LOG")"
grep -q 'verifiedbootstate = "green"' "$f" || fail "verifiedbootstate not green"
grep -q 'device_state = "locked"' "$f" || fail "device_state not locked"
grep -q 'warranty_bit = "0"' "$f" || fail "warranty_bit not 0"
grep -q verifiedbooterror "$f" && fail "verifiedbooterror line kept"
grep -qx 'androidboot.serialno = "abc123"' "$f" || fail "an unrelated parameter changed"
grep -qx 'androidboot.hardware = "qcom"' "$f" || fail "an unrelated parameter changed"
[ "$(wc -l <"$f")" -eq 5 ] || fail "line count changed beyond the dropped error line"

# ---- KRINTEGRITY with its boot-state step off: the properties show the real state, so does bootconfig
mkdir -p "$T/adb/modules/krintegrity" "$T/adb/krintegrity/config/val"
for k in toggle_prop_handler toggle_boot_state_props; do
	printf 0 >"$T/adb/krintegrity/config/val/$k.val"; rm -f "$f"; run spoof_cmdline
	[ -s "$SUSFS_LOG" ] && fail "bootconfig spoofed while KRINTEGRITY $k=0: $(cat "$SUSFS_LOG")"
	printf 1 >"$T/adb/krintegrity/config/val/$k.val"
done
run spoof_cmdline
grep -qx "set_cmdline_or_bootconfig $f" "$SUSFS_LOG" || fail "bootconfig not spoofed with KRINTEGRITY boot-state on"
printf 0 >"$T/adb/krintegrity/config/val/toggle_boot_state_props.val"; : >"$T/adb/modules/krintegrity/disable"
run spoof_cmdline
grep -qx "set_cmdline_or_bootconfig $f" "$SUSFS_LOG" || fail "a disabled KRINTEGRITY still decides the boot state"
rm -rf "$T/adb"

# ---- a locked phone: nothing to clean, nothing set
printf 'androidboot.verifiedbootstate = "green"\nandroidboot.vbmeta.device_state = "locked"\n' >"$T/r/proc/bootconfig"
rm -f "$f"; run spoof_cmdline
[ -s "$SUSFS_LOG" ] && fail "set on a locked phone: $(cat "$SUSFS_LOG")"
[ -e "$f" ] && fail "fake file left on a locked phone"

# ---- older kernel: tells on /proc/cmdline, no androidboot in bootconfig
: >"$T/r/proc/bootconfig"
printf 'console=null androidboot.verifiedbootstate=orange androidboot.flash.locked=0 androidboot.verifyerrorpart=boot androidboot.mode=normal\n' >"$T/r/proc/cmdline"
run spoof_cmdline
c="$T/persist/fake_files/cmdline"
[ "$(cat "$c")" = 'console=null androidboot.verifiedbootstate=green androidboot.flash.locked=1 androidboot.mode=normal' ] || fail "cmdline cleaned wrong: $(cat "$c")"

# ---- loops: only the one backed by /data/adb
for n in 0 7; do mkdir -p "$T/r/sys/block/loop$n/loop" "$T/r/proc/fs/ext4/loop$n" "$T/r/proc/fs/jbd2/loop$n-8"; done
echo /apex/com.android.art.apex >"$T/r/sys/block/loop0/loop/backing_file"
echo /data/adb/ksu/modules.img >"$T/r/sys/block/loop7/loop/backing_file"
run hide_module_loops
[ "$(sort "$SUSFS_LOG" | tr '\n' ' ')" = "add_sus_path /proc/fs/ext4/loop7 add_sus_path /proc/fs/jbd2/loop7-8 " ] || fail "loops: $(cat "$SUSFS_LOG")"

# ---- ROM traces: none on stock, addon.d + lineage rc on a custom ROM
mkdir -p "$T/r/system/etc/init"; : >"$T/r/system/etc/init/surfaceflinger.rc"
run hide_rom_traces
[ -s "$SUSFS_LOG" ] && fail "hid something on a stock tree: $(cat "$SUSFS_LOG")"
mkdir -p "$T/r/system/addon.d"; : >"$T/r/system/etc/init/init.lineage.rc"
run hide_rom_traces
[ "$(sort "$SUSFS_LOG" | tr '\n' ' ')" = "add_sus_path /system/addon.d add_sus_path /system/etc/init/init.lineage.rc " ] || fail "rom traces: $(cat "$SUSFS_LOG")"

# ---- /data/local/tmp entries created after boot (inotifyd handler)
mkdir -p "$T/adb/krisusfs" "$T/tmp"
sed -e "s#/data/adb/ksu/bin/susfs#$T/susfs#" -e "s#/data/adb/krisusfs#$T/adb/krisusfs#" "$ROOT/hide_new_tmp.sh" >"$T/hnt.sh"
newtmp() { : >"$SUSFS_LOG"; sh "$T/hnt.sh" n "$T/tmp" "$1"; }
: >"$T/tmp/report.txt"; : >"$T/tmp/.scratch"
newtmp report.txt
grep -qx "add_sus_path_loop $T/tmp/report.txt" "$SUSFS_LOG" || fail "a new /data/local/tmp entry was not hidden"
newtmp report.txt
[ -s "$SUSFS_LOG" ] && fail "the same name was added to the kernel twice"
newtmp .scratch
[ -s "$SUSFS_LOG" ] && fail "a dot-name scratch file was hidden"
newtmp gone.zip
[ -s "$SUSFS_LOG" ] && fail "an entry that is already gone was hidden"
newtmp ''
[ -s "$SUSFS_LOG" ] && fail "an event without a name did something"

echo "PASS auto hiding: boot parameters cleaned of unlock tells only and only while KRINTEGRITY forges the boot state too, module loops, ROM leftovers and late /data/local/tmp entries hidden, stock left alone"
