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

MI=/proc/self/mountinfo

SUS=""
for c in /data/adb/ksu/bin/ksu_susfs /data/adb/ap/bin/ksu_susfs ksu_susfs susfs; do
  if command -v "$c" >/dev/null 2>&1 || [ -x "$c" ]; then SUS="$c"; break; fi
done

ASBLOG=/data/adb/asb/vendor_mounts.log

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

# mnt_id файла через fdinfo read-only fd, или "-" если не открыть.
# fdinfo читает тот же shell, что открыл fd: mksh (/system/bin/sh) ставит close-on-exec на fd > 2,
# открытые через exec, поэтому внешний awk их не наследует (раньше здесь всегда выходило "?").
mnt_id_of() {
  sh -c 'exec 9<"$1" || exit 1
    while read -r k v; do [ "$k" = mnt_id: ] && { echo "$v"; exit 0; }; done < /proc/$$/fdinfo/9
    echo "?"' _ "$1" 2>/dev/null || echo "-"
}

# есть ли mnt_id среди видимых mountinfo (поле 1)?
mnt_id_visible() { awk -v id="$1" '$1==id{f=1} END{exit !f}' "$MI" 2>/dev/null; }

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
MODIDX=$(mktemp 2>/dev/null) || MODIDX=/data/local/tmp/.kl_mod.$$
MODLIVE=$(mktemp 2>/dev/null) || MODLIVE=/data/local/tmp/.kl_live.$$
FIND=$(mktemp 2>/dev/null) || FIND=/data/local/tmp/.kl_find.$$
trap 'rm -f "$MODIDX" "$MODLIVE" "$FIND"' EXIT
for _md in /data/adb/modules/*/; do
  [ -d "$_md" ] || continue
  [ -f "${_md}disable" ] || [ -f "${_md}remove" ] && continue
  _mid=${_md%/}; _mid=${_mid##*/}
  for _sr in system system_ext product vendor odm; do
    [ -d "$_md$_sr" ] || continue
    find "$_md$_sr" -type f 2>/dev/null | while IFS= read -r _f; do
      printf '/%s%s\t%s\n' "$_sr" "${_f#"$_md$_sr"}" "$_mid"
    done
  done
done > "$MODIDX"
cut -f1 "$MODIDX" > "$MODLIVE"

# st_dev первого соседа в каталоге, которого не подкладывает ни один модуль (или "?").
# Сосед-файл модуля сам лежит на overlay/bind и эталоном быть не может. Кеш по каталогу.
_SIBC_D=""; _SIBC_V=""
sib_dev() {
  _d=$(dirname "$1")
  [ "$_d" = "$_SIBC_D" ] && { echo "$_SIBC_V"; return; }
  _v="?"
  for _s in "$_d"/*; do
    [ -f "$_s" ] || continue
    [ "$_s" = "$1" ] && continue
    grep -qxF "$_s" "$MODLIVE" 2>/dev/null && continue
    _v=$(stdev_dec "$_s"); break
  done
  _SIBC_D=$_d; _SIBC_V=${_v:-?}
  echo "$_SIBC_V"
}

sep() { echo "------------------------------------------------------------"; }

# ---- шапка -----------------------------------------------------------------
echo "KRILIKD VFS-probe (read-only) — $(date 2>/dev/null)"
echo "SUSFS CLI : ${SUS:-не найден}"
echo "mountinfo : $(wc -l < "$MI" 2>/dev/null) строк"
sep

# =============================================================================
# A + B + C: системные файлы, модифицированные модулями (KernelSU overlay/mount)
# =============================================================================
echo "[A/B/C] Файлы включённых модулей в системных разделах (/data/adb/modules/*/system*):"
echo "  Одинаковые находки одного модуля в одном каталоге свёрнуты в одну строку."
echo "  Эталон — сосед в каталоге, которого не подкладывает ни один модуль."
echo "  uid 2000 — это shell, а не приложение: kstat-спуф и размонтирование KernelSU для"
echo "  приложений на него могут не действовать, поэтому 'uid2000 = root' — не приговор."
echo "  su-as-uid доступно: ${SU_UID:-НЕТ (uid2000 будет 'н/д')}"
sep

while IFS="$(printf '\t')" read -r live mod; do
  [ -e "$live" ] || continue
  dev=$(stdev_dec "$live"); mm=$(devmm "$dev")
  fsl=$(fs_for_mm "$mm"); set -- $fsl; fs=${1:-?}; src=${2:-?}; mp=${3:-?}
  sdev=$(sib_dev "$live")
  mid=$(mnt_id_of "$live"); vis="?"
  if [ "$mid" != "-" ] && [ "$mid" != "?" ]; then
    if mnt_id_visible "$mid"; then vis="да"; else vis="НЕТ"; fi
  fi
  fl=""
  case "$fs" in overlay|tmpfs) fl="A" ;; esac
  [ "$sdev" != "?" ] && [ -n "$dev" ] && [ "$dev" != "$sdev" ] && fl="$fl B"
  [ "$vis" = "НЕТ" ] && fl="$fl C"
  [ -n "$fl" ] || continue
  printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n' \
    "$mod" "$(dirname "$live")" "$fs" "$src $mm" "$mp" "$dev" "$sdev" "$fl" \
    "$(asb_kstat_state "$live")" "$(dev_as_uid 2000 "$live")" "$mid($vis)" "$(basename "$live")"
done < "$MODIDX" > "$FIND"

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
        why=""
        if (fl ~ /A/) why=why " A:backend=" fs
        if (fl ~ /B/) why=why " B:st_dev " dev "≠соседу " sdev
        if (fl ~ /C/) why=why " C:mnt_id-утечка"
        if (ks=="applied")              v="ASB kstat применён: для приложений выровнено, не чинить"
        else if (u!="" && u==sdev)      v="скрыто: uid 2000 видит st_dev как у соседа"
        else if (u=="н/д" || u=="")     v="uid 2000 недоступен: вердикт по строкам выше"
        else if (fl ~ /A/)              v="видно приложениям, для которых модули не размонтированы"
        else                            v="видно: st_dev не совпадает с чистым соседом"
        printf "  ! [%s] %s/ — файлов: %d,%s\n", mod, dir, n[k], why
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
echo "  Рычаг для A (overlay модуля): размонтирование модулей для приложений-детекторов"
echo "  (профиль приложения в KernelSU) или sus_mount, если CLI susfs его умеет."
echo "  Глобальное размонтирование выключит модуль и в лаунчере/SystemUI — по умолчанию не трогаем."
sep

# =============================================================================
# B2: явная проверка ASB bind-целей — работает ли add/update_sus_kstat
# =============================================================================
echo "[B2] ASB bind-цели — st_dev vs соседи (проверка add/update_sus_kstat):"
sep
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
    echo "  ??  $t  (root-st_dev=$dev fs=$fs $mm, сосед-root=$sdev)"
    echo "        ASB-kstat=$(asb_kstat_state "$t")  uid2000-st_dev=$(dev_as_uid 2000 "$t")"
    echo "        -> applied/uid2000=сосед = скрыто от детектора; иначе реальный пробел"
  fi
done
echo "  (нет файла — цель на этом устройстве отсутствует, это норма)"
sep

# =============================================================================
# D: UID-разрыв скрытых приложений
# =============================================================================
echo "[D] UID-разрыв: UID приложения крутится, а pm пакета под ним не видит:"
sep
tmp_run=$(mktemp 2>/dev/null) || tmp_run=/data/local/tmp/.kl_run.$$
tmp_pkg=$(mktemp 2>/dev/null) || tmp_pkg=/data/local/tmp/.kl_pkg.$$
# только обычный app-диапазон основного юзера (10000..19999). isolated (90000+)
# и sdk-sandbox (20000+) UID намеренно без пакета 1:1 — их не трогаем.
for st in /proc/[0-9]*/status; do
  u=$(awk '/^Uid:/{print $2; exit}' "$st" 2>/dev/null)
  if [ -n "$u" ] && [ "$u" -ge 10000 ] 2>/dev/null && [ "$u" -le 19999 ] 2>/dev/null; then
    echo "$u"
  fi
done 2>/dev/null | sort -u > "$tmp_run"
pm list packages -U 2>/dev/null | sed -n 's/.*uid:\([0-9]*\).*/\1/p' | sort -u > "$tmp_pkg"
gap=0
while IFS= read -r u; do
  [ -n "$u" ] || continue
  if ! grep -qx "$u" "$tmp_pkg" 2>/dev/null; then
    pnm=$(for st in /proc/[0-9]*/status; do
            uu=$(awk '/^Uid:/{print $2; exit}' "$st" 2>/dev/null)
            [ "$uu" = "$u" ] && { awk '/^Name:/{print $2; exit}' "$st"; break; }
          done)
    echo "  ! UID $u крутится (${pnm:-?}), но pm пакета под ним не показывает"
    gap=$((gap + 1))
  fi
done < "$tmp_run"
[ "$gap" = 0 ] && echo "  чисто: у каждого работающего UID приложения есть видимый пакет."
rm -f "$tmp_run" "$tmp_pkg" 2>/dev/null
sep
echo "Готово. '!'/'!!' — то, что стоит чинить; пустая секция = чисто."
echo "Пришли этот вывод (kl_vfs.txt) — по нему сделаем точечную правку нужному модулю."
