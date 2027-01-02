#!/system/bin/sh
# KRILIKD VFS-probe — read-only сбор улик по VFS/метаданным.
#
# НИЧЕГО НЕ МЕНЯЕТ. Только читает: stat(), mountinfo, /proc/self/fdinfo, ps, pm.
# Нужна, чтобы по РЕАЛЬНЫМ значениям с устройства решить, какие утечки реальны
# именно у тебя и кто их должен чинить — а не гадать вслепую (спуф метаданных
# системных файлов легко сломать, поэтому сначала данные).
#
# Важное: детектор видит st_dev файла через stat(), а этот путь хукает susfs
# (add_sus_kstat у ASB). Поэтому st_dev берём из stat() — так же, как детектор,
# — а не из mountinfo. fstype тянем из mountinfo по major:minor для контекста.
#
# Находки детекторов, которые покрываем:
#   A. backend модифицированного системного файла — stat() кладёт его на
#      overlay/tmpfs вместо erofs/раздела (overlay-артефакт).
#   B. st_dev-рассинхрон с соседом — bind-файл светит чужим st_dev рядом с
#      нетронутыми соседями (проверяет, работает ли ASB add/update_sus_kstat).
#   C. mnt_id через /proc/self/fdinfo — путь ссылается на mnt_id, которого нет в
#      видимом mountinfo (скрытый susfs-mount всё ещё утекает через fdinfo).
#   D. UID-разрыв скрытых приложений — UID приложения крутится в ps, а пакета
#      под ним pm не показывает (скрытое приложение всё ещё планируется ядром).
#   E. SELinux-правила модулей, которые открывают приложениям /sys/fs/selinux: на
#      стоке приложение его не откроет, а открытый без права map узел роняет те,
#      что читают status через mmap (так падал Netflix).
#
#   F. /data/local/tmp — владелец, права и inode глазами приложения: пересозданная
#      папка получает высокий inode и часто чужие права.
#   G. живые маунты, сделанные root: бинд, файл которого лежит вне папки модуля, в
#      разделах A-C не виден. Это список с владельцем, а не приговор. Маунты одного владельца в
#      общем каталоге — одна строка со счётом и примерами.
#   H. личные рекомендации: что внести или убрать на странице «Списки» (list_advice.sh).
#
# Метки: '!' стоит внимания, '?' решать владельцу телефона (оверлей другого модуля на виду: это не
# сбой KriSUSFS, у размонтирования есть цена), '·' и 'ok' выровнено. WebUI считает строки по ним.
#
# Файлы проверяются пачками: один stat / awk / su на всё, а не на каждый файл.
# KL_RECS=1 — после текста рекомендаций тот же список блоком @@KL-REC для WebUI.
# KL_PROGRESS=<файл> — туда пишется ход проверки «<этап 1-7> <процент>» для WebUI.
#
#   sh vfs_probe.sh                                  полный отчёт
#   sh vfs_probe.sh > /sdcard/Download/kl_vfs.txt    сохранить и прислать
#
# Что НЕ покрывает (нужен нативный statx, не shell): stx_attributes
# (STATX_ATTR_IMMUTABLE / флаг EROFS) и различение errno EROFS vs EACCES у
# access(W_OK). При желании добавлю маленький compiled-зонд отдельно.

export LANG=C
SELF="vfs_probe"

if [ "$(id -u 2>/dev/null)" != "0" ]; then
  echo "[$SELF] нужен root (su). Запусти из root-shell." >&2
  exit 1
fi

MI=${KL_MOUNTINFO:-/proc/self/mountinfo}
MODS=${KL_MODULES:-/data/adb/modules}
TAB=$(printf '\t')
prog() { [ -n "${KL_PROGRESS:-}" ] && echo "$1 $2" > "$KL_PROGRESS"; return 0; }
prog 1 2

SUS=""
for c in /data/adb/ksu/bin/ksu_susfs /data/adb/ap/bin/ksu_susfs ksu_susfs susfs; do
  if command -v "$c" >/dev/null 2>&1 || [ -x "$c" ]; then SUS="$c"; break; fi
done

ASBLOG=${KL_ASBLOG:-/data/adb/asb/vendor_mounts.log}

# КРИТИЧНО: мы бежим под root, а susfs-спуф st_dev (ASB add/update_sus_kstat)
# рассчитан на NON-su. Поэтому root видит сырое устройство бинда даже когда
# детектор (не-root) уже видит выровненный /odm. Чтобы отличить реальную утечку
# от root-артефакта, для каждого кандидата дополнительно смотрим: (1) что ASB
# записал в лог про kstat этого пути и (2) st_dev глазами uid 2000 (не-root).
# Форму `su <uid>` определяем один раз.
SU_UID=""
if [ "$(su 2000 -c 'id -u' 2>/dev/null | tr -cd 0-9)" = 2000 ]; then SU_UID="pos"
elif [ "$(su -u 2000 -c 'id -u' 2>/dev/null | tr -cd 0-9)" = 2000 ]; then SU_UID="dashu"
fi

# ---- helpers ---------------------------------------------------------------

# st_dev как его видит stat() (после susfs-hook) — десятичное число, или пусто.
stdev_dec() { stat -c '%d' "$1" 2>/dev/null; }

# major:minor из десятичного st_dev (кодирование maj*256+min; хватает для
# системных разделов dm-/erofs/ext/f2fs, где minor < 256).
devmm() {
  [ -n "$1" ] || { echo "?"; return; }
  echo "$(( $1 / 256 )):$(( $1 % 256 ))"
}

# "fstype src mountpoint" из mountinfo по major:minor (поле 3; fstype и src — после " - ").
fs_for_mm() {
  [ "$1" = "?" ] && { echo "? ? ?"; return; }
  awk -v k="$1" '$3==k{ n=split($0,a," - "); m=split(a[2],b," "); print b[1], b[2], $5; exit }' "$MI" 2>/dev/null
}

# st_dev пути глазами uid (не-root), или "н/д" если su-as-uid недоступно.
dev_as_uid() {
  case "$SU_UID" in
    pos)   su "$1" -c "stat -c %d '$2'" 2>/dev/null | tr -cd 0-9 ;;
    dashu) su -u "$1" -c "stat -c %d '$2'" 2>/dev/null | tr -cd 0-9 ;;
    *) echo "н/д" ;;
  esac
}

# последний результат odm_sus_kstat для пути из ASB-лога.
asb_kstat_state() {
  [ -f "$ASBLOG" ] || { echo "нет-лога"; return; }
  _r=$(grep -F "sus_kstat" "$ASBLOG" 2>/dev/null | grep -F "target=$1" | tail -n1)
  case "$_r" in
    *result=applied*)         echo "applied" ;;
    *result=apply_failed*)    echo "apply_failed" ;;
    *result=snapshot_failed*) echo "snapshot_failed" ;;
    *result=snapshot*)        echo "snapshot" ;;
    *)                        echo "нет-записи" ;;
  esac
}

# Все файлы, которые подкладывают включённые модули: "живой путь<TAB>id модуля".
# Отключённые и удаляемые модули не смонтированы, их файлы на месте — стоковые.
W=$(mktemp -d 2>/dev/null) || { W=/data/local/tmp/.kl_vfs.$$; mkdir -p "$W" || exit 1; }
trap 'rm -rf "$W"' EXIT
MODIDX=$W/idx; MODLIVE=$W/live; FIND=$W/find
for _md in "$MODS"/*/; do
  [ -d "$_md" ] || continue
  [ -f "${_md}disable" ] || [ -f "${_md}remove" ] && continue
  _mid=${_md%/}; _mid=${_mid##*/}
  # ColorOS/OxygenOS keeps additional read-only partitions at the filesystem root.
  # In particular, Honeypot findings under /my_product cannot be attributed to a
  # module when the index stops at system/product/vendor/odm.
  for _sr in system system_ext product vendor odm \
    my_product my_stock my_region my_carrier my_company my_engineering \
    my_heytap my_manifest; do
    [ -d "$_md$_sr" ] || continue
    find "$_md$_sr" -type f 2>/dev/null | while IFS= read -r _f; do
      _l="/$_sr${_f#"$_md$_sr"}"
      [ -e "$_l" ] && printf '%s\t%s\n' "$_l" "$_mid"
    done
  done
done > "$MODIDX"
cut -f1 "$MODIDX" | sort -u > "$MODLIVE"
prog 1 12

# stat пачкой: пути из stdin -> "st_dev путь".
stat_batch() { tr '\n' '\0' | xargs -0 stat -c '%d %n' 2>/dev/null; }

# Для каждого каталога из stdin — первый файл, которого не подкладывает ни один модуль.
# Сосед-файл модуля сам лежит на overlay/bind и эталоном быть не может.
first_clean() {
  while IFS= read -r _d; do
    for _s in "$_d"/*; do [ "$_s" != "${1:-}" ] && [ -f "$_s" ] && printf '%s\t%s\n' "$_d" "$_s"; done
  done | awk -F '\t' 't==1{m[$1]=1;next} !($1 in d) && !($2 in m){d[$1]=1; print $2}' t=1 "$MODLIVE" t=2 -
}
sib_dev() { _v=$(dirname "$1" | first_clean "$1" | stat_batch | sed 's/ .*//'); echo "${_v:-?}"; }

sep() { echo "------------------------------------------------------------"; }

# ---- шапка -----------------------------------------------------------------
echo "KRILIKD VFS-probe (read-only) — $(date 2>/dev/null)"
echo "SUSFS CLI : ${SUS:-не найден}"
echo "mountinfo : $(wc -l < "$MI" 2>/dev/null) строк"
echo "Личные рекомендации для «Списков» — последний раздел, [H]."
sep

# tee: метки отчёта считаются в конце, а печатается он, как и раньше, по ходу проверки.
{

# =============================================================================
# A + B + C: системные файлы, модифицированные модулями (KernelSU overlay/mount)
# =============================================================================
echo "[A/B/C] Файлы включённых модулей в системных/OEM-разделах (system*, my_*):"
echo "  Одинаковые находки одного модуля в одном каталоге свёрнуты в одну строку."
echo "  Эталон — сосед в каталоге, которого не подкладывает ни один модуль."
echo "  uid 2000 — это shell, а не приложение: kstat-спуф и размонтирование KernelSU для"
echo "  приложений на него могут не действовать, поэтому 'uid2000 = root' — не приговор."
echo "  su-as-uid доступно: ${SU_UID:-НЕТ (uid2000 будет 'н/д')}"
sep

stat_batch < "$MODLIVE" > "$W/dev"
prog 2 24
sed 's,/[^/]*$,,' "$MODLIVE" | sort -u | first_clean | stat_batch > "$W/sib"
prog 3 38
# mnt_id: fdinfo читает тот же shell, что открыл fd. mksh (/system/bin/sh) ставит close-on-exec на
# fd > 2, поэтому внешняя программа его не унаследует.
while IFS= read -r live; do
  { while read -r k v; do
      [ "$k" = mnt_id: ] && { printf '%s\t%s\n' "$live" "$v"; break; }
    done < /proc/self/fdinfo/9; } 9< "$live"
done < "$MODLIVE" > "$W/mid" 2>/dev/null
prog 3 52
[ -f "$ASBLOG" ] && grep -F sus_kstat "$ASBLOG" 2>/dev/null > "$W/asb"
[ -f "$ASBLOG" ] && haslog=1 || haslog=0
: >> "$W/asb"
awk -v haslog="$haslog" '
  function dir(p) { sub(/\/[^\/]*$/, "", p); return p }
  function base(p) { sub(/.*\//, "", p); return p }
  t==1 { split($0,a," - "); split(a[2],b," "); r=b[1] SUBSEP b[2] SUBSEP $5
         id[$1]=r; if (!($3 in mm)) mm[$3]=r; next }
  t==2 || t==3 { d=$1; p=$0; sub(/^[^ ]* /, "", p); if (t==2) dev[p]=d; else sib[dir(p)]=d; next }
  t==4 { n=index($0,"\t"); mid[substr($0,1,n-1)]=substr($0,n+1); next }
  t==5 { tg=""; rs=""
         for (i=1;i<=NF;i++) { if ($i ~ /^target=/) tg=substr($i,8); if ($i ~ /^result=/) rs=substr($i,8) }
         if (tg!="") ks[tg]=rs; next }
  { n=index($0,"\t"); live=substr($0,1,n-1); mod=substr($0,n+1)
    if (!(live in dev)) next
    dv=dev[live]; k=int(dv/256) ":" (dv%256); m=(live in mid) ? mid[live] : "-"
    vis="?"; r=(k in mm) ? mm[k] : "?" SUBSEP "?" SUBSEP "?"
    if (m!="-") { if (m in id) { vis="да"; r=id[m] } else vis="НЕТ" }
    split(r,f,SUBSEP); s=(dir(live) in sib) ? sib[dir(live)] : "?"
    fl=""
    if (f[1]=="overlay" || f[1]=="tmpfs") fl="A"
    if (s!="?" && dv!=s) fl=fl " B"
    if (vis=="НЕТ") fl=fl " C"
    if (fl=="") next
    st=haslog ? "нет-записи" : "нет-лога"
    if (live in ks) { st=ks[live]
      if (st !~ /^(applied|apply_failed|snapshot_failed|snapshot)$/) st="нет-записи" }
    printf "%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n", mod, dir(live), f[1], f[2] " " k, f[3], dv, s, fl, st, m "(" vis ")", base(live)
  }' t=1 "$MI" t=2 "$W/dev" t=3 "$W/sib" t=4 "$W/mid" t=5 "$W/asb" t=6 "$MODIDX" > "$W/hit"
prog 4 60

# st_dev глазами uid 2000 — одним su на все находки.
: > "$W/u"
if [ -s "$W/hit" ] && [ -n "$SU_UID" ]; then
  _c="xargs -0 stat -c '%d %n'"
  awk -F '\t' '{print $2 "/" $11}' "$W/hit" | sort -u | tr '\n' '\0' > "$W/hitp"
  case "$SU_UID" in
    pos)   su 2000 -c "$_c" < "$W/hitp" ;;
    dashu) su -u 2000 -c "$_c" < "$W/hitp" ;;
  esac > "$W/u" 2>/dev/null
fi
awk -v no="$([ -n "$SU_UID" ] || echo 1)" '
  BEGIN { OFS="\t" }
  t==1 { d=$1; p=$0; sub(/^[^ ]* /, "", p); u[p]=d; next }
  { split($0,f,"\t"); p=f[2] "/" f[11]; x=no ? "н/д" : ((p in u) ? u[p] : "")
    print f[1],f[2],f[3],f[4],f[5],f[6],f[7],f[8],f[9],x,f[10],f[11] }' t=1 "$W/u" t=2 "$W/hit" > "$FIND"
# Оверлеи модулей с обычным id: «точка<TAB>модуль». По ним раздел [H] даёт совет с ценой.
awk -F '\t' '$8 ~ /A/ && $8 !~ /C/ && $11+0 < 2000000000 && $5 ~ /^\// && !(($5,$1) in s) { s[$5,$1]; print $5 "\t" $1 }' "$FIND" > "$W/ovl"
prog 4 72

if [ ! -s "$FIND" ]; then
  echo "  чисто: файлы модулей не выдают себя ни backend-ом, ни st_dev, ни mnt_id."
else
  awk -F '\t' '
    { k=$1 FS $2 FS $3 FS $4 FS $5 FS $6 FS $7 FS $8 FS $9 FS $10
      if (!(k in n)) { ord[++nk]=k; first[k]=$11 }
      n[k]++; if (n[k] <= 3) ex[k]=ex[k] (n[k]>1 ? ", " : "") $12 }
    END {
      for (i=1; i<=nk; i++) {
        k=ord[i]; split(k, f, FS)
        mod=f[1]; dir=f[2]; fs=f[3]; srcmm=f[4]; mp=f[5]; dev=f[6]; sdev=f[7]; fl=f[8]; ks=f[9]; u=f[10]
        why=""; mk="!"
        if (fl ~ /A/) why=why " A:backend=" fs
        if (fl ~ /B/) why=why " B:st_dev " dev "≠соседу " sdev
        if (fl ~ /C/) why=why " C:mnt_id-утечка"
        if (ks=="applied")              { mk="·"; v="ASB kstat применён: для приложений выровнено, не чинить" }
        else if (u!="" && u==sdev)      { mk="·"; v="скрыто: uid 2000 видит st_dev как у соседа" }
        else if (fl ~ /A/ && fl !~ /C/ && first[k]+0 >= 2000000000) {
          mk="·"; v="id SUSFS: «Скрыть sus-маунты» убирает его из списка маунтов у всех приложений, а файлы модуля не видят только приложения с «Размонтировать модули»" }
        else if (fl ~ /A/ && fl !~ /C/) { mk="?"; v="обычный id: маунт виден приложениям. Его сделал [" mod "], это не сбой KriSUSFS; что с ним делать и чего это стоит — в разделе [H], если строки ещё нет в списке kernel umount" }
        else if (u=="н/д" || u=="")     v="uid 2000 недоступен: вердикт по строкам выше"
        else                            v="видно: st_dev не совпадает с чистым соседом"
        printf "  %s [%s] %s/ — файлов: %d,%s\n", mk, mod, dir, n[k], why
        printf "      backend=%s(%s) mount=%s mnt_id=%s ASB-kstat=%s uid2000-st_dev=%s\n", fs, srcmm, mp, first[k], ks, u
        printf "      %s%s\n", ex[k], (n[k] > 3 ? sprintf(" … (+%d)", n[k]-3) : "")
        printf "      -> %s\n", v
      }
    }' "$FIND"
fi
echo
echo "  'A:backend=overlay/tmpfs' — файл виден не на erofs/разделе, а на оверлее модуля."
echo "  'B:st_dev≠соседу'         — устройство не выровнено с чистым соседом (bind/overlay)."
echo "  'C:mnt_id-утечка'         — mount файла есть в fdinfo, но его нет в mountinfo."
echo "  Оверлей с id SUSFS (от 2000000000) прячет «Скрыть sus-маунты»; с обычным id его снимает только"
echo "  список kernel umount, и лишь у приложений с «Размонтировать модули» и у изолированных процессов."
sep

# =============================================================================
# B2: явная проверка ASB bind-целей — работает ли add/update_sus_kstat
# =============================================================================
echo "[B2] ASB bind-цели — st_dev vs соседи (проверка add/update_sus_kstat):"
sep
prog 5 76
for t in \
  /odm/etc/audio_effects_config.xml \
  /odm/etc/mixer_paths.xml \
  /odm/etc/mixer_paths_tavil.xml \
  /vendor/etc/audio_effects_config.xml \
  /vendor/etc/audio/sku_*/audio_effects_config.xml
do
  [ -e "$t" ] || continue
  dev=$(stdev_dec "$t"); mm=$(devmm "$dev"); fsl=$(fs_for_mm "$mm"); fs=${fsl%% *}; fs=${fs:-?}
  sdev=$(sib_dev "$t")
  if [ -n "$dev" ] && [ "$dev" = "$sdev" ]; then
    echo "  ok  $t  (st_dev=$dev fs=$fs как у соседей — kstat/биндинг чистый)"
  else
    ks=$(asb_kstat_state "$t")
    if [ "$ks" = applied ]; then
      echo "  ok  $t  (kstat ASB применён: для приложений st_dev как у соседей; root и uid 2000 видят $dev)"
    elif [ "$fs" = erofs ] && ! grep -qxF "$t" "$MODLIVE"; then
      echo "  ok  $t  (родной файл раздела: $fs $mm, ничего поверх не смонтировано)"
    else
      m='!'; [ "$sdev" = "?" ] && m='·'
      echo "  $m   $t  (st_dev=$dev fs=$fs $mm, у соседа $sdev, uid2000=$(dev_as_uid 2000 "$t"), ASB-kstat=$ks)"
      if [ "$sdev" = "?" ]; then echo "        -> сравнить не с чем: чистых соседей в каталоге нет"
      else echo "        -> подменённый файл не выровнен с соседями"; fi
    fi
  fi
done
echo "  (нет файла — цель на этом устройстве отсутствует, это норма)"
sep

# =============================================================================
# D: UID-разрыв скрытых приложений
# =============================================================================
echo "[D] UID-разрыв: UID приложения крутится, а pm пакета под ним не видит:"
sep
prog 6 84
# только обычный app-диапазон основного юзера (10000..19999). isolated (90000+)
# и sdk-sandbox (20000+) UID намеренно без пакета 1:1 — их не трогаем.
# grep, а не awk: процесс может исчезнуть между glob и чтением, awk на этом останавливается.
grep -HE '^(Name|Uid):' /proc/[0-9]*/status 2>/dev/null > "$W/ps"
pm list packages -U 2>/dev/null | sed -n 's/.*uid:\([0-9,]*\).*/\1/p' | tr ',' '\n' | sort -u > "$W/pkg"
if [ ! -s "$W/pkg" ]; then
  echo "  не проверено: pm не отдал список пакетов."
else
  awk 't==1 { p[$1]=1; next }
    { f=$0; sub(/:.*/, "", f)
      if ($0 ~ /:Name:/) { nm=$0; sub(/.*:Name:[ \t]*/, "", nm); name[f]=nm; next }
      u=$2+0; if (u>=10000 && u<=19999 && !(u in p) && !(u in g)) { g[u]=name[f]; n++ } }
    END { for (u in g) printf "  ! UID %s крутится (%s), но pm пакета под ним не показывает\n", u, g[u]
          if (!n) print "  чисто: у каждого работающего UID приложения есть видимый пакет." }' t=1 "$W/pkg" t=2 "$W/ps"
fi
sep

# =============================================================================
# E: SELinux-правила модулей, открывающие приложениям selinuxfs
# =============================================================================
echo "[E] SELinux: модули, которые открывают приложениям /sys/fs/selinux:"
sep
prog 7 94
gap=0
for _r in "$MODS"/*/sepolicy.rule; do
  [ -f "$_r" ] || continue
  _md=${_r%/sepolicy.rule}
  [ -f "$_md/disable" ] || [ -f "$_md/remove" ] && continue
  if grep -E '^[[:space:]]*allow[[:space:]].*(untrusted_app|isolated_app|ephemeral_app|appdomain).*[[:space:]]selinuxfs[[:space:]]+file.*(open|read|\*)' "$_r" >/dev/null 2>&1; then
    echo "  ! [${_md##*/}] даёт приложениям читать selinuxfs: на стоке это запрещено, часть приложений от этого падает"
    gap=1
  fi
done
[ "$gap" = 0 ] && echo "  чисто: доступ приложений к selinuxfs модули не меняют."
sep

# =============================================================================
# F: /data/local/tmp, как его видит приложение
# =============================================================================
echo "[F] /data/local/tmp: владелец, права и inode (на стоке 2000:2000, 771, inode до 10000):"
sep
prog 7 97
TMPD=${KL_TMPDIR:-/data/local/tmp}
KEEP=${KL_TMPKEEP:-/data/adb/krisusfs/.tmp_ino}
set -- $(stat -c '%u:%g %a %i' "$TMPD" 2>/dev/null)
if [ -z "${3:-}" ]; then
  echo "  ·   $TMPD не читается: проверить нечего"
else
  if [ "$1 $2" = "2000:2000 771" ]; then echo "  ok  владелец $1, права $2"
  else echo "  ! владелец $1, права $2: на стоке 2000:2000 и 771"; fi
  # SUSFS показывает подмену процессам с uid приложения (10000+), root видит настоящее число
  app=""
  case "$SU_UID" in
    pos)   app=$(su 19999 -c "stat -c %i '$TMPD'" 2>/dev/null | tr -cd 0-9) ;;
    dashu) app=$(su -u 19999 -c "stat -c %i '$TMPD'" 2>/dev/null | tr -cd 0-9) ;;
  esac
  real=""; shown=""; [ -f "$KEEP" ] && read -r real shown < "$KEEP"
  if [ "$3" -le 10000 ]; then echo "  ok  inode $3: как на стоке"
  elif [ -n "$app" ] && [ "$app" -le 10000 ]; then echo "  ok  inode: приложение видит $app (настоящий $3)"
  elif [ "$real" = "$3" ]; then echo "  ·   inode $3: KriSUSFS поставил для приложений $shown, отсюда это не проверить"
  else echo "  ! inode $3: папку пересоздавали, приложению это видно"; fi
fi
sep

# =============================================================================
# G: живые маунты, сделанные root
# =============================================================================
echo "[G] Живые маунты, сделанные root (владелец: ASB, KriZygisk, другой модуль или менеджер):"
sep
prog 7 98
MI1=${KL_MOUNTINFO1:-/proc/1/mountinfo}
# SUSFS даёт таким маунтам id от 2000000000; бинд, сделанный после разблокировки, получает обычный
# id, его выдаёт корень под /data/adb.
if [ ! -r "$MI1" ]; then
  echo "  не проверено: $MI1 не читается."
else
  # Корень /adb/<папка>/… вне /adb/modules: владелец — модуль с таким id или единственный включённый,
  # чьи скрипты называют /data/adb/<папка>. Только чтение, не больше 600 скриптов до 512 КБ.
  : > "$W/own"
  awk '$4 ~ /^\/adb\/[A-Za-z0-9_.+-]+(\/|$)/ { split($4, a, "/"); if (a[3] !~ /^(modules|asb|krisusfs)$/ && !(a[3] in s)) { s[a[3]]; print a[3] } }' "$MI1" | head -n 20 > "$W/fold"
  if [ -s "$W/fold" ]; then
    for _md in "$MODS"/*/; do
      [ -f "${_md}disable" ] || [ -f "${_md}remove" ] || [ "${_md%/krisusfs/}" != "$_md" ] && continue
      find "${_md%/}" -maxdepth 2 -type f -name '*.sh' -size -1024 2>/dev/null
    done | head -n 600 > "$W/scr"
    while IFS= read -r _f; do
      _o=""
      if [ -d "$MODS/$_f" ] && [ ! -f "$MODS/$_f/disable" ] && [ ! -f "$MODS/$_f/remove" ]; then _o=$_f
      else
        _re=$(printf '%s\n' "$_f" | sed 's/[.+]/\\&/g')
        _o=$(tr '\n' '\0' < "$W/scr" | xargs -0 grep -HE "/data/adb/$_re([^A-Za-z0-9_.+-]|\$)" /dev/null 2>/dev/null |
          awk -v n="${#MODS}" '{ r=substr($0, n+2); m=r; sub(/\/.*/, "", m); sub(/^[^:]*:/, "", r)
            if (r !~ /^[ \t]*#/ && !(m in s)) { s[m]; k++; o=m } } END { if (k == 1) print o }')
      fi
      [ -n "$_o" ] && printf '%s\t%s\n' "$_f" "$_o" >> "$W/own"
    done < "$W/fold"
  fi
  awk -F '\t' -v OFS='\t' 'n==1 { own[$1]=$2; next }
    { split($0, f, " "); r=f[4]; if (!(f[1]+0 >= 2000000000 || r ~ /^\/adb\//)) next
      split(r, a, "/"); o="неизвестен"
      if (r ~ /^\/adb\/modules\/[^\/]+/) o=a[4]
      else if (r ~ /^\/adb\/asb\//) o="AutoSystemBoost"
      else if (r ~ /^\/adb\/krisusfs\//) o="KriSUSFS"
      else if (r ~ /^\/adb\// && (a[3] in own)) o=own[a[3]] " (по папке)"
      print o, f[5], r, f[1], f[3] }' n=1 "$W/own" n=2 "$MI1" | sort -u > "$W/root_mounts"
  # Одна строка на владельца и каталог. Каталоги, у которых общий родитель (папка на каждую страну,
  # на каждый чип), сливаются в «родитель/*»; у владельца не больше шести строк и остаток числом.
  awk -F '\t' '
    function up(p) { sub(/\/\*$/, "", p); sub(/\/[^\/]*$/, "", p); return p }
    { o=$1; if (!(o in no)) { no[o]=1; ow[++w]=o }
      d=$2; sub(/\/[^\/]*$/, "", d); own[NR]=o; key[NR]=d; pt[NR]=$2; rest[NR]="root=" $3 "  id=" $4 "  dev=" $5; big[NR]=($4+0 >= 2000000000) }
    END {
      for (again=1; again;) {
        again=0; split("", seen); split("", kids)
        for (i=1; i<=NR; i++) { u=up(key[i]); if (u != "" && !((own[i], key[i]) in seen)) { seen[own[i], key[i]]; kids[own[i], u]++ } }
        for (i=1; i<=NR; i++) { u=up(key[i]); if (u != "" && kids[own[i], u] >= 4) { key[i]=u "/*"; again=1 } }
      }
      # страна посреди пути (/a/XX/b): пока строк больше шести, самые глубокие каталоги поднимаются
      for (j=1; j<=w; j++) for (;;) {
        c=0; top=0; split("", seen)
        for (i=1; i<=NR; i++) if (own[i] == ow[j] && !(key[i] in seen)) { seen[key[i]]; c++; z=split(key[i], a, "/"); if (up(key[i]) != "" && z > top) top=z }
        if (c <= 6 || !top) break
        for (i=1; i<=NR; i++) if (own[i] == ow[j] && up(key[i]) != "" && split(key[i], a, "/") == top) key[i]=up(key[i]) "/*"
      }
      for (i=1; i<=NR; i++) { k=own[i] SUBSEP key[i]; if (!(k in n)) { g[own[i], ++ng[own[i]]]=k; dir[k]=key[i]; one[k]=i }
        n[k]++; s[k]+=big[i]; if (n[k] <= 3) ex[k]=ex[k] (n[k] > 1 ? ", " : "") pt[i] }
      for (j=1; j<=w; j++) { o=ow[j]; more=0; gs=0
        for (x=1; x<=ng[o]; x++) { k=g[o, x]
          if (x > 6) { more+=n[k]; gs++; continue }
          if (n[k] == 1) { print "  - " pt[one[k]] "  владелец=" o "  " rest[one[k]]; continue }
          printf "  - %s/  владелец=%s  маунтов: %d (id SUSFS: %d, обычный: %d)\n      %s%s\n", dir[k], o, n[k], s[k], n[k]-s[k], ex[k], (n[k] > 3 ? " … (+" n[k]-3 ")" : "") }
        if (more) print "  - … владелец=" o "  ещё маунтов: " more ", каталогов: " gs }
    }' "$W/root_mounts"
  echo "  всего: $(($(wc -l < "$W/root_mounts")))"
fi
echo "  Файлы, подменённые без маунта (NoMount, open_redirect), сюда не попадают."
sep
prog 7 99
} | tee "$W/rep"
bad=$(grep -c '^  ! ' "$W/rep"); own=$(grep -c '^  ? ' "$W/rep")
echo "Итого: '!' — $bad, '?' — $own."
echo "'!' — стоит внимания. '·' и 'ok' — выровнено, чинить нечего. '-' — просто список."
echo "Модуль, которому принадлежит находка, указан в [скобках]."
[ "$own" = 0 ] || echo "'?' — оверлей этого модуля на виду: не сбой KriSUSFS, решать вам, совет с ценой в разделе [H]."
[ "$bad" = 0 ] || echo "Пришлите этот вывод (kl_vfs.txt): по нему можно сделать точечную правку нужному модулю."
sep

# =============================================================================
# H: что внести на страницу «Списки» именно на этом телефоне
# =============================================================================
case "$0" in */*) HERE=${0%/*} ;; *) HERE=. ;; esac
ADVICE=$HERE/list_advice.sh
if [ -f "$ADVICE" ]; then
  KL_HOME=$HERE/..; KL_MODLIVE=$MODLIVE; KL_OVL=$W/ovl; KL_OWN=$W/own
  . "$ADVICE"
else
  echo "[H] Рекомендации: не проверено, рядом нет list_advice.sh."
fi
prog 7 100
