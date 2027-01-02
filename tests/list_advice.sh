#!/bin/sh
# The personal recommendations at the end of the probe (diagnostics/list_advice.sh) on a fake phone:
# a tree, lists, packages.list, mountinfo, maps and a susfs stub. All names are invented or public
# names of tools. Every rule has its case and the case where it must stay silent.
#   sh tests/list_advice.sh [shell...]        dash, mksh and busybox ash by default
set -eu
ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
fail() { echo "FAIL list advice ($S, $C): $*" >&2; sed 's/^/    /' "$T/out" >&2; exit 1; }
S=setup; C=names; NR=0; : >"$T/out"; B="$T/bin"; TAB=$(printf '\t')
A="$ROOT/diagnostics/list_advice.sh"
mkdir -p "$B"
cat >"$B/susfs" <<'X'
#!/bin/sh
[ "$#" = 0 ] || [ "$1" = --help ] || [ "$1" = help ] || echo "WRITE $*" >>"$CALLS"
echo "${VERBS-add_sus_path add_sus_path_loop add_sus_map set_priority_uid_filter}"
X
cat >"$B/ksud" <<'X'
#!/bin/sh
case "$1 $2" in
"feature get") # as userspace/ksud/src/feature.rs of KernelSU, KernelSU-Next and SukiSU prints it
	case "${UMVAL-1}" in
	none) echo "Feature '$3' is not supported by kernel" ;;
	odd) echo "kernel_umount => maybe"; exit 1 ;;
	*) echo "Feature: $3 (1)"; echo "Description: Kernel Umount - 0 disabled, 1 enabled"; echo "Value: ${UMVAL-1}"
		[ "${UMVAL-1}" = 0 ] && echo "Status: disabled" || echo "Status: enabled" ;;
	esac ;;
"umount list") [ -n "${KUM:-}" ] || { echo "error: unrecognized subcommand 'umount'" >&2; exit 2; }
	printf 'Mount Point\tFlags\n----------\t-----\n%s\t2\n' "$KUM" ;;
*) echo "WRITE ksud $*" >>"$CALLS" ;;
esac
X
printf '#!/bin/sh\nexec busybox ash "$@"\n' >"$B/ash"; chmod +x "$B"/*
export CALLS="$T/calls"; : >"$CALLS"

proc() {   # <pid> <uid> <mapped files...>
	mkdir -p "$F/proc/$1"; printf 'Name:\tx\nUid:\t%s\t%s\t%s\t%s\n' "$2" "$2" "$2" "$2" >"$F/proc/$1/status"
	_pr=$1; shift 2; for _m in "$@"; do echo "7f0000-7f1000 r-xp 00000000 fd:2c 77    $_m"; done >"$F/proc/$_pr/maps"
}
bare() {   # a phone of its own for each case: no /sdcard, no root tool, an empty /data/local/tmp
	C=$1; NR=$((NR + 1)); F="$T/$NR"; R="$F/r"; P="$F/p"; M="$F/mods"; SDC="$R/storage/emulated/0"; cfg=''
	mkdir -p "$R/data/local/tmp" "$R/data/system" "$R/data/adb/modules" "$P" "$M" "$F/proc/1"; : >"$F/live"
	cp "$ROOT/config.sh" "$P/config.sh"
	cat >"$R/data/system/packages.list" <<-'L'
	com.example.home 10100 0 /data/user/0/com.example.home platform:privapp:targetSdkVersion=36 3003
	com.example.chat 10101 0 /data/user/0/com.example.chat default:targetSdkVersion=36 3003
	L
	echo '35 1 253:5 / /my_product ro - erofs /dev/block/dm-5 ro' >"$F/mi"
	proc 501 10101 /system/lib64/libc.so
}
fresh() {   # the same with all that the module hides by itself: still nothing to recommend
	bare "$1"; mkdir -p "$SDC/Android/data" "$SDC/Android/media" "$SDC/MT2" "$SDC/TWRP" "$SDC/Android/tool" "$SDC/Music"
	: >"$R/data/local/tmp/report.txt"
	echo 'com.sukisu.nova 10200 0 /data/user/0/com.sukisu.nova default:targetSdkVersion=36 3003' >>"$R/data/system/packages.list"
	proc 502 10200 /data/adb/modules/demo/lib/manager_only.so
	echo '2000000101 35 254:44 /adb/asb/x/my_product/etc/list.xml /my_product/etc/list.xml ro - f2fs /dev/block/dm-44 rw' >>"$F/mi"
}
run() {   # the lists are P/*.txt, switches in $cfg
	for _c in $cfg; do sed -i "s/^${_c%=*}=.*/$_c/" "$P/config.sh"; done
	find "$R" "$P" "$M" | sort >"$F/before"
	PATH="$B:$PATH" KL_RECS=${WEB-1} KL_HOME="$ROOT" KL_PERSIST="$P" KL_SUSFS="$B/susfs" KL_KSUD="$B/ksud" KL_MODULES="$M" \
		KRISUSFS_ROOT="$R" KL_PROC="$F/proc" KL_MOUNTINFO1="$F/mi" KL_MODLIVE="$F/live" KL_OVL="${OVL-$F/ovl}" KL_OWN="$F/own" "$S" "$A" >"$T/out" 2>"$T/err" || fail "exit code"
	[ -s "$T/err" ] && { cat "$T/err" >&2; fail "errors on stderr"; }
	find "$R" "$P" "$M" | sort | cmp -s - "$F/before" || fail "a file appeared or went away"
	[ -s "$CALLS" ] && fail "something was written: $(cat "$CALLS")"
	sed -n '/^@@KL-REC 1/,/^@@KL-REC end/p' "$T/out" | sed '1d;$d' >"$T/block"
	grep -vE '^(info|have)' "$T/block" >"$T/recs" || :
}
has() { printf '%s\t%s\t%s\t%s\t%s\n' "$@" >"$T/want"; grep -qxF -e "$(cat "$T/want")" "$T/block" || fail "no line: $*"; }
only() { [ "$(wc -l <"$T/recs")" -eq "$1" ] || fail "$1 lines expected"; }
none() { only 0; grep -q 'вносить нечего' "$T/out" || fail "nothing to add is not said"; }
SD=/storage/emulated/0

# post-boot.sh and the probe name the same folders
for v in SD_SDCARD SD_RECOVERY; do
	n=$(sed -n "s/^$v=\"\(.*\)\"/\1/p" "$A"); [ -n "$n" ] || fail "no $v"
	grep -q "^[[:space:]]*for name in $n; do" "$ROOT/post-boot.sh" || fail "post-boot.sh does not hide exactly: $n"
done

for S in ${*:-dash mksh ash}; do
	[ "$S" = ash ] && { command -v busybox >/dev/null 2>&1 || continue; }
	[ "$S" = ash ] || command -v "$S" >/dev/null 2>&1 || continue

	fresh clean; run; none
	has have - have 1 /data/adb; has have - have 1 /data/local/tmp; has have - have 3 /sdcard; has have - have 1 getpriority
	grep -q 'Скрывает сам (мест): /data/adb — 1, /data/local/tmp — 1, /sdcard — 3, getpriority — 1$' "$T/out" || fail "what is hidden already is not said"
	grep -q 'включено$' "$T/out" || fail "where hiding acts is not said"
	fresh 'clean with working lists'
	: >"$SDC/mine"; mkdir -p "$R/data/adb/modules/demo/lib"; : >"$R/data/adb/modules/demo/lib/a.so"
	echo "$SD/mine" >"$P/custom_sus_path_loop.txt"; echo com.example.chat >"$P/custom_uid_filter.txt"
	echo /data/adb/modules/demo/lib/a.so >"$P/custom_sus_map.txt"; printf '# note\n/sdcard/Music\n/data/local/tmp/keep-*\n' >"$P/custom_keep_visible.txt"
	run; none

	fresh 'names detectors ask for'
	mkdir -p "$SDC/NP" "$SDC/.OShin" "$SDC/Download/advanced" "$SDC/xzr.hkf" "$R/data/local/xbin" "$R/data/local/bin"
	: >"$R/data/local/xbin/su"; : >"$R/data/local/bin/mytool"
	echo /sdcard/xzr.hkf/ >"$P/custom_sus_path_loop.txt"; echo /sdcard/NP >"$P/custom_keep_visible.txt"
	run; has add loop rootbin - /data/local/xbin/su; has add loop sd - $SD/.OShin; has add loop sd_own - $SD/Download/advanced
	only 3   # the module does not hide NP by itself: the line is the user's decision, not a mistake
	head -n 1 "$T/recs" | grep -q rootbin || fail "the strongest is not first"
	VERBS=add_sus_mount; export VERBS; run; unset VERBS; if grep -q "^add" "$T/recs"; then fail "advice the CLI cannot do"; fi
	grep -q 'CLI SUSFS не отвечает' "$T/out" || fail "a CLI without the commands is not said"

	bare 'no /sdcard'; echo $SD/gone >"$P/custom_sus_path_loop.txt"; run; none
	grep -q '/sdcard недоступна' "$T/out" || fail "not said that /sdcard was not read"
	grep -q '^@@KL-REC 1 0 0 1$' "$T/out" && grep -q 'из того, что удалось проверить' "$T/out" || fail "a partial check is called complete"

	fresh 'dot-names in tmp'
	for f in .old .new .hma_probe .kept; do : >"$R/data/local/tmp/$f"; done
	touch -d '3 days ago' "$R/data/local/tmp/.old" "$R/data/local/tmp/.hma_probe" "$R/data/local/tmp/.kept" "$R/data/local/tmp/report.txt"
	echo /data/local/tmp/.kept >"$P/custom_keep_visible.txt"; run; has add loop tmp_dot - /data/local/tmp/.old; only 1

	fresh 'switches instead of lines'
	: >"$R/data/DNA"; cfg='cfg_hide_data_adb=0 cfg_hide_tmp=0 cfg_hide_sdcard=0 cfg_hide_recovery=0 cfg_hide_tool_traces=0 cfg_hide_tool_uids=0 cfg_hide_sus_mounts=0'
	run; has sw - sw /data/adb cfg_hide_data_adb; has sw - sw /data/local/tmp/report.txt cfg_hide_tmp; has sw - sw $SD/MT2 cfg_hide_sdcard
	has sw - sw $SD/TWRP cfg_hide_recovery; has sw - sw /data/DNA cfg_hide_tool_traces; has sw - sw com.sukisu.nova cfg_hide_tool_uids
	has sw - sw /my_product/etc/list.xml cfg_hide_sus_mounts; only 7
	bare 'switches off, nothing to hide'; mkdir -p "$SDC/Android/data"
	cfg='cfg_hide_tmp=0 cfg_hide_sdcard=0 cfg_hide_recovery=0 cfg_hide_tool_traces=0 cfg_hide_tool_uids=0 cfg_hide_rom_traces=0 cfg_hide_module_loops=0 cfg_hide_zygisk_maps=0 cfg_hide_overlay_idmap=0 cfg_hide_sus_mounts=0'
	run; none
	fresh 'loops, ROM, idmap'; mkdir -p "$R/system/addon.d" "$R/sys/block/loop7/loop" "$R/sys/block/loop8/loop" "$R/data/resource-cache"
	echo /data/adb/modules.img >"$R/sys/block/loop7/loop/backing_file"; echo /system/apex/a.apex >"$R/sys/block/loop8/loop/backing_file"
	: >"$R/data/resource-cache/vendor@DemoFrameworkOverlay.apk@idmap"; run; none
	cfg='cfg_hide_rom_traces=0 cfg_hide_module_loops=0 cfg_hide_overlay_idmap=0'; run
	has sw - sw /system/addon.d cfg_hide_rom_traces; has sw - sw /proc/fs/ext4/loop7 cfg_hide_module_loops; only 3

	fresh 'UIDs of root tools'
	printf 'com.omarea.vtools 10301 0 /d default 1\norg.adaway 10302 0 /d default 1\nbin.mt.termex 10303 0 /d default 1\n' >>"$R/data/system/packages.list"
	proc 601 10301; run; has add uid uid_run - com.omarea.vtools; has add uid uid_inst - org.adaway; only 2
	printf 'com.omarea.vtools\norg.adaway\n' >"$P/custom_uid_filter.txt"; run; none
	: >"$P/custom_uid_filter.txt"; cfg=cfg_uid_filter=1; run; none

	fresh 'maps'
	mkdir -p "$R/data/adb/modules/demo/lib" "$R/data/adb/modules/demo/zygisk" "$R/data/adb/modules/krizygisk/lib"
	for f in demo/lib/hook.so demo/zygisk/arm64-v8a.so demo/lib/code.dex demo/lib/manager_only.so demo/lib/listed.so krizygisk/lib/l.so; do : >"$R/data/adb/modules/$f"; done
	q=/data/adb/modules; echo $q/demo/lib/listed.so >"$P/custom_sus_map.txt"
	proc 701 10101 $q/demo/lib/hook.so $q/demo/zygisk/arm64-v8a.so $q/demo/lib/code.dex $q/demo/lib/listed.so $q/krizygisk/lib/l.so "$q/demo/lib/old.so (deleted)" $q/demo/lib/absent.so
	proc 702 10100 $q/demo/lib/hook.so; proc 703 1000 $q/demo/lib/manager_only.so
	run; has add map map demo $q/demo/lib/hook.so; has sw - sw $q/demo/lib/code.dex cfg_hide_dex_maps; only 2
	cfg='cfg_hide_zygisk_maps=0 cfg_hide_dex_maps=1'; run; has sw - sw $q/demo/zygisk/arm64-v8a.so cfg_hide_zygisk_maps; only 2

	bare 'maps, no root tool installed'; mkdir -p "$R/data/adb/modules/demo/lib"; : >"$R/data/adb/modules/demo/lib/hook.so"
	proc 701 10101 $q/demo/lib/hook.so; run; has add map map demo $q/demo/lib/hook.so; only 1

	late='612 40 254:44 /adb/modules/demo/system/etc/x.conf /system/etc/x.conf ro - f2fs /dev/block/dm-44 rw'
	fresh 'kernel umount'
	mkdir -p "$M/demo" "$M/off"; : >"$M/off/disable"; echo "$late" >>"$F/mi"
	cat >>"$F/mi" <<-'I'
	613 40 254:44 /adb/modules/AutoSystemBoost/a /odm/etc/a ro - f2fs /dev/block/dm-44 rw
	614 40 254:44 /adb/modules/krizygisk/b /system/etc/b ro - f2fs /dev/block/dm-44 rw
	615 40 254:44 /adb/modules/krintegrity/c /system/etc/c ro - f2fs /dev/block/dm-44 rw
	616 40 254:44 /adb/modules/off/d /system/etc/d ro - f2fs /dev/block/dm-44 rw
	617 40 254:44 /adb/modules/demo/part /vendor ro - f2fs /dev/block/dm-44 rw
	618 40 254:44 /adb/modules/demo/e /data/adb/demo ro - f2fs /dev/block/dm-44 rw
	2000000300 40 254:44 /adb/modules/demo/f /system/etc/f ro - f2fs /dev/block/dm-44 rw
	I
	run; has add umount umount demo /system/etc/x.conf; only 1
	grep -q 'Действует только на приложения с включённым «Размонтировать модули»' "$T/out" || fail "the limit of kernel umount is not said"
	cfg=cfg_kernel_umount=0; run; has sw - sw /system/etc/x.conf cfg_kernel_umount; only 1
	mkdir "$M/krizygisk"; echo managedFeatures=kernel_umount >"$M/krizygisk/module.prop"; run; has add umount umount demo /system/etc/x.conf
	for v in 2 odd; do UMVAL=$v; export UMVAL; run; has add umount umount demo /system/etc/x.conf; done   # unknown output changes nothing
	UMVAL=none; run; none; UMVAL=0; run; unset UMVAL; none   # KriZygisk unmounts without the kernel: the list is idle
	VERBS='add_sus_path_loop add_sus_map add_sus_mount'; export VERBS; run; none; cfg=cfg_hide_module_mounts=0; run
	unset VERBS; has sw - sw /system/etc/x.conf cfg_hide_module_mounts; only 1
	cfg=cfg_hide_module_mounts=1; echo /system/etc/x.conf >"$P/custom_kernel_umount.txt"; run; none
	: >"$P/custom_kernel_umount.txt"; VERBS='add_sus_path_loop add_sus_map'; KUM=/system/etc/x.conf; export VERBS KUM; run; unset VERBS KUM; none   # SukiSU has it in the list
	rm -r "$M/krizygisk"; cfg=cfg_kernel_umount=0; UMVAL=none; export UMVAL; run; unset UMVAL; none   # no such feature: the switch is no advice

	fresh 'many binds of one module'; printf 'demofold\tdemo\n' >"$F/own"
	i=0; while [ $i -lt 30 ]; do echo "7$i 40 254:44 /adb/demofold/c$i /my_product/etc/c$i ro - f2fs /dev/block/dm-44 rw" >>"$F/mi"; i=$((i + 1)); done
	echo '799 40 254:44 /adb/other/z /my_product/etc/z ro - f2fs /dev/block/dm-44 rw' >>"$F/mi"; mkdir "$SDC/NP"; echo relative >"$P/custom_sus_map.txt"
	run; has add umount umount demo /my_product/etc/c0; only 12; has del map noop - relative; grep -q '^@@KL-REC 1 12 20 0$' "$T/out" || fail "count"

	# a folder of its own for every country is still one module
	fresh 'one bind per country'; i=0; while [ $i -lt 30 ]; do echo "7$i 40 254:44 /adb/modules/demo/r/$i /my_region/c$i/etc/list.xml ro - f2fs /dev/block/dm-44 rw" >>"$F/mi"; i=$((i + 1)); done
	echo relative >"$P/custom_sus_map.txt"; printf '  # a note\n\t# another\n' >"$P/custom_uid_filter.txt"; cp "$P/custom_uid_filter.txt" "$P/custom_kernel_umount.txt"
	run; has del map noop - relative; only 12; [ "$(sed -n 4p "$T/recs" | cut -f 1)" = del ] || fail "one module takes the top of the list"
	if grep -q note "$T/block"; then fail "a comment is taken for a line"; fi
	# resource overlays mounted one by one are not offered for unmounting
	fresh 'RRO binds'; for i in 1 2 3 4; do echo "8$i 40 254:44 /adb/modules/demo/system/product/overlay/O$i.apk /product/overlay/O$i.apk ro - f2fs /dev/block/dm-44 rw" >>"$F/mi"; done
	run; none; has info - ov_rro demo /product/overlay; [ "$(grep -c '^info' "$T/block")" = 1 ] || fail "one note expected"
	cfg=cfg_kernel_umount=0; run; none; has info - ov_idle demo /product/overlay

	# overlay with an ordinary id: price and effect, never a plain fix
	ov='71 35 0:60 / /product/overlay ro - overlay KSU ro,lowerdir=/data/adb/modules/demotheme/system/product/overlay:/product/overlay'
	fresh 'overlay of a theme'; echo "$ov" >>"$F/mi"; printf '/product/overlay\tdemotheme\n' >"$F/ovl"
	run; none; has info - ov_rro demotheme /product/overlay; grep -q 'не сбой KriSUSFS, лучше оставить' "$T/out" || fail "no careful advice"
	OVL=''; run; none; has info - ov_rro demotheme /product/overlay; unset OVL   # alone, from mountinfo
	KUM=/product/overlay; export KUM; run; unset KUM; if grep -q ov_ "$T/block"; then fail "advice for a mount the kernel unmounts already"; fi
	UMVAL=0; export UMVAL; run; has info - ov_rro demotheme /product/overlay
	mkdir -p "$M/krizygisk"; echo managedFeatures=kernel_umount >"$M/krizygisk/module.prop"; run; has info - ov_idle demotheme /product/overlay; none
	UMVAL=1; run; has info - ov_rro demotheme /product/overlay; unset UMVAL
	fresh 'other overlays'
	echo '72 35 0:61 / /system/etc ro - overlay KSU ro' >>"$F/mi"; echo '73 35 0:62 / /vendor ro - overlay KSU ro' >>"$F/mi"; echo '2000000400 35 0:63 / /odm/etc ro - overlay KSU ro' >>"$F/mi"
	printf '/system/etc\tdemo\n/system/etc\tsecond\n/vendor\tdemo\n/odm/etc\tdemo\n/gone/x\tdemo\n' >"$F/ovl"; run
	has add umount umount_ov 'demo, second' /system/etc; has info - ov_idle demo /vendor; only 1; [ "$(grep -c '^info' "$T/block")" = 1 ] || fail "one note expected"

	# no SUSFS id anywhere: a mount from the usual place is the manager's own, from elsewhere it is not
	bare 'umount without SUSFS ids'; echo "$late" >>"$F/mi"; run; none
	echo '619 40 254:44 /adb/modules/demo/work/y /system/etc/y ro - f2fs /dev/block/dm-44 rw' >>"$F/mi"; run; has add umount umount demo /system/etc/y; only 1

	fresh 'hygiene of the path lists'
	mkdir -p "$R/system/etc" "$R/vendor/etc" "$R/system/addon.d"; : >"$R/system/etc/stock.xml"; : >"$R/vendor/etc/added.xml"; for f in a b c; do : >"$SDC/$f"; done
	echo /vendor/etc/added.xml >"$F/live"
	printf '%s\n' $SD/a /sdcard/a /data/adb $SD/MT2 $SD/b $SD/b relative/x /system/etc/stock.xml /vendor/etc/added.xml /system/bin/su $SD/later >"$P/custom_sus_path_loop.txt"
	mkdir -p "$R/system/bin"; : >"$R/system/bin/su"   # KernelSU answers root for it
	printf '%s\r\n' $SD/a /sdcard/c $SD/gone /system/addon.d >"$P/custom_sus_path.txt"
	run; has del loop sysfile - /system/etc/stock.xml; has del loop dup - /sdcard/a; has del loop dup same $SD/b; has del loop auto - /data/adb
	has del loop auto - $SD/MT2; has del loop noop - relative/x; has del path dup - $SD/a; has move path volatile - /sdcard/c
	has del path dead - $SD/gone; has del loop dead_loop - $SD/later; only 10

	fresh 'hygiene of the other lists'
	mkdir -p "$R/data/adb/modules/demo/zygisk"; : >"$R/data/adb/modules/demo/zygisk/x.so"
	printf '%s\n' /data/adb/modules/demo /data/gone.so /data/adb/modules/demo/zygisk/x.so >"$P/custom_sus_map.txt"
	printf '%s\n' /my_product/etc/list.xml /system/etc/nothing /my_product '/my_product/a b' >"$P/custom_kernel_umount.txt"
	echo '630 35 254:44 /adb/modules/demo/a\040b /my_product/a\040b ro - f2fs /dev/block/dm-44 rw' >>"$F/mi"
	echo 'com.omarea.vtools 10310 0 /d default:privapp 1' >>"$R/data/system/packages.list"
	printf '%s\n' com.omarea.vtools com.example.home com.example.gone com.sukisu.nova '/not/a package' >"$P/custom_uid_filter.txt"
	run; has del map noop - /data/adb/modules/demo; has del map dead - /data/gone.so; has del map auto - /data/adb/modules/demo/zygisk/x.so
	has del umount owner AutoSystemBoost /my_product/etc/list.xml; has del umount nomount - /system/etc/nothing
	has del uid uid_sys - com.example.home; has del uid dead - com.example.gone; has del uid auto - com.sukisu.nova; has del uid noop - '/not/a package'; only 9

	fresh 'keep visible'
	printf '%s\n' '/data/local/tmp/*' '/sdcard/?*' '*' /data/adb/x '/sdcard/MT*' /sdcard/Android/other >"$P/custom_keep_visible.txt"
	run; has del keep wide - '/data/local/tmp/*'; has del keep wide - '/sdcard/?*'; has del keep noop - '*'; has del keep noop - /data/adb/x
	has del keep keep $SD/MT2 '/sdcard/MT*'; only 5
	cfg=cfg_hide_sdcard=0; run; if grep -q 'keep	keep' "$T/recs"; then fail "the line is blamed for a switch that is off"; fi
	fresh 'keep visible, names not hidden by the module'; mkdir "$SDC/NP" "$SDC/xinhao"; : >"$R/data/local/tmp/resetprop"
	printf '%s\n' /sdcard/NP '/sdcard/xin*' >"$P/custom_keep_visible.txt"; run; none
	echo '/data/local/tmp/reset*' >>"$P/custom_keep_visible.txt"; run; has del keep keep /data/local/tmp/resetprop '/data/local/tmp/reset*'; only 1

	bare 'names nobody should enter'; nl=$(printf 'a\nb')
	for f in ".q'uote" ".$nl" ".tab${TAB}x" ".end "; do : >"$R/data/local/tmp/$f"; touch -d '3 days ago' "$R/data/local/tmp/$f"; done; run; none

	fresh 'cap'; i=0; while [ $i -lt 20 ]; do echo "/data/gone$i"; i=$((i + 1)); done >"$P/custom_sus_path_loop.txt"
	mkdir "$SDC/NP"; run; only 12; grep -q '^@@KL-REC 1 12 9 0$' "$T/out" || fail "the rest is not counted"; head -n 1 "$T/recs" | grep -q "$SD/NP" || fail "order"

	fresh 'no block without KL_RECS'; mkdir "$SDC/NP"; WEB=''; run; unset WEB; if grep -q '@@KL-REC' "$T/out"; then fail "a block for the WebUI in the plain report"; fi
	grep -q "внести в «add_sus_path_loop»" "$T/out" || fail "no readable line"
done

# a phone without /tmp: toybox mktemp fails, the section works all the same
S=sh; fresh 'no mktemp'; mkdir "$SDC/NP"; printf '#!/bin/sh\nexit 1\n' >"$B/mktemp"; chmod +x "$B/mktemp"; run; rm "$B/mktemp"
has add loop sd - $SD/NP; only 1

# the probe ends with this section, the WebUI knows every reason in every language
C=wiring; S=sh
grep -q '^  \. "\$ADVICE"' "$ROOT/diagnostics/vfs_probe.sh" || fail "the probe does not run it"
for k in $(sed -n '/^why()/,/^}/p' "$A" | sed -n 's/^    \([a-z_]*\)) W=.*/\1/p'); do
	n=$(grep -oE "\"?r_$k\"?: ?\"" "$ROOT/webroot/app.js" | wc -l); [ "$n" -eq 15 ] || fail "r_$k has $n languages of 15"
done
echo "PASS list advice: each rule, its silent case, switches before lines, nothing written"
