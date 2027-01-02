#!/system/bin/sh
# KRILIKD stack A/B — поиск причины детекта методом исключения, для всего стека.
# Телефон сам открывает детекторы, читает текст с экрана, по очереди выключает
# модули стека (с перезагрузкой) и сравнивает, что при этом меняется. Теперь
# покрывает не только KriZygisk, но и KRINTEGRITY и KriSUSFS.
#   Меняет только файл disable у модулей и в конце возвращает всё как было.
#   sh krilikd_ab.sh        начать
#   sh krilikd_ab.sh stop   прервать и вернуть модули
#   sh krilikd_ab.sh list   показать найденные детекторы
# Свои приложения (детекторы, Integrity-чекеры, банки): по одному имени пакета в
# строке в /sdcard/Download/kl_apps.txt (поддерживается и старый kz_apps.txt).
# Через пробел можно указать, сколько секунд ждать не меньше:  com.example.app 90
A="${KA_ADB:-/data/adb}"; S="$A/kl_ab"; M="$A/modules"; OUT="${KA_OUT:-/sdcard/Download}"
W="${KZ_WORK_DIR:-/data/system_de/kzd}"; HOOK="$A/service.d/kl_ab.sh"
if [ -z "$KA_ADB" ] && [ "$(id -u)" != 0 ]; then exec su -c "sh $(cd "${0%/*}" && pwd)/${0##*/} $1"; fi
KNOWN='chunqiu|zygiskdetector|mahoshojo|applistdetector|nativecheck|nativedetector|native.detector|keyattestation|garfieldhan|zhenxi|rootbeer|integritycheck|playintegrity|simpleplay|rootcheck|rootdetect|detector|momohider|hidemyapplist|shamiko|magiskdetector|yurroot|luna.root'
# текст-вердикт детектора/чекера на экране (что показать в отчёте отдельной строкой)
VERD='MEETS_[A-Z_]*INTEGRITY|STRONG|DEVICE_INTEGRITY|BASIC_INTEGRITY|PASS(ED)?|FAIL(ED)?|SUCCESS|ERROR|[Dd]etected|[Nn]ot detected|no root|[Rr]oot(ed)?|[Tt]amper|unlocked|LOCKED|通过|未通过|检测到|失败|成功|正常|root|正常|риск|обнаруж|пройден|провал'

nap() { sleep "${KA_NAP:-$1}"; }
say() { echo "$(date '+%H:%M:%S') $*" >> "$S/log"; }
note() { cmd notification post -S bigtext -t 'KRILIKD A/B' kl_ab "$1" >/dev/null 2>&1; say "$1"; }
ver() { sed -n 's/^version=//p' "$M/$1/module.prop" 2>/dev/null | head -n 1; }
on_mod() { [ -d "$M/$1" ] && [ ! -e "$M/$1/disable" ]; }
appsfile() { [ -f "$OUT/kl_apps.txt" ] && echo "$OUT/kl_apps.txt" || echo "$OUT/kz_apps.txt"; }
apps() {
  { pm list packages -3 2>/dev/null | sed 's/^package://' | grep -iE "$KNOWN"
    f=$(appsfile); [ -f "$f" ] && tr -d '\r' < "$f" | awk '{print $1}'; } |
    grep -E '^[A-Za-z0-9_.]+$' | sort -u
}
restore() {
  [ -f "$S/off" ] || return 0
  while read -r m; do [ -n "$m" ] && rm -f "${M:?}/${m:?}/disable"; done < "$S/off"
  rm -f "${S:?}/off"
}
off() { for m in "$@"; do [ -d "$M/$m" ] && [ ! -e "$M/$m/disable" ] && { echo "$m" >> "$S/off"; touch "$M/$m/disable"; }; done; }
# прочие zygisk-модули: всё, кроме явных частей стека (их проверяем отдельными этапами)
zmods() {
  for d in "$M"/*/zygisk; do
    [ -d "$d" ] || continue; m=${d%/zygisk}; m=${m##*/}
    case "$m" in krizygisk|tricky_store|krintegrity|specter|playintegrityfork|krisusfs|krisufs) continue ;; esac
    [ -e "$M/$m/disable" ] || echo "$m"
  done
}
# аттестационный слой (контрол-плейн + PIF), который выключаем на этапе ki
att_mods() { for m in krintegrity specter playintegrityfork; do on_mod "$m" && echo "$m"; done; }
name() {
  case "$1" in base|base2) echo 'всё как есть' ;; ts) echo 'без Tricky Store' ;;
    zm) echo 'без прочих Zygisk-модулей' ;; kz) echo 'без KriZygisk' ;;
    ki) echo 'без KRINTEGRITY' ;; kf) echo 'без KriSUSFS' ;; esac
}
unlocked() {
  [ "$(getprop sys.boot_completed)" = 1 ] || return 1
  dumpsys user 2>/dev/null | grep -q RUNNING_UNLOCKED || return 1
  dumpsys power 2>/dev/null | grep -q 'mWakefulness=Awake' || return 1
  ! dumpsys window policy 2>/dev/null | grep -qE '^ *showing=true'
}
wait_unlock() { i=0; until unlocked; do i=$((i+1)); [ "$i" -gt "${KA_WAIT:-600}" ] && return 1; nap 3; done; }

shot_text() { # $1 пакет, $2 файл текста
  uiautomator dump "$S/ui.xml" >/dev/null 2>&1 || return 0
  sed 's/></>\n</g' "$S/ui.xml" 2>/dev/null | grep -F "package=\"$1\"" |
    sed -nE 's/.* text="([^"]*)".* content-desc="([^"]*)".*/\1\n\2/p' |
    sed 's/&#10;/ /g; s/&quot;/"/g; s/&lt;/</g; s/&gt;/>/g; s/&amp;/\&/g' | grep -E '..' >> "$2"
  rm -f "${S:?}/ui.xml"
}
# Снимок экрана без строки состояния (часы): одинаковый несколько раз подряд = экран замер.
pic() { screencap 2>/dev/null | tail -c +$((SW*4*220+17)) | md5sum; }
busy() { # последний текст говорит, что проверка ещё идёт
  : > "$S/now"; shot_text "$1" "$S/now"
  [ -s "$S/now" ] || return 1
  grep -qiE 'loading|checking|scanning|detecting|analy[sz]ing|running|please wait|in progress|провер(ка|яе)|загрузка|сканир|анализ|подожд|检测中|加载中|扫描中|请稍' "$S/now"
}
settle() { # $1 пакет: ждать результата, самое большее ~3 минуты
  min=$(tr -d '\r' < "$(appsfile)" 2>/dev/null | awk -v p="$1" '$1==p{print $2+0}' | head -n 1); min=${min:-0}
  t0=$(date +%s); nap 12; last=; same=0; quiet=0; i=0
  while [ $i -lt 36 ]; do
    i=$((i+1)); now=$(pic)
    if [ "$now" = "$last" ]; then same=$((same+1)); else same=0; fi; last=$now
    if [ $same -ge 2 ] && [ $(($(date +%s)-t0)) -ge "$min" ]; then
      # Слово «checking» может быть и просто заголовком: неподвижному экрану верим через ~40 с.
      busy "$1" || break; quiet=$((quiet+1)); [ $quiet -ge 6 ] && break
    fi
    nap 4
  done
  say "$1: ждал $(($(date +%s)-t0)) с$([ $i -ge 36 ] && echo ', экран так и не замер')"
}
capture() { # $1 этап
  c="$S/cap/$1"; mkdir -p "$c"
  set -- $(wm size 2>/dev/null | tail -n 1 | grep -oE '[0-9]+x[0-9]+' | tr x ' '); SW=${1:-1080}; x=$((SW/2)); y=${2:-2400}
  while read -r p <&3; do
    [ -e "$S/stop" ] && return 0
    input keyevent KEYCODE_WAKEUP; am force-stop "$p" >/dev/null 2>&1; nap 1
    a=$(cmd package resolve-activity --brief -c android.intent.category.LAUNCHER "$p" 2>/dev/null | tail -n 1)
    case "$a" in */*) am start -n "$a" >/dev/null 2>&1 ;; *) monkey -p "$p" -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1 ;; esac
    settle "$p"; : > "$c/$p.raw"
    screencap -p "$c/$p.1.png" 2>/dev/null
    dumpsys activity activities 2>/dev/null | grep -E 'ResumedActivity' | grep -qF "$p/" || echo "$p" >> "$c/closed"
    n=1; while [ $n -le 4 ]; do
      shot_text "$p" "$c/$p.raw"; input swipe $x $((y*7/10)) $x $((y*3/10)) 500; nap 2; n=$((n+1))
    done
    screencap -p "$c/$p.2.png" 2>/dev/null
    awk '!s[$0]++' "$c/$p.raw" > "$c/$p.txt"; rm -f "${c:?}/${p:?}.raw"
    grep -hE "$VERD" "$c/$p.txt" 2>/dev/null | awk '!s[$0]++' | head -n 12 > "$c/$p.verdict"
    am force-stop "$p" >/dev/null 2>&1; say "${c##*/}/$p: строк $(wc -l < "$c/$p.txt"), вердиктов $(wc -l < "$c/$p.verdict")"
  done 3< "$S/apps"
  input keyevent KEYCODE_HOME
  { echo "KriZygisk: $(ver krizygisk)  KriSUSFS: $(ver krisusfs)$(ver krisufs)  KRINTEGRITY: $(ver krintegrity)$(ver specter)"
    echo "Tricky Store: $(ps -A 2>/dev/null | grep -ci tricky), демон kzd: $(ps -A 2>/dev/null | grep -c kzd)"
    echo "susfs: $(/data/adb/ksu/bin/susfs show version 2>/dev/null) ($(/data/adb/ksu/bin/susfs show variant 2>/dev/null)), фич: $(/data/adb/ksu/bin/susfs show enabled_features 2>/dev/null | wc -l)"
    echo "add_sus_mount в CLI: $({ /data/adb/ksu/bin/susfs; /data/adb/ksu/bin/susfs --help; } 2>&1 | grep -q add_sus_mount && echo есть || echo нет)"
    echo "oplusex overlays в mountinfo (штатный OnePlus false-positive, см. «Как читать»): $(awk '$5 ~ /\/oplusex\//{n++} END{print n+0}' /proc/self/mountinfo 2>/dev/null)"
    echo "kernel_umount(feature): $(/data/adb/ksud feature get kernel_umount 2>/dev/null | sed -n -e 's/^Value: *//p' -e 's/.*not supported.*/нет в ядре/p' | head -n 1)"
    echo "выключено на этапе: $(tr '\n' ' ' < "$S/off" 2>/dev/null)"
    for f in monitor_mode kernel_hiding.status launch.status modules.status; do [ -s "$W/$f" ] && { echo "[$f]"; head -n 20 "$W/$f"; }; done
  } > "$c/state" 2>/dev/null
}

report() {
  R="$OUT/kl_ab_$(date +%m%d_%H%M)"; mkdir -p "$R"
  {
    echo "krilikd_ab 1"; date; uname -r; echo "этапы: $(tr '\n' ' ' < "$S/steps")"; [ -n "$1" ] && echo "ПРЕРВАНО: $1"
    echo
    echo "======== Вердикты детекторов по этапам"
    while read -r p; do
      echo "---- $p"
      for s in base base2 ts zm kz ki kf; do
        [ -f "$S/cap/$s/state" ] || continue
        if grep -qxF "$p" "$S/cap/$s/closed" 2>/dev/null; then echo "  [$(name $s)] не открылось / закрылось само"
        elif [ -s "$S/cap/$s/$p.verdict" ]; then
          echo "  [$(name $s)] $(tr '\n' '|' < "$S/cap/$s/$p.verdict" | sed 's/|/ ; /g')"
        else echo "  [$(name $s)] вердикт не распознан (см. полный текст/снимки)"; fi
      done
    done < "$S/apps"
    echo
    while read -r p; do
      echo; echo "======== $p — что меняется, если убрать модуль"
      B="$S/cap/base/$p.txt"; B2="$S/cap/base2/$p.txt"
      if [ ! -s "$B" ] || [ ! -s "$B2" ]; then echo "Текст с экрана не прочитался: смотрите снимки"; continue; fi
      L=
      for s in ts zm kz ki kf; do
        [ -f "$S/cap/$s/state" ] || continue
        if grep -qxF "$p" "$S/cap/$s/closed" 2>/dev/null; then echo "[$(name $s)] приложение закрылось само или не открылось: этап не сравнивается"
        elif [ ! -s "$S/cap/$s/$p.txt" ]; then echo "[$(name $s)] текст не прочитался: этап не сравнивается"
        else L="$L $s"; fi
      done
      KA_L="$L" KA_C="$S/cap" KA_P="$p" awk '
        function k(t) { gsub(/0x[0-9a-fA-F]+/, "#", t); gsub(/[0-9]+/, "#", t); return t }
        function rd(s,   f, t) { f = C "/" s "/" P ".txt"; while ((getline t < f) > 0) { has[s, k(t)] = 1; if (!(k(t) in txt)) { txt[k(t)] = t; ord[++n] = k(t) } } close(f) }
        BEGIN {
          C = ENVIRON["KA_C"]; P = ENVIRON["KA_P"]; m = split(ENVIRON["KA_L"], st, " ")
          nm["ts"] = "без Tricky Store"; nm["zm"] = "без прочих Zygisk"; nm["kz"] = "без KriZygisk"
          nm["ki"] = "без KRINTEGRITY"; nm["kf"] = "без KriSUSFS"
          rd("base"); rd("base2"); for (i = 1; i <= m; i++) rd(st[i])
          print "-- Пропадает, если убрать модуль (значит ЭТОТ модуль даёт эту строку)"
          for (i = 1; i <= n; i++) { q = ord[i]; if (!((("base", q) in has) && (("base2", q) in has))) continue
            g = ""; for (j = 1; j <= m; j++) if (!((st[j], q) in has)) g = g (g == "" ? "" : ", ") nm[st[j]]
            if (g != "") { print "  [" g "] " txt[q]; c++ } }
          if (!c) print "  ничего"
          print "-- Появляется, если убрать модуль (значит модуль это СКРЫВАЛ / помогал)"
          c = 0; for (i = 1; i <= n; i++) { q = ord[i]; if ((("base", q) in has) || (("base2", q) in has)) continue
            g = ""; for (j = 1; j <= m; j++) if ((st[j], q) in has) g = g (g == "" ? "" : ", ") nm[st[j]]
            print "  [" g "] " txt[q]; c++ }
          if (!c) print "  ничего"
          print "-- Есть на всех этапах (от модулей не зависит)"
          for (i = 1; i <= n; i++) { q = ord[i]; g = (("base", q) in has) && (("base2", q) in has)
            for (j = 1; j <= m; j++) if (!((st[j], q) in has)) g = 0
            if (g) print "  " txt[q] }
          print "-- Меняется само по себе (шум, не учитывать)"
          for (i = 1; i <= n; i++) { q = ord[i]; if ((("base", q) in has) != (("base2", q) in has)) print "  " txt[q] }
        }'
    done < "$S/apps"
    for s in $(cat "$S/steps"); do [ -f "$S/cap/$s/state" ] && { echo; echo "======== Состояние: $(name $s)"; cat "$S/cap/$s/state"; }; done
    echo; echo "======== Как читать"
    echo "• «Пропадает, если убрать модуль» = этот модуль САМ создаёт этот след/детект → его настройку стоит менять."
    echo "• «Появляется, если убрать модуль» = модуль это скрывал, он ПОМОГАЕТ → оставить включённым."
    echo "• Если строка-детект есть и в base, и во всех этапах — её причина НЕ в этих модулях (ядро/ROM/прошивка)."
    echo "• «Размонтировать модули» в профиле приложения: ВКЛ тем, кто ищет root (пути и карты SUSFS скрывает только"
    echo "  там), ВЫКЛ тем, кому нужны файлы модулей (лаунчер, SystemUI, темы): при ВКЛ они видят стоковые файлы."
    echo "• «Inconsistent Mount» = детектор нашёл в /proc/self/mountinfo ребёнка, чей parent-id ссылается"
    echo "  на mount, которого в видимом приложению списке НЕТ (скрыли родителя — дети осиротели). Значит"
    echo "  ЛИШНЕЕ скрытие само создаёт этот детект: прячь только свои mount'ы, не трогай чужого родителя."
    echo "  – oplusex (/system_ext/**/oplusex/com.oplus.*) — ШТАТНЫЙ false-positive OnePlus: эти оверлеи есть"
    echo "    и на НЕ-рутованном OnePlus. НЕ прятать их try_umount — это ломает ColorOS. На new-ABI CLI (без"
    echo "    add_sus_mount) KriSUSFS их не трогает намеренно. Это FP самого детектора (чинится только на его"
    echo "    стороне — whitelist путей); скрытие ядра у нас по mnt_id, родителя не осиротит — лечить нечего."
    echo "  – если осталась mount-строка про НАШИ mount'ы и в CLI ЕСТЬ add_sus_mount — cfg_hide_module_mounts=1."
    echo; echo "======== Ход"; cat "$S/log"; echo; echo конец
  } > "$R/report.txt" 2>/dev/null
  for s in base base2 ts zm kz ki kf; do for f in "$S/cap/$s"/*.png; do [ -f "$f" ] && cp "$f" "$R/$s.${f##*/}"; done; done 2>/dev/null
  note "Готово. Отчёт: $R/report.txt"
}
finish() { # $1 причина прерывания или пусто
  restore; rm -f "${HOOK:?}" "${S:?}/step"; report "$1"
}
advance() { # к следующему этапу; каждый начинается с перезагрузки
  s=$(cat "$S/step"); nx=$(sed -n "/^$s\$/{n;p;}" "$S/steps")
  restore
  if [ -z "$nx" ]; then
    finish ""
  else
    echo "$nx" > "$S/step"; rm -f "${S:?}/seen"
    case "$nx" in ts) off tricky_store ;; zm) off $(zmods) ;; kz) off krizygisk ;; ki) off $(att_mods) ;; kf) off krisusfs krisufs ;; esac
    say "перезагрузка, дальше: $(name "$nx")"
  fi
  sync; nap 5; svc power reboot || reboot
}

case "$1" in
  list) apps ;;
  stop)
    [ -d "$S" ] || { echo "Проверка не запущена."; exit 0; }
    touch "$S/stop"; pkill -f "$S/run.sh" 2>/dev/null
    [ -f "$S/step" ] || { echo "Уже завершена."; exit 0; }
    if [ -s "$S/off" ]; then e="Модули возвращены, перезагрузитесь."; else e="Модули не выключались, перезагрузка не нужна."; fi
    finish "остановлено вручную"; echo "Остановлено. $e" ;;
  go) # отсоединённый первый этап
    echo $$ > /sys/fs/cgroup/cgroup.procs 2>/dev/null
    nap 3; capture base; [ -e "$S/stop" ] && exit 0; echo base2 > "$S/step"; capture base2
    [ -e "$S/stop" ] || advance ;;
  resume)
    [ -f "$S/step" ] || { rm -f "${HOOK:?}"; exit 0; }
    s=$(cat "$S/step")
    # Второй запуск на том же этапе: телефон перезагрузился посреди проверки. Вернуть и выйти.
    if [ -e "$S/seen" ]; then finish "перезагрузка посреди этапа «$(name "$s")»"; exit 0; fi
    touch "$S/seen"
    wait_unlock || { finish "телефон не разблокировали за 30 минут"; note "Проверка прервана, модули возвращены. Перезагрузитесь."; exit 0; }
    note "Этап: $(name "$s"). Не трогайте телефон, он сам перезагрузится."
    nap 45; [ -e "$S/stop" ] && exit 0
    capture "$s"; [ -e "$S/stop" ] || advance ;;
  '')
    [ -f "$S/step" ] && { echo "Проверка уже идёт. Прервать: sh $0 stop"; exit 1; }
    L=$(apps); [ -n "$L" ] || { echo "Детекторы не найдены. Впишите имена пакетов в $(appsfile)"; exit 1; }
    b=$(dumpsys battery 2>/dev/null | sed -n 's/^ *level: //p' | head -n 1); [ "${b:-100}" -ge 30 ] || { echo "Заряд $b %. Зарядите хотя бы до 30 %."; exit 1; }
    ST='base base2'
    on_mod tricky_store && ST="$ST ts"
    [ -n "$(zmods)" ] && ST="$ST zm"
    on_mod krizygisk && ST="$ST kz"
    [ -n "$(att_mods)" ] && ST="$ST ki"
    { on_mod krisusfs || on_mod krisufs; } && ST="$ST kf"
    n=$(($(echo $ST | wc -w) - 1))
    echo "Будут проверены приложения:"; echo "$L" | sed 's/^/  /'
    echo "Этапы: $ST"
    echo "Перезагрузок: $n. После каждой введите PIN и не трогайте телефон."
    echo "Отчёт появится после последней: $OUT/kl_ab_…/report.txt"
    echo "Пока модули выключены, банки, Google Кошелёк и Play Integrity могут не проходить."
    printf 'Начать? Напишите да: '; read -r r; case "$r" in да|Да|ДА|y|yes) ;; *) echo "Отменено."; exit 1 ;; esac
    if [ -d "$S" ]; then for f in "$S"/cap/*/* "$S"/*; do [ -f "$f" ] && rm -f "${f:?}"; done; fi
    mkdir -p "$S/cap" "${HOOK%/*}" || exit 1
    echo "$L" > "$S/apps"; for s in $ST; do echo "$s"; done > "$S/steps"; : > "$S/log"
    cat "$0" > "$S/run.sh" || exit 1
    touch "$S/seen"; echo base > "$S/step"
    printf '#!/system/bin/sh\n[ -f %s/run.sh ] && setsid sh %s/run.sh resume >/dev/null 2>&1 </dev/null &\n' "$S" "$S" > "$HOOK"; chmod 755 "$HOOK"
    setsid sh "$S/run.sh" go >/dev/null 2>&1 </dev/null &
    echo "Началось. Уберите руки от экрана: детекторы откроются сами." ;;
  *) echo "Команды: без слова, stop, list" ;;
esac
