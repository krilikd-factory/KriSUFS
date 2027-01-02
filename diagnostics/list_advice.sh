#!/system/bin/sh
# What to enter on the "Lists" page of this phone. Sourced by vfs_probe.sh as its last section, runs
# alone too:  sh list_advice.sh
#
# Read-only: it reads the settings, the lists, /data/local, /sdcard, packages.list, mountinfo and the
# maps of running apps, and writes only to its own temporary folder.
#
# What a line on the page really does (kernel side of SUSFS 2.x):
#   add_sus_path       marks the file once, at boot, before /sdcard is unlocked: no path, no effect.
#                      Made anew, the file is visible again.
#   add_sus_path_loop  the same mark, set again at every app start; the path may appear later.
#   add_sus_map        hides the mapping of a real file from /proc/self/maps.
#   kernel umount      unmounts a mount point, in apps with "Umount modules" on and isolated processes.
# The first three act in the same processes only: sus_path, sus_path_loop and sus_map ask for the mark
# TIF_PROC_UMOUNTED, which the kernel sets on a process the main Zygote starts for an app with
# "Umount modules" on, or as an isolated one (fs/susfs.c, KernelSU hook/setuid_hook.c).
#   uid filter         getpriority() gives no answer about the package; works with cfg_hide_tool_uids.
#   keep visible       an exception from the automatic hiding of /data/local/tmp and /sdcard.
#
# KL_RECS=1 adds a block for the WebUI after the text. Tab-separated, the value is last:
#   @@KL-REC 1 <lines> <left out> <1 when a part could not be checked>
#   <add|del|move|sw> <loop|path|map|umount|uid|keep> <reason> <detail> <value>
#   info - <reason> <module> <mount point>   something to know, with nothing to enter
#   have - have <count> <place>              what the module hides by itself, for "nothing to enter"
#   @@KL-REC end
# del removes the line, move takes it from "path" to "loop", sw names a switch of the Ward page that is
# off. The WebUI translates <reason> by key (r_<reason> in app.js).
# shellcheck shell=sh disable=SC2154,SC1090,SC1091
case "$0" in */*) _la_home=${0%/*}/.. ;; *) _la_home=.. ;; esac
_la_home=${KL_HOME:-$_la_home}
_la_max=12

if [ ! -f "$_la_home/utils.sh" ]; then
  echo "[H] Рекомендации: не проверено, рядом нет utils.sh модуля."
else
(
. "$_la_home/utils.sh"
PERSIST=${KL_PERSIST:-$PERSIST}; SUSFS=${KL_SUSFS:-$SUSFS}; KSUD=${KL_KSUD:-$KSUD}
MODULES_DIR=${KL_MODULES:-$MODULES_DIR}
if [ -f "$PERSIST/config.sh" ]; then . "$PERSIST/config.sh"; else . "$_la_home/config.sh"; fi
cfg_debug_log=0                         # the shared helpers log only with this on: nothing is written
R=${KRISUSFS_ROOT:-}                    # a test tree, empty on the phone
SD=/storage/emulated/0
PROC=${KL_PROC:-/proc}
MI1=${KL_MOUNTINFO1:-/proc/1/mountinfo}
TAB=$(printf '\t')
# The probe has a folder already; alone, mktemp may have no /tmp to work in on a phone.
D=${W:+$W/advice}; [ -n "$D" ] || D=$(mktemp -d 2>/dev/null) || D=$R/data/local/tmp/.kl_vfs_h.$$
mkdir -p "$D" 2>/dev/null || { echo "[H] Рекомендации: не проверено, нет временной папки."; exit 0; }
trap 'rm -rf "$D"' EXIT
: >"$D/rec"; : >"$D/paths"; : >"$D/mounted"; : >"$D/info"; : >"$D/have"

# Names a detector asks for on /sdcard that no built-in rule covers. SD_OWN are everyday names: they
# can be the user's own, so they are only offered.
SD_TRACES="bin.mt.termux com.termux xzr.hkf WechatXposed Download/WechatXposed rlgg NP xinhao .OShin"
SD_OWN="1.h Download/advanced Documents/advanced"
# What post-boot.sh hides on /sdcard by itself (tests/list_advice.sh compares the names).
SD_SDCARD="MT2"
SD_RECOVERY="TWRP Fox OrangeFox PBRP"
TMP_TRACES="luckys byyang HyperCeiler input_devices resetprop simpleHook scriptTMP mount_mask mount_mark
cleaner_starter shizuku shizuku_starter horae_control.log DisabledAllGoogleServices"
# Root tools outside TOOL_PKGS. TOOL_RE is the family rule of hide_tool_uids().
MORE_PKGS="me.bmax.apatch com.topjohnwu.magisk io.github.vvb2060.magisk io.github.huskydg.magisk
eu.chainfire.supersu com.noshufou.android.su com.koushikdutta.superuser com.thirdparty.superuser
com.linux.permissionmanager com.tsng.hidemyapplist com.tsng.pzyhrx.hma com.omarea.vtools xzr.hkf
xzr.konabess com.xayah.databackup.foss com.byyoung.setting com.wn.app.np com.mio.kitchen com.dna.tools
com.luckyzyx.luckytool com.sevtinge.hyperceiler com.suqi8.oshin lucky.patcher com.chelpus.lackypatch
cn.myflv.noactive nep.timeline.freezer com.hchen.appretention github.tornaco.android.thanos me.gm.cleaner
com.keramidas.TitaniumBackup com.machiav3lli.backup com.dergoogler.mmrl com.dergoogler.mmrl.wx
io.github.muntashirakon.AppManager org.adaway dev.ukanth.ufirewall flar2.exkernelmanager stericson.busybox"
TOOL_RE='^(com[.]termux|bin[.]mt[.]|org[.]lsposed)'

on() { eval "[ \"\${$1:-0}\" = 1 ]"; }
# A line that can be entered as it is: no control characters, no quote (the page drops it), no blank
# at the end, within SUSFS' 255 bytes.
clean() {
  case "$1" in ''|*"'"*|*' '|*'/../'*|*'/..') return 1 ;; esac
  [ "${#1}" -le 255 ] && [ "$1" = "$(printf '%s' "$1" | tr -d '\000-\037\177')" ]
}
rec() {   # <weight 1-99> <act> <field> <reason> <detail> <value>
  clean "$6" || return 0
  _rd=$(printf '%s' "$5" | tr -d '\000-\037\177')
  printf '%s\t%s\t%s\t%s\t%s\t%s\n' "$1" "$2" "$3" "$4" "${_rd:--}" "$6" >>"$D/rec"
}
info() {   # <reason> <detail> <value>
  clean "$3" || return 0
  _in=$(printf 'info\t-\t%s\t%s\t%s' "$1" "$(printf '%s' "$2" | tr -d '\000-\037\177')" "$3")
  grep -qxF -e "$_in" "$D/info" || printf '%s\n' "$_in" >>"$D/info"
}
norm() {   # <path> -> N: one spelling for /sdcard, no slash at the end
  N=$1
  while :; do case "$N" in ?*/) N=${N%/} ;; *) break ;; esac; done
  case "$N" in
    /sdcard|/sdcard/*) N=$SD${N#/sdcard} ;;
    /storage/self/primary|/storage/self/primary/*) N=$SD${N#/storage/self/primary} ;;
  esac
}
# The lists, without comments and CR.
list() { sed -e 's/\r$//' -e '/^[[:space:]]*#/d' -e '/^[[:space:]]*$/d' "$PERSIST/$1.txt" 2>/dev/null; }
list custom_sus_path_loop >"$D/loop"; list custom_sus_path >"$D/path"; list custom_sus_map >"$D/map"
list custom_kernel_umount >"$D/umount"; list custom_uid_filter >"$D/uid"; list custom_keep_visible >"$D/keep"
while IFS= read -r _l; do norm "$_l"; printf '%s\n' "$N"; done <<X >"$D/paths"
$(cat "$D/loop" "$D/path")
X
listed() {   # <path>: hidden by a line of the user, itself or through a folder above it
  _lp=$1
  while [ -n "$_lp" ]; do grep -qxF -e "$_lp" "$D/paths" && return 0; _lp=${_lp%/*}; done
  return 1
}
in_words() { case " $(echo $2) " in *" $1 "*) return 0 ;; esac; return 1; }   # <word> <words>
there() { [ -e "$R$1" ]; }
sd_ready=0; [ -d "$R$SD/Android" ] && sd_ready=1

# Does the module hide this path by itself? 0 = yes now; 1 = no; 2 = yes, but the switch in AUTO is off.
auto() {
  AUTO=''; _ap=$1; _at=''
  case "$_ap" in
    /data/adb|/data/adb/*) AUTO=cfg_hide_data_adb ;;
    /dev/socket/adbd) AUTO=cfg_hide_adb_socket ;;
    /data/local/tmp/.*) ;;                       # dot-names are skipped by the sweep and the watch
    /data/local/tmp/*) _at=${_ap#/data/local/tmp/}; _at=/data/local/tmp/${_at%%/*}; AUTO=cfg_hide_tmp ;;
    "$SD"/Android/data|"$SD"/Android/data/*|"$SD"/Android/media|"$SD"/Android/media/*|"$SD"/Android/obb|"$SD"/Android/obb/*) ;;
    "$SD"/Android/*) _at=${_ap#"$SD"/Android/}; _at=$SD/Android/${_at%%/*}; AUTO=cfg_hide_sdcard ;;
    "$SD"/*) _at=${_ap#"$SD"/}; _at=${_at%%/*}
      if in_words "$_at" "$SD_SDCARD"; then AUTO=cfg_hide_sdcard; elif in_words "$_at" "$SD_RECOVERY"; then AUTO=cfg_hide_recovery; fi
      _at=$SD/$_at ;;
    *) for _tt in $TOOL_TRACES; do case "$_ap" in "$_tt"|"$_tt"/*) AUTO=cfg_hide_tool_traces ;; esac; done ;;
  esac
  [ -n "$AUTO" ] || return 1
  [ -n "$_at" ] && kept_visible "$_at" && return 1
  on "$AUTO" || return 2
}

# ---- switches that are off although there is something for them to hide -----------------------------
sw() { on "$2" || rec "$1" sw - sw "$3" "$2"; }   # <weight> <setting> <what was found>
sw_path() {   # <weight> <path>: once per switch
  there "$2" || return 0
  auto "$2"; [ $? = 2 ] && ! listed "$2" && sw "$1" "$AUTO" "$2"
}
on cfg_hide_data_adb || listed /data/adb || sw 97 cfg_hide_data_adb /data/adb
for _f in "$R"/data/local/tmp/*; do sw_path 90 "${_f#"$R"}"; done
for _f in $TOOL_TRACES; do sw_path 88 "$_f"; done
if [ "$sd_ready" = 1 ]; then
  for _f in $SD_SDCARD $SD_RECOVERY; do sw_path 86 "$SD/$_f"; done
  for _f in "$R$SD"/Android/*; do sw_path 84 "${_f#"$R"}"; done
fi
if ! on cfg_hide_rom_traces; then
  for _f in /system/addon.d /system/etc/init/*lineage*.rc /system/etc/init/*crdroid*.rc; do
    for _g in "$R"$_f; do [ -e "$_g" ] && ! listed "${_g#"$R"}" && sw 60 cfg_hide_rom_traces "${_g#"$R"}"; done
  done
fi
if ! on cfg_hide_module_loops; then
  for _f in "$R"/sys/block/loop*/loop/backing_file; do
    case "$(cat "$_f" 2>/dev/null)" in /data/adb/*) _g=${_f#"$R"/sys/block/}; sw 55 cfg_hide_module_loops "/proc/fs/ext4/${_g%%/*}" ;; esac
  done
fi

can_path=1; susfs_supports add_sus_path_loop || can_path=0
can_map=1; susfs_supports add_sus_map || can_map=0

# ---- add_sus_path_loop ------------------------------------------------------------------------------
add_path() {   # <weight> <reason> <path>
  there "$3" && ! listed "$3" && ! kept_visible "$3" && { auto "$3"; [ $? = 1 ]; } && rec "$1" add loop "$2" - "$3"
}
if [ "$can_path" = 1 ]; then
  for _g in /data/local /data/local/bin /data/local/xbin; do
    for _f in su busybox magisk; do add_path 85 rootbin "$_g/$_f"; done
  done
  if [ "$sd_ready" = 1 ]; then
    for _f in $SD_TRACES; do add_path 82 sd "$SD/$_f"; done
    for _f in $SD_OWN; do add_path 40 sd_own "$SD/$_f"; done
  fi
  # Dot-names in /data/local/tmp are left out by the automatic hiding, because modules make and remove
  # them within one run. One that has been lying there for a day is not scratch.
  find "$R/data/local/tmp" -maxdepth 1 -name '.?*' -mmin +1440 2>/dev/null | sort | head -n 5 >"$D/dots"
  while IFS= read -r _f; do
    case "${_f##*/}" in .hma_probe|.kl_vfs*|.specter-*) continue ;; esac
    add_path 66 tmp_dot "${_f#"$R"}"
  done <"$D/dots"
fi

# ---- UID filter -------------------------------------------------------------------------------------
PL=$R/data/system/packages.list
grep -H '^Uid:' "$PROC"/[0-9]*/status 2>/dev/null | sed "s#^$PROC/\([0-9]*\)/status:Uid:#\1#" |
  awk '$2>=10000 && $2<=19999 {print $1, $2}' >"$D/procs"
# "tool uid": every installed root tool, known to the module or not; those processes are left out of maps
{ echo $TOOL_PKGS $MORE_PKGS | tr ' ' '\n'; } >"$D/known"
{ echo $TOOL_PKGS | tr ' ' '\n'; hma_tool_pkgs; } >"$D/builtin"   # what hide_tool_uids() takes by itself
: >"$D/tools"
[ -r "$PL" ] && awk -v re="$TOOL_RE" -v b="$D/builtin" -v u="$D/uid" -v p="$D/procs" '
  BEGIN { while ((getline x < b) > 0) B[x]; while ((getline x < u) > 0) { split(x, a, /[ \t]+/); U[a[1]] }
          while ((getline x < p) > 0) { split(x, a, " "); L[a[2]] } }
  FILENAME != ARGV[2] { K[$1]; next }
  $2 % 100000 >= 10000 && $2 % 100000 <= 19999 {
    s = ($1 in B || $1 ~ re) ? "builtin" : ($1 in U) ? "listed" : ($1 in K) ? "new" : ""
    if (s) print s, ($2 in L) ? "run" : "inst", $1, $2 }' "$D/known" "$PL" >"$D/tools"
if ! on cfg_uid_filter && susfs_supports set_priority_uid_filter; then
  while read -r _s _r _p _u; do
    on cfg_hide_tool_uids || sw 80 cfg_hide_tool_uids "$_p"
    [ "$_s" = new ] || continue
    if [ "$_r" = run ]; then rec 74 add uid uid_run - "$_p"; else rec 50 add uid uid_inst - "$_p"; fi
  done <"$D/tools"
fi

# ---- add_sus_map: files of /data/adb mapped into apps, root tools left out -----------------------------
if [ "$can_map" = 1 ]; then
  awk 'n==1 { t[$4]; next } !($2 in t) { print $1 }' n=1 "$D/tools" n=2 "$D/procs" |
    sed "s#.*#$PROC/&/maps#" | tr '\n' '\0' | xargs -0 grep -hF ' /data/adb/' 2>/dev/null |
    awk '{ sub(/^[^\/]*/, ""); if ($0 !~ / \(deleted\)$/ && !($0 in s)) { s[$0]; print } }' | head -n 200 >"$D/maps"
  while IFS= read -r _f; do
    [ -f "$R$_f" ] && ! grep -qxF -e "$_f" "$D/map" || continue
    _m=${_f#/data/adb/}; case "$_m" in modules/*) _m=${_m#modules/} ;; esac; _m=${_m%%/*}
    case "$_f" in
      /data/adb/modules/*/*/*/*) ;;
      /data/adb/modules/*/zygisk/*.so) sw 87 cfg_hide_zygisk_maps "$_f"; continue ;;
    esac
    case "$_f" in /data/adb/modules/*.dex|/data/adb/modules/*.odex|/data/adb/modules/*.oat|/data/adb/modules/*.vdex|\
      /data/adb/modules/*.art|/data/adb/modules/*.jar) sw 76 cfg_hide_dex_maps "$_f"; continue ;; esac
    # the loader of the stack hides its own libraries, a list cannot do it better
    case "$_m" in krizygisk|zygisksu|krintegrity|krisusfs|AutoSystemBoost|asb) continue ;; esac
    rec 78 add map map "$_m" "$_f"
  done <"$D/maps"
  if ! on cfg_hide_overlay_idmap; then
    for _f in "$R"/data/resource-cache/*FrameworkOverlay*.apk@idmap; do [ -f "$_f" ] && sw 52 cfg_hide_overlay_idmap "${_f#"$R"}"; done
  fi
fi

# ---- kernel umount --------------------------------------------------------------------------------------
# A mount with a SUSFS id is off the list of every app already (cfg_hide_sus_mounts), and the modules'
# own mounts are in the kernel's umount list. What is left is a bind of a module with an ordinary id.
# ASB, KriZygisk and KRINTEGRITY look after their mounts themselves.
mi_ok=0; [ -r "$MI1" ] && mi_ok=1
# The same command in KernelSU, KernelSU-Next and SukiSU: "Value: 1" and "Status: enabled", or "Feature
# 'kernel_umount' is not supported by kernel". Anything else says nothing and changes nothing here.
um=$("$KSUD" feature get kernel_umount 2>/dev/null | awk 'tolower($0) ~ /not supported/ { print "none"; exit }
  { sub(/\r$/, "") } tolower($1) == "value:" && $2 ~ /^[0-9]+$/ { print ($2+0 ? "on" : "off"); exit }')
um_on=1; on cfg_kernel_umount || um_on=0
if _o=$(feature_owner kernel_umount); then
  um_on=1   # the owner chooses who unmounts; off means it does it without the kernel, and the list is idle
  [ "$um" != off ] || um_on=0
fi
[ "$um" != none ] || um_on=0
# SukiSU can print the kernel's list, the others answer with an error: then it stays empty.
"$KSUD" umount list 2>/dev/null | awk -F '\t' '$1 ~ /^\// { print $1 }' >"$D/kum"
if [ "$mi_ok" = 1 ]; then
  awk '{print $5}' "$MI1" | sort -u >"$D/mounted"
  if ! on cfg_hide_sus_mounts; then
    _g=$(awk '$1+0 >= 2000000000 {print $5; exit}' "$MI1"); [ -n "$_g" ] && sw 92 cfg_hide_sus_mounts "$_g"
  fi
  # Where no mount has a SUSFS id at all, an ordinary one says nothing about a file mounted from its
  # usual place in the module: that is the manager's own mount, and it is in the umount list.
  # A bind from /adb/<folder> counts when the probe found the one module that folder belongs to.
  # More than three of one module go to the end, one folder per country or not: they must not fill the list.
  [ -r "${KL_OWN:-}" ] && cat "$KL_OWN" >"$D/own" || : >"$D/own"
  awk 'n==1 { split($0, a, "\t"); O[a[1]]=a[2]; next }
    $1+0 >= 2000000000 { big=1; next }
    $4 ~ /^\/adb\/[^\/]+\// && $4 !~ /\/\/deleted$/ && !($5 in s) {
      split($4, a, "/"); m=(a[3] == "modules") ? a[4] : O[a[3]]; if (m == "") next
      s[$5]; b="/adb/modules/" a[4]; k++; id[k]=m; mp[k]=$5; own[k]=($4 == b $5 || $4 == b "/system" $5) }
    END { for (i=1; i<=k; i++) if (big || !own[i]) print id[i] "\t" mp[i] "\t" (++c[id[i]] > 3 ? 24 : 70) }' \
    n=1 "$D/own" n=2 "$MI1" >"$D/um"
  while IFS="$TAB" read -r _m _p _w; do
    case "$_m" in krizygisk|zygisksu|krintegrity|krisusfs|AutoSystemBoost) continue ;; esac
    [ -f "$MODULES_DIR/$_m/disable" ] || [ -f "$MODULES_DIR/$_m/remove" ] && continue
    case "$_p" in *\\*|/data/adb|/data/adb/*|/proc/*|/sys/*|/dev/*|/debug_ramdisk*|"$SD"*) continue ;; /*/*) ;; *) continue ;; esac
    grep -qxF -e "$_p" "$D/umount" "$D/kum" && continue
    if susfs_supports add_sus_mount; then sw 72 cfg_hide_module_mounts "$_p"; continue; fi
    # resource overlays mounted one by one: the apps open them, same advice as for the whole directory
    case "$_p" in */overlay/*) _w=ov_idle; [ "$um_on" = 1 ] && _w=ov_rro; info $_w "$_m" "${_p%%/overlay/*}/overlay"; continue ;; esac
    if [ "$um_on" = 1 ]; then rec "$_w" add umount umount "$_m" "$_p"
    elif [ -z "$_o" ] && [ "$um" != none ]; then sw 72 cfg_kernel_umount "$_p"; fi
  done <"$D/um"

  # An overlay of a module with an ordinary id: hiding sus mounts does not cover it, so every app sees
  # the mount. Only the kernel umount list takes it away, in apps with "Umount modules" on, together with
  # the files the module puts there. That is the user's choice, so it is never offered as a plain fix.
  # A directory of resource overlays is opened by the apps themselves: there the advice is to leave it.
  if [ -n "${KL_OVL:-}" ] && [ -f "$KL_OVL" ]; then cat "$KL_OVL"
  else awk '$1+0 < 2000000000 && / - overlay / && match($0, /\/data\/adb\/modules\/[^\/:, ]+/) { print $5 "\t" substr($0, RSTART+18, RLENGTH-18) }' "$MI1"
  fi | awk -F '\t' '!($1 in m) { o[++n]=$1; m[$1]=$2; next } index(", " m[$1] ", ", ", " $2 ", ") == 0 { m[$1]=m[$1] ", " $2 }
    END { for (i=1; i<=n; i++) print o[i] "\t" m[o[i]] }' >"$D/ovl"
  while IFS="$TAB" read -r _p _m; do
    case "$_m" in krizygisk|zygisksu|krintegrity|krisusfs|AutoSystemBoost) continue ;; esac
    awk -v p="$_p" '$5 == p && $1+0 < 2000000000 { f=1 } END { exit !f }' "$MI1" || continue
    grep -qxF -e "$_p" "$D/umount" "$D/kum" && continue
    case "$_p" in *\\*|/data/*|/proc/*|/sys/*|/dev/*) continue ;; /*/*) _w=1 ;; /?*) _w=0 ;; *) continue ;; esac
    if [ "$um_on$_w" != 11 ]; then info ov_idle "$_m" "$_p"; continue; fi
    case "$_p/" in */overlay/*) info ov_rro "$_m" "$_p" ;; *) rec 44 add umount umount_ov "$_m" "$_p" ;; esac
  done <"$D/ovl"
fi

# ---- what is in the lists already --------------------------------------------------------------------
seen() {   # <field> <normalised>: 0 when this field had it before
  grep -qxF -e "$1$TAB$2" "$D/seen" 2>/dev/null && return 0
  printf '%s\t%s\n' "$1" "$2" >>"$D/seen"; return 1
}
same() { [ "$(grep -cxF -e "$2" "$D/$1")" -gt 1 ] && echo same || echo -; }   # the very same text twice
: >"$D/seen"
MODLIVE=${KL_MODLIVE:-}
for _fl in loop path; do
  while IFS= read -r _l; do
    case "$_l" in /*) ;; *) rec 42 del "$_fl" noop - "$_l"; continue ;; esac
    norm "$_l"; _n=$N
    if seen "$_fl" "$_n"; then rec 25 del "$_fl" dup "$(same "$_fl" "$_l")" "$_l"; continue; fi
    [ "$_fl" = path ] && seen loop "$_n" && { rec 25 del path dup - "$_l"; continue; }
    auto "$_n" && { rec 20 del "$_fl" auto - "$_l"; continue; }
    case "$_n" in "$SD"|"$SD"/*) [ "$sd_ready" = 1 ] || continue ;; esac
    if ! there "$_n"; then
      # the kernel looks for a "loop" path again at every app start, so that line may still be wanted
      if [ "$_fl" = loop ]; then rec 28 del loop dead_loop - "$_l"; else rec 30 del path dead - "$_l"; fi
      continue
    fi
    case "$_n" in
      /system/addon.d*|*[Ll]ineage*|*crdroid*) ;;
      # not the phone's own; and KernelSU answers root for /system/bin/su although there is no file
      */su|*/busybox|*/magisk*|*/daemonsu|*[Ss]uperuser*|*[Ss]uper[Ss][Uu]*) ;;
      /system/*|/system_ext/*|/vendor/*|/product/*|/odm/*|/my_*/*|/apex/*)
        # a file a module put there is not the phone's own: left to the user
        if [ -n "$MODLIVE" ] && [ -f "$R$_n" ] && ! grep -qxF -e "$_n" "$MODLIVE"; then rec 94 del "$_fl" sysfile - "$_l"; continue; fi ;;
    esac
    case "$_fl:$_n" in "path:$SD"/*|path:/data/local/tmp/*) [ "$can_path" = 0 ] || rec 64 move path volatile - "$_l" ;; esac
  done <"$D/$_fl"
done
while IFS= read -r _l; do
  case "$_l" in /*) ;; *) rec 42 del map noop - "$_l"; continue ;; esac
  norm "$_l"; _n=$N
  if seen map "$_n"; then rec 25 del map dup "$(same map "$_l")" "$_l"; continue; fi
  case "$_n" in
    /data/adb/modules/*/*/*/*) ;;
    /data/adb/modules/*/zygisk/*.so) there "$_n" && on cfg_hide_zygisk_maps && { rec 20 del map auto - "$_l"; continue; } ;;
  esac
  if [ -d "$R$_n" ]; then rec 42 del map noop - "$_l"
  elif ! there "$_n"; then rec 30 del map dead - "$_l"; fi
done <"$D/map"
while IFS= read -r _l; do
  case "$_l" in /*) ;; *) rec 42 del umount noop - "$_l"; continue ;; esac
  norm "$_l"; _n=$N
  if seen umount "$_n"; then rec 25 del umount dup "$(same umount "$_l")" "$_l"; continue; fi
  [ "$mi_ok" = 1 ] || continue
  case "$_n" in *[[:space:]]*|*\\*) continue ;; esac   # mountinfo spells these in octal
  if ! grep -qxF -e "$_n" "$D/mounted"; then rec 30 del umount nomount - "$_l"; continue; fi
  _o=$(awk -v p="$_n" '$5 == p { r=$4 } END {
    if (r ~ /^\/adb\/asb\// || r ~ /^\/adb\/modules\/AutoSystemBoost\//) print "AutoSystemBoost"
    else if (r ~ /^\/adb\/modules\/(krizygisk|zygisksu)\//) print "KriZygisk"
    else if (r ~ /^\/adb\/modules\/krintegrity\//) print "KRINTEGRITY" }' "$MI1")
  [ -n "$_o" ] && rec 46 del umount owner "$_o" "$_l"
done <"$D/umount"
if ! on cfg_uid_filter; then
  while IFS= read -r _l; do
    _p=$(printf '%s\n' "$_l" | awk '{print $1}')
    case "$_p" in ''|*[!A-Za-z0-9_.]*) rec 42 del uid noop - "$_l"; continue ;; esac
    if seen uid "$_p"; then rec 25 del uid dup "$(same uid "$_l")" "$_l"; continue; fi
    if in_words "$_p" "$TOOL_PKGS" || echo "$_p" | grep -qE "$TOOL_RE"; then rec 20 del uid auto - "$_l"; continue; fi
    [ -r "$PL" ] || continue
    _i=$(awk -v p="$_p" '$1 == p { print $5; f=1; exit } END { if (!f) print "none" }' "$PL")
    case "$_i" in none) rec 30 del uid dead - "$_l" ;; *privapp*|platform*)
      grep -qxF -e "$_p" "$D/known" || rec 56 del uid uid_sys - "$_l" ;; esac
  done <"$D/uid"
fi
while IFS= read -r _l; do
  norm "$_l"; _n=$N
  case "$_n" in /data/local/tmp/*|"$SD"/*) ;; *) rec 42 del keep noop - "$_l"; continue ;; esac
  if seen keep "$_n"; then rec 25 del keep dup "$(same keep "$_l")" "$_l"; continue; fi
  _b=${_n##*/}
  case "$_b" in *[!*?]*) ;; *'*'*) rec 92 del keep wide - "$_l"; continue ;; esac
  # only names the module would hide without this line: for the others the line changes nothing
  {
    on cfg_hide_sdcard && for _f in $SD_SDCARD; do printf '%s\n' "$SD/$_f"; done
    on cfg_hide_recovery && for _f in $SD_RECOVERY; do printf '%s\n' "$SD/$_f"; done
    on cfg_hide_tmp && for _f in $TMP_TRACES; do printf '%s\n' "/data/local/tmp/$_f"; done
  } >"$D/marks"
  while IFS= read -r _f; do
    # shellcheck disable=SC2254 # a pattern on purpose, as in kept_visible()
    case "$_f" in $_n) there "$_f" && ! listed "$_f" && { rec 58 del keep keep "$_f" "$_l"; break; } ;; esac
  done <"$D/marks"
done <"$D/keep"

# ---- what the module hides by itself: said when there is nothing to enter ------------------------------
have() { [ "$2" -gt 0 ] && printf 'have\t-\thave\t%s\t%s\n' "$2" "$1" >>"$D/have"; }   # <place> <count>
count() { _n=0; for _f in "$@"; do there "$_f" && auto "$_f" && _n=$((_n + 1)); done; }
if [ "$can_path" = 1 ]; then
  on cfg_hide_data_adb && have /data/adb 1
  _n=0; for _f in "$R"/data/local/tmp/*; do [ -e "$_f" ] && auto "${_f#"$R"}" && _n=$((_n + 1)); done; have /data/local/tmp "$_n"
  count $TOOL_TRACES; have /data "$_n"
  if [ "$sd_ready" = 1 ]; then
    set --; for _f in $SD_SDCARD $SD_RECOVERY; do set -- "$@" "$SD/$_f"; done
    for _f in "$R$SD"/Android/*; do set -- "$@" "${_f#"$R"}"; done
    count "$@"; have /sdcard "$_n"
  fi
fi
if [ "$can_map" = 1 ] && on cfg_hide_zygisk_maps; then
  _n=0; for _f in "$MODULES_DIR"/*/zygisk/*.so; do [ -f "$_f" ] && _n=$((_n + 1)); done; have /proc/self/maps "$_n"
fi
if on cfg_hide_tool_uids && ! on cfg_uid_filter && susfs_supports set_priority_uid_filter; then
  have getpriority "$(grep -cE '^(builtin|listed) ' "$D/tools")"
fi

# ---- the strongest first, each once, no more than _la_max -----------------------------------------------
awk -F '\t' -v OFS='\t' '
  { k = ($2 == "sw") ? $2 FS $6 : $2 FS $3 FS $6; if (k in s) next; s[k]; w=$1+0; n[w]++; l[w, n[w]]=$2 OFS $3 OFS $4 OFS $5 OFS $6 }
  END { for (w=99; w>0; w--) for (i=1; i<=n[w]; i++) print l[w, i] }' "$D/rec" >"$D/all"
head -n 3 "$D/info" >"$D/info3"
all=$(($(wc -l <"$D/all"))); head -n "$_la_max" "$D/all" >"$D/top"; top=$(($(wc -l <"$D/top")))

field() {
  case "$1" in loop) F=add_sus_path_loop ;; path) F=add_sus_path ;; map) F=add_sus_map ;; umount) F="kernel umount" ;;
    uid) F="UID root-утилит: пакеты" ;; keep) F="Оставить видимыми" ;; *) F='' ;; esac
}
switch_name() {
  case "$1" in
    cfg_hide_data_adb) F="Скрыть /data/adb" ;; cfg_hide_tmp) F="Скрыть /data/local/tmp" ;;
    cfg_hide_tool_traces) F="Скрыть следы root-утилит" ;; cfg_hide_sdcard) F="Скрыть /sdcard/Android" ;;
    cfg_hide_recovery) F="Скрыть следы рекавери" ;; cfg_hide_rom_traces) F="Скрыть следы кастомной ROM" ;;
    cfg_hide_module_loops) F="Скрыть loop модулей" ;; cfg_hide_tool_uids) F="Скрыть UID root-утилит" ;;
    cfg_hide_zygisk_maps) F="Скрыть zygisk-карты" ;; cfg_hide_dex_maps) F="Скрыть dex/odex-карты" ;;
    cfg_hide_overlay_idmap) F="Скрыть idmap-оверлея" ;; cfg_hide_sus_mounts) F="Скрыть sus-маунты" ;;
    cfg_hide_module_mounts) F="Скрыть маунты модулей" ;; cfg_kernel_umount) F="Kernel umount" ;; *) F=$1 ;;
  esac
}
why() {   # <reason> <detail>: the Russian r_* texts of app.js
  case "$1" in
    sd) W="Папку или файл с таким именем детекторы спрашивают напрямую. Файловый менеджер без root тоже перестанет её видеть." ;;
    sd_own) W="Детекторы знают это имя, но оно обычное. Вносите, только если это след root-утилиты, а не ваша папка." ;;
    rootbin) W="Классическое место su и busybox: его проверяют почти все детекторы root. Самим утилитам скрытие не мешает." ;;
    tmp_dot) W="На стоке папка /data/local/tmp пуста. Имена с точки автоматическое скрытие пропускает, а этот файл лежит здесь больше суток." ;;
    map) W="Файл модуля $2 отображён в память приложений: путь /data/adb виден в /proc/self/maps." ;;
    umount) W="Живой маунт модуля $2 с обычным id: строка видна в mountinfo. Действует только на приложения с включённым «Размонтировать модули»: файлы модуля там тоже пропадут." ;;
    umount_ov) W="Оверлей модуля $2 с обычным id: приложения его видят, и это не сбой KriSUSFS. Вносите, только если он мешает: во всех приложениях с «Размонтировать модули» файлы модуля пропадут, остальные увидят маунт как раньше." ;;
    ov_rro) W="Оверлей модуля $2 с темой или ресурсами виден приложениям. Это не сбой KriSUSFS, лучше оставить как есть: эти файлы открывают сами приложения. Строка в kernel umount уберёт его во всех приложениях с «Размонтировать модули», но тема там пропадёт, а ресурсы могут сломаться." ;;
    ov_idle) W="Оверлей модуля $2 виден приложениям, и это не сбой KriSUSFS. Строка в kernel umount здесь не поможет: размонтирование ядром выключено или это целый раздел. Убрать его может только сам модуль: его настройки или отключение." ;;
    uid_run) W="Root-утилита работает сейчас и отвечает на getpriority, а встроенный список её не знает." ;;
    uid_inst) W="Root-утилита установлена, встроенный список её не знает: запущенная, она выдаст себя через getpriority." ;;
    volatile) W="add_sus_path срабатывает один раз при загрузке, когда /sdcard ещё закрыта, и теряется, если файл создан заново. Здесь нужен add_sus_path_loop." ;;
    sysfile) W="Это родной файл прошивки: скрытие ломает его для приложений, а пропажа заметна детектору. Строку маунта это не убирает." ;;
    wide) W="Шаблон оставляет видимой всю папку: автоматическое скрытие в ней выключено." ;;
    keep) W="Из-за этой строки приложениям виден $2, а детекторы ищут его по имени. Уберите, если исключение больше не нужно." ;;
    uid_sys) W="Это системное приложение: на обычном телефоне оно отвечает на getpriority, и молчание само заметно." ;;
    auto) W="Модуль уже скрывает это сам, строка лишняя." ;;
    dead_loop) W="Сейчас этого на телефоне нет. Уберите строку, только если файл больше не появится: вернётся — она снова его скроет." ;;
    dead) W="Сейчас этого на телефоне нет, строка ничего не делает." ;;
    nomount) W="Это не точка монтирования, размонтировать нечего." ;;
    dup) W="Строка повторяется." ;;
    noop) W="В этом поле такая строка не действует." ;;
    owner) W="Этот маунт ведёт $2: он сам решает, от кого его прятать." ;;
    sw) W="Список не нужен: для этого есть переключатель, он выключен. Найдено: $2" ;;
    *) W=$1 ;;
  esac
}
echo "[H] Рекомендации для этого телефона: что внести на страницу «Списки»"
echo "------------------------------------------------------------"
[ "$sd_ready" = 1 ] || echo "  (/sdcard недоступна: папки на ней не проверены)"
[ "$can_path$can_map" = 11 ] || echo "  (CLI SUSFS не отвечает или без нужных команд: часть советов пропущена)"
part=0; [ "$sd_ready$can_path$can_map$mi_ok" = 1111 ] && [ -r "$PL" ] || part=1
if [ "$all" = 0 ] && [ "$part" = 1 ]; then
  echo "  вносить нечего из того, что удалось проверить."
elif [ "$all" = 0 ]; then
  echo "  вносить нечего: то, что нашла проверка, модуль уже скрывает сам, лишних строк в списках нет."
else
  while IFS="$TAB" read -r _a _fl _c _d _v; do
    field "$_fl"; why "$_c" "$_d"
    case "$_a" in
      add) echo "  + внести в «$F»:" ;;
      del) echo "  - убрать из «$F»:" ;;
      move) echo "  > перенести из «add_sus_path» в «add_sus_path_loop»:" ;;
      sw) switch_name "$_v"; echo "  * включить на странице «Защита»: «$F»" ;;
    esac
    [ "$_a" = sw ] || printf '      %s\n' "$_v"
    printf '      %s\n' "$W"
  done <"$D/top"
  [ "$all" -gt "$top" ] && echo "  … и ещё $((all - top)), слабее этих."
  echo "  После правки: «Сохранить списки» и перезагрузка."
fi
if [ "$all" = 0 ] && [ -s "$D/have" ]; then
  echo "  Скрывает сам (мест): $(awk -F '\t' '{ printf "%s%s — %s", (NR > 1 ? ", " : ""), $5, $4 }' "$D/have")"
fi
while IFS="$TAB" read -r _a _fl _c _d _v; do
  why "$_c" "$_d"; printf '  i к сведению: %s\n      %s\n' "$_v" "$W"
done <"$D/info3"
echo "  Пути и карты SUSFS скрывает только в приложениях, у которых в root-менеджере включено"
echo "  «Размонтировать модули», и в изолированных процессах. Включайте его тем, кто ищет root."
if [ "${KL_RECS:-}" = 1 ]; then
  echo "@@KL-REC 1 $top $((all - top)) $part"; cat "$D/top" "$D/info3" "$D/have"; echo "@@KL-REC end"
fi
)
fi
