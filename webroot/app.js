"use strict";
/* KriSUSFS WebUI — lean SUSFS control plane in the KRILIKD house style. */
(function () {
  var exec = window.__ksu_exec;
  var CFG = "/data/adb/krisusfs/config.sh";
  var SUSFS = "/data/adb/ksu/bin/susfs";
  var PERSIST = "/data/adb/krisusfs";
  var PROBE = "/data/adb/modules/krisusfs/diagnostics/vfs_probe.sh";
  var lastVfs = "";
  var $ = function (id) { return document.getElementById(id); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  function sh(cmd) { return exec(cmd).then(function (r) { return r || { code: 1, stdout: "", stderr: "" }; }); }
  function out(cmd) { return sh(cmd).then(function (r) { return (r.stdout || "").trim(); }); }

  // Fit the brand title to the room beside it. The name and the sub-line are measured and sized
  // INDEPENDENTLY against the same slot (actions cluster → brand-text left), so a short name does
  // not leave the longer sub-line ("ВСЕВИДЯЩИЙ СТРАЖ") spilling under the controls. Both always fit:
  // large on a wide screen (Pixel Fold / tablet), the whole text on a narrow phone. Shared pattern.
  function _brandPerPx(el, text) {
    var cs = window.getComputedStyle(el);
    var p = document.createElement("span");
    p.style.cssText = "position:absolute;left:-9999px;top:-9999px;white-space:nowrap;visibility:hidden;" +
      "font-size:100px;font-weight:" + cs.fontWeight + ";letter-spacing:" + (parseFloat(cs.letterSpacing) / parseFloat(cs.fontSize) || 0) + "em" +
      ";text-transform:" + cs.textTransform + ";font-family:" + cs.fontFamily;
    p.textContent = text || "";
    document.body.appendChild(p);
    var w = p.getBoundingClientRect().width / 100;
    document.body.removeChild(p);
    return w;
  }
  function fitBrand() {
    var n = document.querySelector(".brand-name");
    var bt = document.querySelector(".brand-text");
    var ha = document.querySelector(".header-actions");
    if (!n || !bt || !ha) return;
    var avail = ha.getBoundingClientRect().left - bt.getBoundingClientRect().left - 10;
    if (avail < 24) return;
    var pName = _brandPerPx(n, n.textContent);
    if (!pName) return;
    var size = Math.floor(avail / pName);
    // Cap tighter than the slot would allow: a short brand ("KRISUSFS") otherwise balloons to
    // fill the slot and dwarfs the longer family names. 17 keeps it in step with KRINTEGRITY.
    if (size < 11) size = 11; else if (size > 17) size = 17;
    n.style.fontSize = size + "px";
    var sub = document.querySelector(".brand-sub");
    if (sub) {
      var ss = Math.round(size * 0.56);
      var pSub = sub.textContent && sub.textContent.trim() ? _brandPerPx(sub, sub.textContent) : 0;
      if (pSub) { var fit = Math.floor(avail / pSub * 2) / 2; if (fit < ss) ss = fit; }   // never spill past the slot
      sub.style.whiteSpace = ss < 7.5 ? "normal" : "";   // too long for one legible line: two lines
      if (ss < 7.5) ss = 7.5;
      sub.style.fontSize = ss + "px";
    }
  }
  // A wrapped line keeps the full width of its box: shrink it to the text, so eye and motto stand in the middle.
  function fitCreed() {
    var c = document.querySelector(".creed-text"), r = document.createRange();
    c.style.width = ""; r.selectNodeContents(c);
    var box = c.getBoundingClientRect().width;
    if (box) c.style.width = Math.ceil(parseFloat(getComputedStyle(c).width) * r.getBoundingClientRect().width / box) + 1 + "px";
  }

  // ---------------- i18n ----------------
  var LANGS = {
    ru: "Русский", en: "English", uk: "Українська", de: "Deutsch", es: "Español",
    fr: "Français", it: "Italiano", pt: "Português", tr: "Türkçe", id: "Indonesia",
    vi: "Tiếng Việt", ja: "日本語", ko: "한국어", "zh-Hans": "简体中文", "zh-Hant": "繁體中文"
  };
  var I = {
    ru: {
      brand_sub: "Всевидящий страж", motto: "Око Великого Архитектора бдит — KriSUSFS наблюдает", loading: "Чтение состояния…",
      v_active: "ЗАЩИТА АКТИВНА", v_partial: "ЧАСТИЧНО", v_off: "НЕ РАБОТАЕТ",
      d_active: "SUSFS подключён, ядро скрыто", d_partial: "SUSFS отвечает, но не все фичи включены",
      d_off: "Ядро без поддержки SUSFS или модуль не активен",
      c_state: "Состояние", k_susfs: "SUSFS", k_variant: "Вариант", k_features: "Фичи ядра", feat_sub: "Включённые функции SUSFS в ядре",
      k_kernel: "Ядро", k_uname: "uname", k_boot: "Verified boot", k_marker: "Маркер ..5.u.S",
      c_core: "Основное скрытие", c_props: "Загрузчик и свойства", c_adv: "Расширенное",
      c_lists: "Свои пути", c_about: "О модуле",
      f_uname_r: "uname kernel release", f_uname_v: "uname kernel version",
      b_save_uname: "Сохранить uname", b_save_lists: "Сохранить списки", b_log: "Показать лог",
      a_theme: "Тема", a_dark: "Тёмная", a_light: "Светлая", a_glass: "Liquid Glass", a_lang: "Язык", a_reload: "Обновить",
      m_live: "Сразу", m_boot: "После перезагрузки", applied: "Сохранено и применено", pend: "Ждут перезагрузки:",
      lists_note: "По одному пути в строке. Строки с # игнорируются.",
      n_umount: "Действует только на приложения, у которых в root-менеджере включено «Размонтировать модули», и на изолированные процессы.",
      f_uid: "UID root-утилит: пакеты", n_uid: "По одному пакету в строке, в дополнение к встроенному списку. Работает вместе с «Скрыть UID root-утилит»: прячет от getpriority, но не сам пакет.",
      f_keep: "Оставить видимыми", n_keep: "Исключения из автоматического скрытия в /data/local/tmp и на /sdcard: полный путь, можно * и ?. Всё, что здесь указано, увидят и детекторы.",
      w_keep: "Слишком широкий шаблон: /* в конце отключает скрытие всей папки, а одиночная * не действует.",
      tab_status: "Статус", tab_settings: "Защита", tab_lists: "Списки", tab_diag: "Проверка",
      c_diag: "Диагностика",
      diag_desc: "Проверка VFS-метаданных только на чтение: ищет рассинхрон st_dev, overlay-бэкенды и UID-разрывы, которыми детекторы ловят mount'ы. Ничего не меняет.",
      diag_run: "Запустить проверку", diag_copy: "Копировать", diag_save: "В Download",
      diag_s1: "Закладываю первый камень: файлы модулей", diag_s2: "Сверяю уровнем: соседи по каталогу",
      diag_s3: "Отмеряю циркулем: точки монтирования", diag_s4: "Смотрю чужими глазами: обычный пользователь",
      diag_s5: "Проверяю наугольником: привязки ASB", diag_s6: "Считаю братьев ложи: процессы и пакеты",
      diag_s7: "Ставлю печать: SELinux и маунты root", diag_done: "Око открыто", diag_sec: "с",
      diag_sum_ok: "Внимания ничего не требует.", diag_sum_warn: "Стоит внимания:", diag_sum_fine: "уже выровнено:",
      diag_slow: "Проверка не завершилась за две минуты. Ниже то, что успела собрать.", diag_copied: "Скопировано",
      diag_saved: "Отчёт сохранён:", diag_missing: "Скрипт проверки не найден в модуле.",
      diag_nobridge: "Нет root-моста: открой WebUI в root-менеджере.", diag_empty: "Пустой вывод.",
      marker_clean: "чисто", marker_leak: "утечка", saved: "Сохранено",
      reboot_apply: "Сохранено — применится после перезагрузки", err: "Ошибка",
      defer: "спуфинг свойств отдан KRINTEGRITY",
      owned: "задаётся в модуле",
      t_su_compat: "SU-совместимость", s_su_compat: "userspace su (ksud feature)",
      t_kernel_umount: "Kernel umount", s_kernel_umount: "скрытие маунтов модулей ядром",
      t_selinux_hide: "Скрытие SELinux", s_selinux_hide: "прятать правки KernelSU в политике",
      t_hide_sus_mounts: "Скрыть sus-маунты", s_hide_sus_mounts: "для процессов без root",
      t_avc_log_spoof: "Спуф AVC-логов", s_avc_log_spoof: "прячет домен 'su' от перечисления",
      t_spoof_uname: "Спуф uname", s_spoof_uname: "подмена kernel release/version",
      t_hide_ksu_dirs: "Чистить следы KSU", s_hide_ksu_dirs: "папки менеджера + ..5.u.S на /sdcard",
      t_hide_adb_socket: "Скрыть adb-сокет", s_hide_adb_socket: "/dev/socket/adbd",
      t_hide_tmp: "Скрыть /data/local/tmp", s_hide_tmp: "содержимое временной папки",
      t_stock_tmp: "Стоковый /data/local/tmp", s_stock_tmp: "inode, владелец и права как с завода",
      t_hide_tool_traces: "Скрыть следы root-утилит", s_hide_tool_traces: "Stryker, NoActive, Freezer и другие в /data",
      t_hide_tool_uids: "Скрыть UID root-утилит", s_hide_tool_uids: "запущенный менеджер или утилита не отвечает на getpriority",
      t_hide_sdcard: "Скрыть /sdcard/Android", s_hide_sdcard: "нестандартные папки",
      t_hide_data_adb: "Скрыть /data/adb", s_hide_data_adb: "главный след рута для приложений",
      t_hide_zygisk_maps: "Скрыть zygisk-карты", s_hide_zygisk_maps: ".so модулей в /proc/self/maps",
      t_hide_dex_maps: "Скрыть dex/odex-карты", s_hide_dex_maps: "dex/oat/vdex/art модулей в /proc/self/maps (нужен add_sus_map)",
      t_hide_module_mounts: "Скрыть маунты модулей", s_hide_module_mounts: "sus_mount, без размонтирования (нужен add_sus_mount)",
      t_hide_oplusex_overlays: "Скрыть oplusex-оверлеи", s_hide_oplusex_overlays: "штатный OnePlus false-positive; на new-ABI не прячется, лучше не трогать",
      t_hide_overlay_idmap: "Скрыть idmap-оверлея", s_hide_overlay_idmap: "косметика Native Detector «injection» (нужен add_sus_map)",
      t_spoof_props: "Спуф свойств", s_spoof_props: "verified boot, ro.debuggable и др.",
      t_spoof_patch_os: "Патч системы", s_spoof_patch_os: "ro.build.version.security_patch",
      t_spoof_patch_vendor: "Патч вендора", s_spoof_patch_vendor: "ro.vendor.build.security_patch",
      t_custom_uname: "Свой uname", s_custom_uname: "использовать значения ниже",
      t_uid_filter: "UID-фильтр", s_uid_filter: "приоритетный фильтр для всех приложений",
      t_disable_child_restrict: "Снять лимит процессов", s_disable_child_restrict: "phantom process monitor",
      t_hide_oem_unlock: "Скрыть OEM-unlock", s_hide_oem_unlock: "состояние разблокировки",
      t_shrink_log: "Сжать logcat", s_shrink_log: "буфер 256K",
      t_debug_log: "Отладочный лог", s_debug_log: "susfs enable_log + logs.txt",
      t_hide_recovery: "Скрыть следы рекавери", s_hide_recovery: "папки TWRP / OrangeFox на /sdcard", t_hide_rom_traces: "Скрыть следы кастомной ROM", s_hide_rom_traces: "addon.d и init-скрипты lineage", t_hide_module_loops: "Скрыть loop модулей", s_hide_module_loops: "/proc/fs/*/loop образа модулей", t_spoof_cmdline: "Спуф bootconfig", s_spoof_cmdline: "verifiedbootstate и device_state в /proc"
    },
    en: {
      brand_sub: "All-Seeing Ward", motto: "The Great Architect's Eye is vigilant — KriSUSFS watches", loading: "Reading state…",
      v_active: "WARD ACTIVE", v_partial: "PARTIAL", v_off: "NOT WORKING",
      d_active: "SUSFS attached, kernel hidden", d_partial: "SUSFS responds but not all features are on",
      d_off: "Kernel lacks SUSFS or the module is inactive",
      c_state: "State", k_susfs: "SUSFS", k_variant: "Variant", k_features: "Kernel features", feat_sub: "Enabled SUSFS features in the kernel",
      k_kernel: "Kernel", k_uname: "uname", k_boot: "Verified boot", k_marker: "..5.u.S marker",
      c_core: "Core hiding", c_props: "Bootloader & properties", c_adv: "Advanced",
      c_lists: "Custom paths", c_about: "About",
      f_uname_r: "uname kernel release", f_uname_v: "uname kernel version",
      b_save_uname: "Save uname", b_save_lists: "Save lists", b_log: "Show log",
      a_theme: "Theme", a_dark: "Dark", a_light: "Light", a_glass: "Liquid Glass", a_lang: "Language", a_reload: "Reload",
      m_live: "At once", m_boot: "After a reboot", applied: "Saved and applied", pend: "Waiting for a reboot:",
      lists_note: "One path per line. Lines starting with # are ignored.",
      n_umount: "Acts only on apps with “Umount modules” on in the root manager, and on isolated processes.",
      f_uid: "Root-tool UIDs: packages", n_uid: "One package per line, in addition to the built-in list. Works with “Hide root-tool UIDs” on: hides from getpriority, not the package itself.",
      f_keep: "Keep visible", n_keep: "Exceptions from the automatic hiding in /data/local/tmp and on /sdcard: full path, * and ? allowed. Detectors will see everything listed here too.",
      w_keep: "Pattern too broad: /* at the end switches off hiding for the whole folder, and a lone * has no effect.",
      tab_status: "Status", tab_settings: "Ward", tab_lists: "Lists", tab_diag: "Check",
      c_diag: "Diagnostics",
      diag_desc: "Read-only VFS-metadata probe: looks for st_dev mismatches, overlay backends and UID gaps that detectors use to catch mounts. It changes nothing.",
      diag_run: "Run check", diag_copy: "Copy", diag_save: "To Download",
      diag_s1: "Laying the first stone: module files", diag_s2: "Checking with the level: folder neighbours",
      diag_s3: "Measuring with the compasses: mounts", diag_s4: "Looking through other eyes: an ordinary user",
      diag_s5: "Testing with the square: ASB binds", diag_s6: "Counting the brethren: processes and packages",
      diag_s7: "Setting the seal: SELinux and root mounts", diag_done: "The Eye is open", diag_sec: "s",
      diag_sum_ok: "Nothing needs attention.", diag_sum_warn: "Worth attention:", diag_sum_fine: "already aligned:",
      diag_slow: "The probe did not finish in two minutes. Below is what it has collected.", diag_copied: "Copied",
      diag_saved: "Report saved:", diag_missing: "Probe script not found in the module.",
      diag_nobridge: "No root bridge: open the WebUI in a root manager.", diag_empty: "Empty output.",
      marker_clean: "clean", marker_leak: "leak", saved: "Saved",
      reboot_apply: "Saved — applies after reboot", err: "Error",
      defer: "property spoofing delegated to KRINTEGRITY",
      owned: "set in the module",
      t_su_compat: "SU compatibility", s_su_compat: "userspace su (ksud feature)",
      t_kernel_umount: "Kernel umount", s_kernel_umount: "kernel hides module mounts",
      t_selinux_hide: "Hide SELinux", s_selinux_hide: "mask KernelSU policy edits",
      t_hide_sus_mounts: "Hide sus mounts", s_hide_sus_mounts: "from non-root processes",
      t_avc_log_spoof: "Spoof AVC log", s_avc_log_spoof: "hides the 'su' domain from enumeration",
      t_spoof_uname: "Spoof uname", s_spoof_uname: "fake kernel release/version",
      t_hide_ksu_dirs: "Scrub KSU traces", s_hide_ksu_dirs: "manager dirs + ..5.u.S on /sdcard",
      t_hide_adb_socket: "Hide adb socket", s_hide_adb_socket: "/dev/socket/adbd",
      t_hide_tmp: "Hide /data/local/tmp", s_hide_tmp: "temp folder contents",
      t_stock_tmp: "Stock /data/local/tmp", s_stock_tmp: "inode, owner and mode as from the factory",
      t_hide_tool_traces: "Hide root-tool traces", s_hide_tool_traces: "Stryker, NoActive, Freezer and others in /data",
      t_hide_tool_uids: "Hide root-tool UIDs", s_hide_tool_uids: "a running manager or tool does not answer getpriority",
      t_hide_sdcard: "Hide /sdcard/Android", s_hide_sdcard: "non-standard folders",
      t_hide_data_adb: "Hide /data/adb", s_hide_data_adb: "the #1 app-visible root tell",
      t_hide_zygisk_maps: "Hide zygisk maps", s_hide_zygisk_maps: "module .so in /proc/self/maps",
      t_hide_dex_maps: "Hide dex/odex maps", s_hide_dex_maps: "module dex/oat/vdex/art in /proc/self/maps (needs add_sus_map)",
      t_hide_module_mounts: "Hide module mounts", s_hide_module_mounts: "sus_mount, no unmounting (needs add_sus_mount)",
      t_hide_oplusex_overlays: "Hide oplusex overlays", s_hide_oplusex_overlays: "stock OnePlus false positive; no-op on new-ABI, best left off",
      t_hide_overlay_idmap: "Hide overlay idmap", s_hide_overlay_idmap: "Native Detector injection cosmetic (needs add_sus_map)",
      t_spoof_props: "Spoof properties", s_spoof_props: "verified boot, ro.debuggable…",
      t_spoof_patch_os: "System patch", s_spoof_patch_os: "ro.build.version.security_patch",
      t_spoof_patch_vendor: "Vendor patch", s_spoof_patch_vendor: "ro.vendor.build.security_patch",
      t_custom_uname: "Custom uname", s_custom_uname: "use the values below",
      t_uid_filter: "UID filter", s_uid_filter: "priority filter for all apps",
      t_disable_child_restrict: "Lift process limit", s_disable_child_restrict: "phantom process monitor",
      t_hide_oem_unlock: "Hide OEM unlock", s_hide_oem_unlock: "unlock toggle state",
      t_shrink_log: "Shrink logcat", s_shrink_log: "256K buffer",
      t_debug_log: "Debug log", s_debug_log: "susfs enable_log + logs.txt",
      t_hide_recovery: "Hide recovery traces", s_hide_recovery: "TWRP / OrangeFox folders on /sdcard", t_hide_rom_traces: "Hide custom ROM traces", s_hide_rom_traces: "addon.d and lineage init scripts", t_hide_module_loops: "Hide module loops", s_hide_module_loops: "/proc/fs/*/loop of the modules image", t_spoof_cmdline: "Spoof bootconfig", s_spoof_cmdline: "verifiedbootstate and device_state in /proc"
    },
    "uk": {"brand_sub":"Всевидющий страж","motto":"Око Великого Архітектора пильнує — KriSUSFS стежить","loading":"Читання стану…","v_active":"ЗАХИСТ АКТИВНИЙ","v_partial":"ЧАСТКОВО","v_off":"НЕ ПРАЦЮЄ","d_active":"SUSFS підключено, ядро приховано","d_partial":"SUSFS відповідає, але ввімкнено не всі функції","d_off":"Ядро без підтримки SUSFS або модуль неактивний","c_state":"Стан","k_susfs":"SUSFS","k_variant":"Варіант","k_features":"Функції ядра","k_kernel":"Ядро","k_uname":"uname","k_boot":"Verified boot","k_marker":"Маркер ..5.u.S","c_core":"Основне приховування","c_props":"Завантажувач і властивості","c_adv":"Розширене","c_lists":"Власні шляхи","c_about":"Про модуль","f_uname_r":"uname kernel release","f_uname_v":"uname kernel version","b_save_uname":"Зберегти uname","b_save_lists":"Зберегти списки","b_log":"Показати лог","a_theme":"Тема","a_dark":"Темна","a_light":"Світла","a_glass":"Liquid Glass","a_lang":"Мова","a_reload":"Оновити","m_live":"Одразу","m_boot":"Після перезавантаження","applied":"Збережено й застосовано","pend":"Чекають перезавантаження:","lists_note":"Один шлях на рядок. Рядки, що починаються з #, ігноруються.","tab_status":"Статус","tab_settings":"Захист","tab_lists":"Списки","marker_clean":"чисто","marker_leak":"витік","saved":"Збережено","reboot_apply":"Збережено — застосується після перезавантаження","err":"Помилка","defer":"спуфінг властивостей передано KRINTEGRITY","owned":"задається в модулі","t_su_compat":"SU-сумісність","s_su_compat":"userspace su (функція ksud)","t_kernel_umount":"Kernel umount","s_kernel_umount":"ядро приховує маунти модулів","t_selinux_hide":"Приховати SELinux","s_selinux_hide":"маскувати правки KernelSU у політиці","t_hide_sus_mounts":"Приховати sus-маунти","s_hide_sus_mounts":"для процесів без root","t_avc_log_spoof":"Спуф AVC-логів","s_avc_log_spoof":"приховує домен 'su' від перелічення","t_spoof_uname":"Спуф uname","s_spoof_uname":"підміна kernel release/version","t_hide_ksu_dirs":"Чистити сліди KSU","s_hide_ksu_dirs":"теки менеджера + ..5.u.S на /sdcard","t_hide_adb_socket":"Приховати adb-сокет","s_hide_adb_socket":"/dev/socket/adbd","t_stock_tmp":"Стоковий /data/local/tmp","s_stock_tmp":"inode, власник і права як із заводу","t_hide_tool_traces":"Приховати сліди root-утиліт","s_hide_tool_traces":"Stryker, NoActive, Freezer та інші в /data","t_hide_tmp":"Приховати /data/local/tmp","s_hide_tmp":"вміст тимчасової теки","t_hide_sdcard":"Приховати /sdcard/Android","s_hide_sdcard":"нестандартні теки","t_hide_data_adb":"Приховати /data/adb","s_hide_data_adb":"головний слід root для застосунків","t_hide_zygisk_maps":"Приховати zygisk-карти","s_hide_zygisk_maps":".so модулів у /proc/self/maps","t_hide_module_mounts":"Приховати маунти модулів","s_hide_module_mounts":"sus_mount, без розмонтування (потрібен add_sus_mount)","t_hide_oplusex_overlays":"Приховати oplusex-оверлеї","s_hide_oplusex_overlays":"косметика Native Detector (потрібен add_sus_mount)","t_spoof_props":"Спуф властивостей","s_spoof_props":"verified boot, ro.debuggable…","t_spoof_patch_os":"Патч системи","s_spoof_patch_os":"ro.build.version.security_patch","t_spoof_patch_vendor":"Патч вендора","s_spoof_patch_vendor":"ro.vendor.build.security_patch","t_custom_uname":"Власний uname","s_custom_uname":"використовувати значення нижче","t_uid_filter":"UID-фільтр","s_uid_filter":"пріоритетний фільтр для всіх застосунків","t_disable_child_restrict":"Зняти ліміт процесів","s_disable_child_restrict":"phantom process monitor","t_hide_oem_unlock":"Приховати OEM-unlock","s_hide_oem_unlock":"стан розблокування","t_shrink_log":"Стиснути logcat","s_shrink_log":"буфер 256K","t_debug_log":"Налагоджувальний лог","s_debug_log":"susfs enable_log + logs.txt","t_hide_recovery":"Приховати сліди рекавері","s_hide_recovery":"теки TWRP / OrangeFox на /sdcard","t_hide_rom_traces":"Приховати сліди кастомної ROM","s_hide_rom_traces":"addon.d та init-скрипти lineage","t_hide_module_loops":"Приховати loop модулів","s_hide_module_loops":"/proc/fs/*/loop образу модулів","t_spoof_cmdline":"Спуф bootconfig","s_spoof_cmdline":"verifiedbootstate і device_state у /proc","t_hide_tool_uids":"Приховати UID root-утиліт","s_hide_tool_uids":"запущений менеджер або утиліта не відповідає на getpriority","f_uid":"UID root-утиліт: пакети","n_uid":"По одному пакету в рядку, на додачу до вбудованого списку. Працює разом із «Приховати UID root-утиліт»: ховає від getpriority, але не сам пакет.","f_keep":"Залишити видимими","n_keep":"Винятки з автоматичного приховування в /data/local/tmp і на /sdcard: повний шлях, можна * і ?. Усе, що тут указано, побачать і детектори.","w_keep":"Занадто широкий шаблон: /* наприкінці вимикає приховування всієї теки, а одиночна * не діє.","n_umount":"Діє лише на застосунки, для яких у root-менеджері ввімкнено «Розмонтувати модулі» (Umount modules), і на ізольовані процеси."},
    "de": {"brand_sub":"Allsehende Wacht","motto":"Das Auge des Großen Architekten ist wachsam — KriSUSFS wacht","loading":"Zustand wird gelesen…","v_active":"SCHUTZ AKTIV","v_partial":"TEILWEISE","v_off":"FUNKTIONIERT NICHT","d_active":"SUSFS eingebunden, Kernel verborgen","d_partial":"SUSFS antwortet, aber nicht alle Funktionen sind aktiv","d_off":"Kernel ohne SUSFS-Unterstützung oder Modul inaktiv","c_state":"Zustand","k_susfs":"SUSFS","k_variant":"Variante","k_features":"Kernel-Funktionen","k_kernel":"Kernel","k_uname":"uname","k_boot":"Verified boot","k_marker":"..5.u.S-Marker","c_core":"Grundlegendes Verbergen","c_props":"Bootloader & Eigenschaften","c_adv":"Erweitert","c_lists":"Eigene Pfade","c_about":"Über das Modul","f_uname_r":"uname kernel release","f_uname_v":"uname kernel version","b_save_uname":"uname speichern","b_save_lists":"Listen speichern","b_log":"Log anzeigen","a_theme":"Design","a_dark":"Dunkel","a_light":"Hell","a_glass":"Liquid Glass","a_lang":"Sprache","a_reload":"Neu laden","m_live":"Sofort","m_boot":"Nach Neustart","applied":"Gespeichert und angewendet","pend":"Warten auf Neustart:","lists_note":"Ein Pfad pro Zeile. Zeilen mit # werden ignoriert.","tab_status":"Status","tab_settings":"Schutz","tab_lists":"Listen","marker_clean":"sauber","marker_leak":"Leck","saved":"Gespeichert","reboot_apply":"Gespeichert — wird nach Neustart wirksam","err":"Fehler","defer":"Eigenschaften-Spoofing an KRINTEGRITY delegiert","owned":"im Modul festgelegt","t_su_compat":"SU-Kompatibilität","s_su_compat":"userspace su (ksud-Funktion)","t_kernel_umount":"Kernel umount","s_kernel_umount":"Kernel verbirgt Modul-Mounts","t_selinux_hide":"SELinux verbergen","s_selinux_hide":"KernelSU-Richtlinienänderungen maskieren","t_hide_sus_mounts":"sus-Mounts verbergen","s_hide_sus_mounts":"vor Nicht-root-Prozessen","t_avc_log_spoof":"AVC-Log spoofen","s_avc_log_spoof":"verbirgt die 'su'-Domain vor der Auflistung","t_spoof_uname":"uname spoofen","s_spoof_uname":"kernel release/version fälschen","t_hide_ksu_dirs":"KSU-Spuren tilgen","s_hide_ksu_dirs":"Manager-Verzeichnisse + ..5.u.S auf /sdcard","t_hide_adb_socket":"adb-Socket verbergen","s_hide_adb_socket":"/dev/socket/adbd","t_stock_tmp":"/data/local/tmp wie ab Werk","s_stock_tmp":"Inode, Besitzer und Rechte wie original","t_hide_tool_traces":"Spuren von Root-Tools verbergen","s_hide_tool_traces":"Stryker, NoActive, Freezer u. a. in /data","t_hide_tmp":"/data/local/tmp verbergen","s_hide_tmp":"Inhalt des Temp-Ordners","t_hide_sdcard":"/sdcard/Android verbergen","s_hide_sdcard":"Nicht-Standard-Ordner","t_hide_data_adb":"/data/adb verbergen","s_hide_data_adb":"auffälligste root-Spur für Apps","t_hide_zygisk_maps":"zygisk-Maps verbergen","s_hide_zygisk_maps":"Modul-.so in /proc/self/maps","t_hide_module_mounts":"Modul-Mounts verbergen","s_hide_module_mounts":"sus_mount, kein Aushängen (benötigt add_sus_mount)","t_hide_oplusex_overlays":"oplusex-Overlays verbergen","s_hide_oplusex_overlays":"Kosmetik für Native Detector (benötigt add_sus_mount)","t_spoof_props":"Eigenschaften spoofen","s_spoof_props":"verified boot, ro.debuggable…","t_spoof_patch_os":"System-Patch","s_spoof_patch_os":"ro.build.version.security_patch","t_spoof_patch_vendor":"Vendor-Patch","s_spoof_patch_vendor":"ro.vendor.build.security_patch","t_custom_uname":"Eigener uname","s_custom_uname":"Werte unten verwenden","t_uid_filter":"UID-Filter","s_uid_filter":"Prioritätsfilter für alle Apps","t_disable_child_restrict":"Prozesslimit aufheben","s_disable_child_restrict":"phantom process monitor","t_hide_oem_unlock":"OEM-unlock verbergen","s_hide_oem_unlock":"Status der Entsperrung","t_shrink_log":"logcat verkleinern","s_shrink_log":"256K-Puffer","t_debug_log":"Debug-Log","s_debug_log":"susfs enable_log + logs.txt","t_hide_recovery":"Recovery-Spuren verbergen","s_hide_recovery":"TWRP-/OrangeFox-Ordner auf /sdcard","t_hide_rom_traces":"Custom-ROM-Spuren verbergen","s_hide_rom_traces":"addon.d und lineage-Init-Skripte","t_hide_module_loops":"Modul-Loops verbergen","s_hide_module_loops":"/proc/fs/*/loop des Modul-Images","t_spoof_cmdline":"bootconfig spoofen","s_spoof_cmdline":"verifiedbootstate und device_state in /proc","t_hide_tool_uids":"UIDs von Root-Tools verbergen","s_hide_tool_uids":"laufende Manager und Tools antworten nicht auf getpriority","f_uid":"UIDs von Root-Tools: Pakete","n_uid":"Ein Paket pro Zeile, zusätzlich zur eingebauten Liste. Wirkt zusammen mit „UIDs von Root-Tools verbergen“: verbirgt vor getpriority, nicht das Paket selbst.","f_keep":"Sichtbar lassen","n_keep":"Ausnahmen vom automatischen Verbergen in /data/local/tmp und auf /sdcard: voller Pfad, * und ? erlaubt. Alles hier Genannte sehen auch Detektoren.","w_keep":"Muster zu weit: /* am Ende schaltet das Verbergen des ganzen Ordners ab, ein einzelnes * wirkt nicht.","n_umount":"Gilt nur für Apps, bei denen im Root-Manager „Umount modules“ aktiv ist, und für isolierte Prozesse."},
    "es": {"brand_sub":"Guardián que todo lo ve","motto":"El Ojo del Gran Arquitecto vigila — KriSUSFS observa","loading":"Leyendo estado…","v_active":"GUARDIÁN ACTIVO","v_partial":"PARCIAL","v_off":"NO FUNCIONA","d_active":"SUSFS conectado, núcleo oculto","d_partial":"SUSFS responde, pero no todas las funciones están activas","d_off":"El núcleo no tiene SUSFS o el módulo está inactivo","c_state":"Estado","k_susfs":"SUSFS","k_variant":"Variante","k_features":"Funciones del núcleo","k_kernel":"Núcleo","k_uname":"uname","k_boot":"Verified boot","k_marker":"Marcador ..5.u.S","c_core":"Ocultación principal","c_props":"Bootloader y propiedades","c_adv":"Avanzado","c_lists":"Rutas personalizadas","c_about":"Acerca de","f_uname_r":"uname kernel release","f_uname_v":"uname kernel version","b_save_uname":"Guardar uname","b_save_lists":"Guardar listas","b_log":"Mostrar registro","a_theme":"Tema","a_dark":"Oscuro","a_light":"Claro","a_glass":"Liquid Glass","a_lang":"Idioma","a_reload":"Actualizar","m_live":"Al instante","m_boot":"Tras reiniciar","applied":"Guardado y aplicado","pend":"Pendientes de reinicio:","lists_note":"Una ruta por línea. Las líneas que empiezan con # se ignoran.","tab_status":"Estado","tab_settings":"Guardián","tab_lists":"Listas","marker_clean":"limpio","marker_leak":"fuga","saved":"Guardado","reboot_apply":"Guardado — se aplica tras reiniciar","err":"Error","defer":"falsificación de propiedades delegada a KRINTEGRITY","owned":"definido en el módulo","t_su_compat":"Compatibilidad SU","s_su_compat":"su en espacio de usuario (función de ksud)","t_kernel_umount":"umount del núcleo","s_kernel_umount":"el núcleo oculta los montajes de módulos","t_selinux_hide":"Ocultar SELinux","s_selinux_hide":"enmascara las modificaciones de política de KernelSU","t_hide_sus_mounts":"Ocultar montajes sus","s_hide_sus_mounts":"para procesos sin root","t_avc_log_spoof":"Falsificar registro AVC","s_avc_log_spoof":"oculta el dominio 'su' de la enumeración","t_spoof_uname":"Falsificar uname","s_spoof_uname":"falsifica kernel release/version","t_hide_ksu_dirs":"Limpiar rastros de KSU","s_hide_ksu_dirs":"carpetas del gestor + ..5.u.S en /sdcard","t_hide_adb_socket":"Ocultar socket adb","s_hide_adb_socket":"/dev/socket/adbd","t_stock_tmp":"/data/local/tmp de fábrica","s_stock_tmp":"inode, propietario y permisos originales","t_hide_tool_traces":"Ocultar rastros de herramientas root","s_hide_tool_traces":"Stryker, NoActive, Freezer y otros en /data","t_hide_tmp":"Ocultar /data/local/tmp","s_hide_tmp":"contenido de la carpeta temporal","t_hide_sdcard":"Ocultar /sdcard/Android","s_hide_sdcard":"carpetas no estándar","t_hide_data_adb":"Ocultar /data/adb","s_hide_data_adb":"el principal indicio de root visible para las apps","t_hide_zygisk_maps":"Ocultar mapas de zygisk","s_hide_zygisk_maps":".so de módulos en /proc/self/maps","t_hide_module_mounts":"Ocultar montajes de módulos","s_hide_module_mounts":"sus_mount, sin desmontar (necesita add_sus_mount)","t_hide_oplusex_overlays":"Ocultar overlays oplusex","s_hide_oplusex_overlays":"cosmético para Native Detector (necesita add_sus_mount)","t_spoof_props":"Falsificar propiedades","s_spoof_props":"verified boot, ro.debuggable…","t_spoof_patch_os":"Parche del sistema","s_spoof_patch_os":"ro.build.version.security_patch","t_spoof_patch_vendor":"Parche del proveedor","s_spoof_patch_vendor":"ro.vendor.build.security_patch","t_custom_uname":"uname personalizado","s_custom_uname":"usar los valores de abajo","t_uid_filter":"Filtro UID","s_uid_filter":"filtro prioritario para todas las apps","t_disable_child_restrict":"Quitar límite de procesos","s_disable_child_restrict":"phantom process monitor","t_hide_oem_unlock":"Ocultar desbloqueo OEM","s_hide_oem_unlock":"estado del interruptor de desbloqueo","t_shrink_log":"Reducir logcat","s_shrink_log":"búfer de 256K","t_debug_log":"Registro de depuración","s_debug_log":"susfs enable_log + logs.txt","t_hide_recovery":"Ocultar rastros de recovery","s_hide_recovery":"carpetas TWRP / OrangeFox en /sdcard","t_hide_rom_traces":"Ocultar rastros de ROM personalizada","s_hide_rom_traces":"addon.d y scripts init de lineage","t_hide_module_loops":"Ocultar loops de módulos","s_hide_module_loops":"/proc/fs/*/loop de la imagen de módulos","t_spoof_cmdline":"Falsificar bootconfig","s_spoof_cmdline":"verifiedbootstate y device_state en /proc","t_hide_tool_uids":"Ocultar UID de herramientas root","s_hide_tool_uids":"un gestor o herramienta en marcha no responde a getpriority","f_uid":"UID de herramientas root: paquetes","n_uid":"Un paquete por línea, además de la lista integrada. Funciona con «Ocultar UID de herramientas root»: oculta ante getpriority, no el paquete.","f_keep":"Dejar visibles","n_keep":"Excepciones del ocultamiento automático en /data/local/tmp y /sdcard: ruta completa, se admiten * y ?. Los detectores también verán lo que se indique aquí.","w_keep":"Patrón demasiado amplio: /* al final desactiva el ocultamiento de toda la carpeta, y un * solo no tiene efecto.","n_umount":"Solo actúa sobre apps con «Umount modules» activado en el gestor root y sobre procesos aislados."},
    "fr": {"brand_sub":"Gardien qui voit tout","motto":"L’Œil du Grand Architecte veille — KriSUSFS observe","loading":"Lecture de l'état…","v_active":"GARDIEN ACTIF","v_partial":"PARTIEL","v_off":"NE FONCTIONNE PAS","d_active":"SUSFS connecté, noyau caché","d_partial":"SUSFS répond mais toutes les fonctions ne sont pas activées","d_off":"Le noyau n'a pas SUSFS ou le module est inactif","c_state":"État","k_susfs":"SUSFS","k_variant":"Variante","k_features":"Fonctions du noyau","k_kernel":"Noyau","k_uname":"uname","k_boot":"Verified boot","k_marker":"Marqueur ..5.u.S","c_core":"Masquage principal","c_props":"Bootloader et propriétés","c_adv":"Avancé","c_lists":"Chemins personnalisés","c_about":"À propos","f_uname_r":"uname kernel release","f_uname_v":"uname kernel version","b_save_uname":"Enregistrer uname","b_save_lists":"Enregistrer les listes","b_log":"Afficher le journal","a_theme":"Thème","a_dark":"Sombre","a_light":"Clair","a_glass":"Liquid Glass","a_lang":"Langue","a_reload":"Actualiser","m_live":"Immédiat","m_boot":"Après redémarrage","applied":"Enregistré et appliqué","pend":"En attente de redémarrage :","lists_note":"Un chemin par ligne. Les lignes commençant par # sont ignorées.","tab_status":"État","tab_settings":"Gardien","tab_lists":"Listes","marker_clean":"propre","marker_leak":"fuite","saved":"Enregistré","reboot_apply":"Enregistré — s'applique après redémarrage","err":"Erreur","defer":"falsification des propriétés déléguée à KRINTEGRITY","owned":"défini dans le module","t_su_compat":"Compatibilité SU","s_su_compat":"su en espace utilisateur (fonctionnalité de ksud)","t_kernel_umount":"umount du noyau","s_kernel_umount":"le noyau masque les montages de modules","t_selinux_hide":"Masquer SELinux","s_selinux_hide":"masque les modifications de politique KernelSU","t_hide_sus_mounts":"Masquer les montages sus","s_hide_sus_mounts":"pour les processus sans root","t_avc_log_spoof":"Falsifier le journal AVC","s_avc_log_spoof":"masque le domaine 'su' de l'énumération","t_spoof_uname":"Falsifier uname","s_spoof_uname":"falsifie kernel release/version","t_hide_ksu_dirs":"Nettoyer les traces KSU","s_hide_ksu_dirs":"dossiers du gestionnaire + ..5.u.S sur /sdcard","t_hide_adb_socket":"Masquer le socket adb","s_hide_adb_socket":"/dev/socket/adbd","t_stock_tmp":"/data/local/tmp d’origine","s_stock_tmp":"inode, propriétaire et droits d’usine","t_hide_tool_traces":"Masquer les traces d’outils root","s_hide_tool_traces":"Stryker, NoActive, Freezer et autres dans /data","t_hide_tmp":"Masquer /data/local/tmp","s_hide_tmp":"contenu du dossier temporaire","t_hide_sdcard":"Masquer /sdcard/Android","s_hide_sdcard":"dossiers non standard","t_hide_data_adb":"Masquer /data/adb","s_hide_data_adb":"le principal indice de root visible par les applis","t_hide_zygisk_maps":"Masquer les maps de zygisk","s_hide_zygisk_maps":".so des modules dans /proc/self/maps","t_hide_module_mounts":"Masquer les montages de modules","s_hide_module_mounts":"sus_mount, sans démontage (nécessite add_sus_mount)","t_hide_oplusex_overlays":"Masquer les overlays oplusex","s_hide_oplusex_overlays":"cosmétique pour Native Detector (nécessite add_sus_mount)","t_spoof_props":"Falsifier les propriétés","s_spoof_props":"verified boot, ro.debuggable…","t_spoof_patch_os":"Correctif système","s_spoof_patch_os":"ro.build.version.security_patch","t_spoof_patch_vendor":"Correctif fournisseur","s_spoof_patch_vendor":"ro.vendor.build.security_patch","t_custom_uname":"uname personnalisé","s_custom_uname":"utiliser les valeurs ci-dessous","t_uid_filter":"Filtre UID","s_uid_filter":"filtre prioritaire pour toutes les applis","t_disable_child_restrict":"Lever la limite de processus","s_disable_child_restrict":"phantom process monitor","t_hide_oem_unlock":"Masquer le déverrouillage OEM","s_hide_oem_unlock":"état de l'interrupteur de déverrouillage","t_shrink_log":"Réduire logcat","s_shrink_log":"tampon de 256K","t_debug_log":"Journal de débogage","s_debug_log":"susfs enable_log + logs.txt","t_hide_recovery":"Masquer les traces de recovery","s_hide_recovery":"dossiers TWRP / OrangeFox sur /sdcard","t_hide_rom_traces":"Masquer les traces de ROM custom","s_hide_rom_traces":"addon.d et scripts init lineage","t_hide_module_loops":"Masquer les loops des modules","s_hide_module_loops":"/proc/fs/*/loop de l'image des modules","t_spoof_cmdline":"Usurper bootconfig","s_spoof_cmdline":"verifiedbootstate et device_state dans /proc","t_hide_tool_uids":"Masquer les UID des outils root","s_hide_tool_uids":"un gestionnaire ou outil actif ne répond pas à getpriority","f_uid":"UID des outils root : paquets","n_uid":"Un paquet par ligne, en plus de la liste intégrée. Agit avec « Masquer les UID des outils root » : masque pour getpriority, pas le paquet lui-même.","f_keep":"Laisser visibles","n_keep":"Exceptions au masquage automatique dans /data/local/tmp et sur /sdcard : chemin complet, * et ? admis. Les détecteurs verront aussi tout ce qui figure ici.","w_keep":"Motif trop large : /* à la fin désactive le masquage de tout le dossier, et un * seul est sans effet.","n_umount":"N’agit que sur les applis pour lesquelles « Umount modules » est activé dans le gestionnaire root, et sur les processus isolés."},
    "it": {"brand_sub":"Guardia Onniveggente","motto":"L’Occhio del Grande Architetto veglia — KriSUSFS osserva","loading":"Lettura dello stato…","v_active":"GUARDIA ATTIVA","v_partial":"PARZIALE","v_off":"NON FUNZIONA","d_active":"SUSFS collegato, kernel nascosto","d_partial":"SUSFS risponde ma non tutte le funzioni sono attive","d_off":"Il kernel non supporta SUSFS o il modulo è inattivo","c_state":"Stato","k_susfs":"SUSFS","k_variant":"Variante","k_features":"Funzioni del kernel","k_kernel":"Kernel","k_uname":"uname","k_boot":"Verified boot","k_marker":"Marcatore ..5.u.S","c_core":"Occultamento di base","c_props":"Bootloader e proprietà","c_adv":"Avanzate","c_lists":"Percorsi personalizzati","c_about":"Informazioni","f_uname_r":"uname kernel release","f_uname_v":"uname kernel version","b_save_uname":"Salva uname","b_save_lists":"Salva elenchi","b_log":"Mostra log","a_theme":"Tema","a_dark":"Scuro","a_light":"Chiaro","a_glass":"Liquid Glass","a_lang":"Lingua","a_reload":"Aggiorna","m_live":"Subito","m_boot":"Dopo il riavvio","applied":"Salvato e applicato","pend":"In attesa di riavvio:","lists_note":"Un percorso per riga. Le righe che iniziano con # vengono ignorate.","tab_status":"Stato","tab_settings":"Guardia","tab_lists":"Elenchi","marker_clean":"pulito","marker_leak":"falla","saved":"Salvato","reboot_apply":"Salvato — attivo dopo il riavvio","err":"Errore","defer":"spoofing delle proprietà delegato a KRINTEGRITY","owned":"impostato nel modulo","t_su_compat":"Compatibilità SU","s_su_compat":"su userspace (funzione ksud)","t_kernel_umount":"Umount del kernel","s_kernel_umount":"il kernel nasconde i mount dei moduli","t_selinux_hide":"Nascondi SELinux","s_selinux_hide":"maschera le modifiche alle policy di KernelSU","t_hide_sus_mounts":"Nascondi mount sus","s_hide_sus_mounts":"dai processi senza root","t_avc_log_spoof":"Spoof log AVC","s_avc_log_spoof":"nasconde il dominio 'su' dall'enumerazione","t_spoof_uname":"Spoof uname","s_spoof_uname":"falsifica kernel release/version","t_hide_ksu_dirs":"Cancella tracce KSU","s_hide_ksu_dirs":"cartelle del manager + ..5.u.S su /sdcard","t_hide_adb_socket":"Nascondi socket adb","s_hide_adb_socket":"/dev/socket/adbd","t_stock_tmp":"/data/local/tmp originale","s_stock_tmp":"inode, proprietario e permessi di fabbrica","t_hide_tool_traces":"Nascondi tracce di strumenti root","s_hide_tool_traces":"Stryker, NoActive, Freezer e altri in /data","t_hide_tmp":"Nascondi /data/local/tmp","s_hide_tmp":"contenuto della cartella temporanea","t_hide_sdcard":"Nascondi /sdcard/Android","s_hide_sdcard":"cartelle non standard","t_hide_data_adb":"Nascondi /data/adb","s_hide_data_adb":"la spia di root n.1 visibile alle app","t_hide_zygisk_maps":"Nascondi mappe zygisk","s_hide_zygisk_maps":"le .so dei moduli in /proc/self/maps","t_hide_module_mounts":"Nascondi mount dei moduli","s_hide_module_mounts":"sus_mount, senza smontaggio (richiede add_sus_mount)","t_hide_oplusex_overlays":"Nascondi overlay oplusex","s_hide_oplusex_overlays":"cosmetico per Native Detector (richiede add_sus_mount)","t_spoof_props":"Spoof proprietà","s_spoof_props":"verified boot, ro.debuggable…","t_spoof_patch_os":"Patch di sistema","s_spoof_patch_os":"ro.build.version.security_patch","t_spoof_patch_vendor":"Patch del vendor","s_spoof_patch_vendor":"ro.vendor.build.security_patch","t_custom_uname":"uname personalizzato","s_custom_uname":"usa i valori sottostanti","t_uid_filter":"Filtro UID","s_uid_filter":"filtro prioritario per tutte le app","t_disable_child_restrict":"Rimuovi il limite dei processi","s_disable_child_restrict":"phantom process monitor","t_hide_oem_unlock":"Nascondi sblocco OEM","s_hide_oem_unlock":"stato dell'interruttore di sblocco","t_shrink_log":"Riduci logcat","s_shrink_log":"buffer da 256K","t_debug_log":"Log di debug","s_debug_log":"susfs enable_log + logs.txt","t_hide_recovery":"Nascondi tracce della recovery","s_hide_recovery":"cartelle TWRP / OrangeFox su /sdcard","t_hide_rom_traces":"Nascondi tracce di ROM custom","s_hide_rom_traces":"addon.d e script init lineage","t_hide_module_loops":"Nascondi loop dei moduli","s_hide_module_loops":"/proc/fs/*/loop dell'immagine dei moduli","t_spoof_cmdline":"Falsifica bootconfig","s_spoof_cmdline":"verifiedbootstate e device_state in /proc","t_hide_tool_uids":"Nascondi UID degli strumenti root","s_hide_tool_uids":"un gestore o strumento attivo non risponde a getpriority","f_uid":"UID degli strumenti root: pacchetti","n_uid":"Un pacchetto per riga, oltre all’elenco integrato. Agisce con «Nascondi UID degli strumenti root»: nasconde a getpriority, non il pacchetto stesso.","f_keep":"Lascia visibili","n_keep":"Eccezioni all’occultamento automatico in /data/local/tmp e su /sdcard: percorso completo, * e ? ammessi. Anche i rilevatori vedranno ciò che è indicato qui.","w_keep":"Schema troppo ampio: /* alla fine disattiva l’occultamento dell’intera cartella, e un * da solo non ha effetto.","n_umount":"Agisce solo sulle app con «Umount modules» attivo nel gestore root e sui processi isolati."},
    "pt": {"brand_sub":"Guarda Onividente","motto":"O Olho do Grande Arquiteto vigia — KriSUSFS observa","loading":"Lendo o estado…","v_active":"GUARDA ATIVA","v_partial":"PARCIAL","v_off":"NÃO FUNCIONA","d_active":"SUSFS conectado, kernel oculto","d_partial":"SUSFS responde, mas nem todos os recursos estão ativos","d_off":"O kernel não tem SUSFS ou o módulo está inativo","c_state":"Estado","k_susfs":"SUSFS","k_variant":"Variante","k_features":"Recursos do kernel","k_kernel":"Kernel","k_uname":"uname","k_boot":"Verified boot","k_marker":"Marcador ..5.u.S","c_core":"Ocultação principal","c_props":"Bootloader e propriedades","c_adv":"Avançado","c_lists":"Caminhos personalizados","c_about":"Sobre","f_uname_r":"uname kernel release","f_uname_v":"uname kernel version","b_save_uname":"Salvar uname","b_save_lists":"Salvar listas","b_log":"Mostrar log","a_theme":"Tema","a_dark":"Escuro","a_light":"Claro","a_glass":"Liquid Glass","a_lang":"Idioma","a_reload":"Atualizar","m_live":"Na hora","m_boot":"Após reiniciar","applied":"Salvo e aplicado","pend":"Aguardando reinício:","lists_note":"Um caminho por linha. Linhas começando com # são ignoradas.","tab_status":"Status","tab_settings":"Guarda","tab_lists":"Listas","marker_clean":"limpo","marker_leak":"vazamento","saved":"Salvo","reboot_apply":"Salvo — aplica após reiniciar","err":"Erro","defer":"spoofing de propriedades delegado ao KRINTEGRITY","owned":"definido no módulo","t_su_compat":"Compatibilidade SU","s_su_compat":"su em userspace (recurso do ksud)","t_kernel_umount":"Umount do kernel","s_kernel_umount":"o kernel oculta os mounts dos módulos","t_selinux_hide":"Ocultar SELinux","s_selinux_hide":"mascara as edições de política do KernelSU","t_hide_sus_mounts":"Ocultar mounts sus","s_hide_sus_mounts":"de processos sem root","t_avc_log_spoof":"Spoof do log AVC","s_avc_log_spoof":"oculta o domínio 'su' da enumeração","t_spoof_uname":"Spoof do uname","s_spoof_uname":"falsifica kernel release/version","t_hide_ksu_dirs":"Limpar rastros do KSU","s_hide_ksu_dirs":"pastas do manager + ..5.u.S em /sdcard","t_hide_adb_socket":"Ocultar socket adb","s_hide_adb_socket":"/dev/socket/adbd","t_stock_tmp":"/data/local/tmp de fábrica","s_stock_tmp":"inode, dono e permissões originais","t_hide_tool_traces":"Ocultar rastros de ferramentas root","s_hide_tool_traces":"Stryker, NoActive, Freezer e outros em /data","t_hide_tmp":"Ocultar /data/local/tmp","s_hide_tmp":"conteúdo da pasta temporária","t_hide_sdcard":"Ocultar /sdcard/Android","s_hide_sdcard":"pastas não padrão","t_hide_data_adb":"Ocultar /data/adb","s_hide_data_adb":"o sinal de root nº 1 visível aos apps","t_hide_zygisk_maps":"Ocultar mapas do zygisk","s_hide_zygisk_maps":"os .so dos módulos em /proc/self/maps","t_hide_module_mounts":"Ocultar mounts dos módulos","s_hide_module_mounts":"sus_mount, sem desmontar (requer add_sus_mount)","t_hide_oplusex_overlays":"Ocultar overlays oplusex","s_hide_oplusex_overlays":"cosmético para o Native Detector (requer add_sus_mount)","t_spoof_props":"Spoof de propriedades","s_spoof_props":"verified boot, ro.debuggable…","t_spoof_patch_os":"Patch do sistema","s_spoof_patch_os":"ro.build.version.security_patch","t_spoof_patch_vendor":"Patch do vendor","s_spoof_patch_vendor":"ro.vendor.build.security_patch","t_custom_uname":"uname personalizado","s_custom_uname":"usa os valores abaixo","t_uid_filter":"Filtro UID","s_uid_filter":"filtro prioritário para todos os apps","t_disable_child_restrict":"Remover limite de processos","s_disable_child_restrict":"phantom process monitor","t_hide_oem_unlock":"Ocultar desbloqueio OEM","s_hide_oem_unlock":"estado do interruptor de desbloqueio","t_shrink_log":"Reduzir logcat","s_shrink_log":"buffer de 256K","t_debug_log":"Log de depuração","s_debug_log":"susfs enable_log + logs.txt","t_hide_recovery":"Ocultar rastros de recovery","s_hide_recovery":"pastas TWRP / OrangeFox em /sdcard","t_hide_rom_traces":"Ocultar rastros de ROM custom","s_hide_rom_traces":"addon.d e scripts init do lineage","t_hide_module_loops":"Ocultar loops de módulos","s_hide_module_loops":"/proc/fs/*/loop da imagem de módulos","t_spoof_cmdline":"Falsificar bootconfig","s_spoof_cmdline":"verifiedbootstate e device_state em /proc","t_hide_tool_uids":"Ocultar UIDs de ferramentas root","s_hide_tool_uids":"um gerenciador ou ferramenta em execução não responde ao getpriority","f_uid":"UIDs de ferramentas root: pacotes","n_uid":"Um pacote por linha, além da lista integrada. Funciona com “Ocultar UIDs de ferramentas root”: oculta do getpriority, não o pacote em si.","f_keep":"Manter visíveis","n_keep":"Exceções à ocultação automática em /data/local/tmp e /sdcard: caminho completo, * e ? permitidos. Os detectores também verão o que estiver aqui.","w_keep":"Padrão amplo demais: /* no final desativa a ocultação da pasta inteira, e um * sozinho não tem efeito.","n_umount":"Atua apenas em apps com “Umount modules” ativado no gerenciador root e em processos isolados."},
    "tr": {"brand_sub":"Her Şeyi Gören Bekçi","motto":"Ulu Mimar’ın Gözü uyanıktır — KriSUSFS gözler","loading":"Durum okunuyor…","v_active":"KORUMA ETKİN","v_partial":"KISMİ","v_off":"ÇALIŞMIYOR","d_active":"SUSFS bağlı, çekirdek gizli","d_partial":"SUSFS yanıt veriyor ama tüm özellikler açık değil","d_off":"Çekirdekte SUSFS yok ya da modül etkin değil","c_state":"Durum","k_susfs":"SUSFS","k_variant":"Varyant","k_features":"Çekirdek özellikleri","k_kernel":"Çekirdek","k_uname":"uname","k_boot":"Verified boot","k_marker":"..5.u.S işareti","c_core":"Temel gizleme","c_props":"Önyükleyici ve özellikler","c_adv":"Gelişmiş","c_lists":"Özel yollar","c_about":"Hakkında","f_uname_r":"uname çekirdek sürümü","f_uname_v":"uname çekirdek versiyonu","b_save_uname":"uname'yi kaydet","b_save_lists":"Listeleri kaydet","b_log":"Günlüğü göster","a_theme":"Tema","a_dark":"Koyu","a_light":"Açık","a_glass":"Liquid Glass","a_lang":"Dil","a_reload":"Yenile","m_live":"Hemen","m_boot":"Yeniden başlatınca","applied":"Kaydedildi ve uygulandı","pend":"Yeniden başlatma bekleyen:","lists_note":"Her satıra bir yol. # ile başlayan satırlar yok sayılır.","tab_status":"Durum","tab_settings":"Koruma","tab_lists":"Listeler","marker_clean":"temiz","marker_leak":"sızıntı","saved":"Kaydedildi","reboot_apply":"Kaydedildi — yeniden başlatmadan sonra uygulanır","err":"Hata","defer":"özellik sahteleme KRINTEGRITY'ye devredildi","owned":"modülde ayarlı:","t_su_compat":"SU uyumluluğu","s_su_compat":"userspace su (ksud özelliği)","t_kernel_umount":"Çekirdek umount","s_kernel_umount":"çekirdek, modül mount'larını gizler","t_selinux_hide":"SELinux'u gizle","s_selinux_hide":"KernelSU politika düzenlemelerini maskeler","t_hide_sus_mounts":"sus mount'larını gizle","s_hide_sus_mounts":"root olmayan süreçlerden","t_avc_log_spoof":"Sahte AVC günlüğü","s_avc_log_spoof":"'su' domain'ini listelemeden gizler","t_spoof_uname":"Sahte uname","s_spoof_uname":"sahte çekirdek release/version","t_hide_ksu_dirs":"KSU izlerini temizle","s_hide_ksu_dirs":"yönetici dizinleri + /sdcard'daki ..5.u.S","t_hide_adb_socket":"adb soketini gizle","s_hide_adb_socket":"/dev/socket/adbd","t_stock_tmp":"Fabrika hâlinde /data/local/tmp","s_stock_tmp":"inode, sahip ve izinler orijinal gibi","t_hide_tool_traces":"Root araçlarının izlerini gizle","s_hide_tool_traces":"/data içinde Stryker, NoActive, Freezer vb.","t_hide_tmp":"/data/local/tmp'yi gizle","s_hide_tmp":"geçici klasör içeriği","t_hide_sdcard":"/sdcard/Android'i gizle","s_hide_sdcard":"standart dışı klasörler","t_hide_data_adb":"/data/adb'yi gizle","s_hide_data_adb":"uygulamalara görünen 1 numaralı root izi","t_hide_zygisk_maps":"zygisk haritalarını gizle","s_hide_zygisk_maps":"/proc/self/maps içindeki modül .so dosyaları","t_hide_module_mounts":"modül mount'larını gizle","s_hide_module_mounts":"sus_mount, unmount yok (add_sus_mount gerekir)","t_hide_oplusex_overlays":"oplusex kaplamalarını gizle","s_hide_oplusex_overlays":"Native Detector için göstermelik (add_sus_mount gerekir)","t_spoof_props":"Sahte özellikler","s_spoof_props":"verified boot, ro.debuggable…","t_spoof_patch_os":"Sistem yaması","s_spoof_patch_os":"ro.build.version.security_patch","t_spoof_patch_vendor":"Vendor yaması","s_spoof_patch_vendor":"ro.vendor.build.security_patch","t_custom_uname":"Özel uname","s_custom_uname":"aşağıdaki değerleri kullanır","t_uid_filter":"UID filtresi","s_uid_filter":"tüm uygulamalar için öncelikli filtre","t_disable_child_restrict":"Süreç sınırını kaldır","s_disable_child_restrict":"phantom process monitor","t_hide_oem_unlock":"OEM unlock'u gizle","s_hide_oem_unlock":"kilit açma anahtarının durumu","t_shrink_log":"logcat'ı küçült","s_shrink_log":"256K tampon","t_debug_log":"Hata ayıklama günlüğü","s_debug_log":"susfs enable_log + logs.txt","t_hide_recovery":"Recovery izlerini gizle","s_hide_recovery":"/sdcard üzerindeki TWRP / OrangeFox klasörleri","t_hide_rom_traces":"Özel ROM izlerini gizle","s_hide_rom_traces":"addon.d ve lineage init betikleri","t_hide_module_loops":"Modül loop'larını gizle","s_hide_module_loops":"modül imajının /proc/fs/*/loop girdileri","t_spoof_cmdline":"bootconfig sahteleme","s_spoof_cmdline":"/proc içinde verifiedbootstate ve device_state","t_hide_tool_uids":"Root araçlarının UID’lerini gizle","s_hide_tool_uids":"çalışan yönetici veya araç getpriority’ye yanıt vermez","f_uid":"Root araçlarının UID’leri: paketler","n_uid":"Yerleşik listeye ek olarak her satıra bir paket. “Root araçlarının UID’lerini gizle” ile çalışır: getpriority’den gizler, paketin kendisini değil.","f_keep":"Görünür kalsın","n_keep":"/data/local/tmp ve /sdcard içindeki otomatik gizlemenin istisnaları: tam yol, * ve ? kullanılabilir. Buradaki her şeyi dedektörler de görür.","w_keep":"Desen çok geniş: sondaki /* tüm klasörün gizlenmesini kapatır, tek başına * ise etkisizdir.","n_umount":"Yalnızca root yöneticisinde “Umount modules” açık olan uygulamalarda ve yalıtılmış süreçlerde çalışır."},
    "id": {"brand_sub":"Penjaga Yang Maha Melihat","motto":"Mata Sang Arsitek Agung berjaga — KriSUSFS mengawasi","loading":"Membaca status…","v_active":"PERLINDUNGAN AKTIF","v_partial":"SEBAGIAN","v_off":"TIDAK BERFUNGSI","d_active":"SUSFS terpasang, kernel tersembunyi","d_partial":"SUSFS merespons tetapi tidak semua fitur aktif","d_off":"Kernel tanpa dukungan SUSFS atau modul tidak aktif","c_state":"Keadaan","k_susfs":"SUSFS","k_variant":"Varian","k_features":"Fitur kernel","k_kernel":"Kernel","k_uname":"uname","k_boot":"Verified boot","k_marker":"Penanda ..5.u.S","c_core":"Penyembunyian inti","c_props":"Bootloader dan properti","c_adv":"Lanjutan","c_lists":"Jalur kustom","c_about":"Tentang","f_uname_r":"uname rilis kernel","f_uname_v":"uname versi kernel","b_save_uname":"Simpan uname","b_save_lists":"Simpan daftar","b_log":"Tampilkan log","a_theme":"Tema","a_dark":"Gelap","a_light":"Terang","a_glass":"Liquid Glass","a_lang":"Bahasa","a_reload":"Muat ulang","m_live":"Langsung","m_boot":"Setelah reboot","applied":"Tersimpan dan diterapkan","pend":"Menunggu reboot:","lists_note":"Satu jalur per baris. Baris yang diawali # diabaikan.","tab_status":"Status","tab_settings":"Perlindungan","tab_lists":"Daftar","marker_clean":"bersih","marker_leak":"bocor","saved":"Tersimpan","reboot_apply":"Tersimpan — berlaku setelah reboot","err":"Kesalahan","defer":"pemalsuan properti diserahkan ke KRINTEGRITY","owned":"diatur di modul","t_su_compat":"Kompatibilitas SU","s_su_compat":"su userspace (fitur ksud)","t_kernel_umount":"Umount kernel","s_kernel_umount":"kernel menyembunyikan mount modul","t_selinux_hide":"Sembunyikan SELinux","s_selinux_hide":"menyamarkan suntingan kebijakan KernelSU","t_hide_sus_mounts":"Sembunyikan mount sus","s_hide_sus_mounts":"dari proses non-root","t_avc_log_spoof":"Palsukan log AVC","s_avc_log_spoof":"menyembunyikan domain 'su' dari enumerasi","t_spoof_uname":"Palsukan uname","s_spoof_uname":"kernel release/version palsu","t_hide_ksu_dirs":"Bersihkan jejak KSU","s_hide_ksu_dirs":"direktori manajer + ..5.u.S di /sdcard","t_hide_adb_socket":"Sembunyikan soket adb","s_hide_adb_socket":"/dev/socket/adbd","t_stock_tmp":"/data/local/tmp bawaan","s_stock_tmp":"inode, pemilik, dan izin seperti dari pabrik","t_hide_tool_traces":"Sembunyikan jejak alat root","s_hide_tool_traces":"Stryker, NoActive, Freezer, dll. di /data","t_hide_tmp":"Sembunyikan /data/local/tmp","s_hide_tmp":"isi folder sementara","t_hide_sdcard":"Sembunyikan /sdcard/Android","s_hide_sdcard":"folder non-standar","t_hide_data_adb":"Sembunyikan /data/adb","s_hide_data_adb":"jejak root nomor 1 yang terlihat oleh aplikasi","t_hide_zygisk_maps":"Sembunyikan peta zygisk","s_hide_zygisk_maps":".so modul di /proc/self/maps","t_hide_module_mounts":"Sembunyikan mount modul","s_hide_module_mounts":"sus_mount, tanpa unmount (perlu add_sus_mount)","t_hide_oplusex_overlays":"Sembunyikan overlay oplusex","s_hide_oplusex_overlays":"kosmetik Native Detector (perlu add_sus_mount)","t_spoof_props":"Palsukan properti","s_spoof_props":"verified boot, ro.debuggable…","t_spoof_patch_os":"Patch sistem","s_spoof_patch_os":"ro.build.version.security_patch","t_spoof_patch_vendor":"Patch vendor","s_spoof_patch_vendor":"ro.vendor.build.security_patch","t_custom_uname":"uname kustom","s_custom_uname":"gunakan nilai di bawah","t_uid_filter":"Filter UID","s_uid_filter":"filter prioritas untuk semua aplikasi","t_disable_child_restrict":"Cabut batas proses","s_disable_child_restrict":"phantom process monitor","t_hide_oem_unlock":"Sembunyikan OEM unlock","s_hide_oem_unlock":"status sakelar unlock","t_shrink_log":"Perkecil logcat","s_shrink_log":"buffer 256K","t_debug_log":"Log debug","s_debug_log":"susfs enable_log + logs.txt","t_hide_recovery":"Sembunyikan jejak recovery","s_hide_recovery":"folder TWRP / OrangeFox di /sdcard","t_hide_rom_traces":"Sembunyikan jejak ROM kustom","s_hide_rom_traces":"addon.d dan skrip init lineage","t_hide_module_loops":"Sembunyikan loop modul","s_hide_module_loops":"/proc/fs/*/loop dari image modul","t_spoof_cmdline":"Palsukan bootconfig","s_spoof_cmdline":"verifiedbootstate dan device_state di /proc","t_hide_tool_uids":"Sembunyikan UID alat root","s_hide_tool_uids":"manajer atau alat yang berjalan tidak menjawab getpriority","f_uid":"UID alat root: paket","n_uid":"Satu paket per baris, sebagai tambahan daftar bawaan. Bekerja bersama “Sembunyikan UID alat root”: menyembunyikan dari getpriority, bukan paketnya.","f_keep":"Biarkan terlihat","n_keep":"Pengecualian dari penyembunyian otomatis di /data/local/tmp dan /sdcard: jalur lengkap, * dan ? boleh dipakai. Detektor juga akan melihat semua yang tercantum di sini.","w_keep":"Pola terlalu luas: /* di akhir mematikan penyembunyian seluruh folder, dan * saja tidak berpengaruh.","n_umount":"Hanya berlaku untuk aplikasi dengan “Umount modules” aktif di manajer root, dan untuk proses terisolasi."},
    "vi": {"brand_sub":"Hộ vệ toàn nhãn","motto":"Con Mắt của Vị Kiến Trúc Sư Vĩ Đại luôn thức canh — KriSUSFS dõi theo","loading":"Đang đọc trạng thái…","v_active":"HỘ VỆ KÍCH HOẠT","v_partial":"MỘT PHẦN","v_off":"KHÔNG HOẠT ĐỘNG","d_active":"SUSFS đã gắn, nhân đã ẩn","d_partial":"SUSFS phản hồi nhưng chưa bật hết tính năng","d_off":"Nhân không hỗ trợ SUSFS hoặc mô-đun chưa hoạt động","c_state":"Trạng thái","k_susfs":"SUSFS","k_variant":"Biến thể","k_features":"Tính năng nhân","k_kernel":"Nhân","k_uname":"uname","k_boot":"Verified boot","k_marker":"Dấu ..5.u.S","c_core":"Ẩn cơ bản","c_props":"Bootloader & thuộc tính","c_adv":"Nâng cao","c_lists":"Đường dẫn tùy chỉnh","c_about":"Giới thiệu","f_uname_r":"uname kernel release","f_uname_v":"uname kernel version","b_save_uname":"Lưu uname","b_save_lists":"Lưu danh sách","b_log":"Xem nhật ký","a_theme":"Giao diện","a_dark":"Tối","a_light":"Sáng","a_glass":"Liquid Glass","a_lang":"Ngôn ngữ","a_reload":"Tải lại","m_live":"Ngay lập tức","m_boot":"Sau khi khởi động lại","applied":"Đã lưu và áp dụng","pend":"Chờ khởi động lại:","lists_note":"Mỗi dòng một đường dẫn. Dòng bắt đầu bằng # sẽ bị bỏ qua.","tab_status":"Trạng thái","tab_settings":"Hộ vệ","tab_lists":"Danh sách","marker_clean":"sạch","marker_leak":"rò rỉ","saved":"Đã lưu","reboot_apply":"Đã lưu — áp dụng sau khi khởi động lại","err":"Lỗi","defer":"giả mạo thuộc tính giao cho KRINTEGRITY","owned":"đặt trong mô-đun","t_su_compat":"Tương thích SU","s_su_compat":"su userspace (tính năng ksud)","t_kernel_umount":"Umount bằng nhân","s_kernel_umount":"nhân ẩn mount của mô-đun","t_selinux_hide":"Ẩn SELinux","s_selinux_hide":"che các sửa đổi chính sách KernelSU","t_hide_sus_mounts":"Ẩn sus mount","s_hide_sus_mounts":"khỏi tiến trình không root","t_avc_log_spoof":"Giả mạo log AVC","s_avc_log_spoof":"ẩn domain 'su' khỏi việc liệt kê","t_spoof_uname":"Giả mạo uname","s_spoof_uname":"giả kernel release/version","t_hide_ksu_dirs":"Dọn dấu vết KSU","s_hide_ksu_dirs":"thư mục trình quản lý + ..5.u.S trên /sdcard","t_hide_adb_socket":"Ẩn socket adb","s_hide_adb_socket":"/dev/socket/adbd","t_stock_tmp":"/data/local/tmp nguyên bản","s_stock_tmp":"inode, chủ sở hữu và quyền như xuất xưởng","t_hide_tool_traces":"Ẩn dấu vết công cụ root","s_hide_tool_traces":"Stryker, NoActive, Freezer và khác trong /data","t_hide_tmp":"Ẩn /data/local/tmp","s_hide_tmp":"nội dung thư mục tạm","t_hide_sdcard":"Ẩn /sdcard/Android","s_hide_sdcard":"thư mục không chuẩn","t_hide_data_adb":"Ẩn /data/adb","s_hide_data_adb":"dấu hiệu root số 1 mà ứng dụng thấy","t_hide_zygisk_maps":"Ẩn map zygisk","s_hide_zygisk_maps":".so của mô-đun trong /proc/self/maps","t_hide_module_mounts":"Ẩn mount mô-đun","s_hide_module_mounts":"sus_mount, không gỡ mount (cần add_sus_mount)","t_hide_oplusex_overlays":"Ẩn overlay oplusex","s_hide_oplusex_overlays":"thẩm mỹ cho Native Detector (cần add_sus_mount)","t_spoof_props":"Giả mạo thuộc tính","s_spoof_props":"verified boot, ro.debuggable…","t_spoof_patch_os":"Bản vá hệ thống","s_spoof_patch_os":"ro.build.version.security_patch","t_spoof_patch_vendor":"Bản vá vendor","s_spoof_patch_vendor":"ro.vendor.build.security_patch","t_custom_uname":"uname tùy chỉnh","s_custom_uname":"dùng các giá trị bên dưới","t_uid_filter":"Bộ lọc UID","s_uid_filter":"bộ lọc ưu tiên cho mọi ứng dụng","t_disable_child_restrict":"Bỏ giới hạn tiến trình","s_disable_child_restrict":"phantom process monitor","t_hide_oem_unlock":"Ẩn OEM unlock","s_hide_oem_unlock":"trạng thái công tắc mở khóa","t_shrink_log":"Thu gọn logcat","s_shrink_log":"bộ đệm 256K","t_debug_log":"Nhật ký gỡ lỗi","s_debug_log":"susfs enable_log + logs.txt","t_hide_recovery":"Ẩn dấu vết recovery","s_hide_recovery":"thư mục TWRP / OrangeFox trên /sdcard","t_hide_rom_traces":"Ẩn dấu vết ROM tùy biến","s_hide_rom_traces":"addon.d và script init của lineage","t_hide_module_loops":"Ẩn loop của mô-đun","s_hide_module_loops":"/proc/fs/*/loop của ảnh mô-đun","t_spoof_cmdline":"Giả mạo bootconfig","s_spoof_cmdline":"verifiedbootstate và device_state trong /proc","t_hide_tool_uids":"Ẩn UID của công cụ root","s_hide_tool_uids":"trình quản lý hoặc công cụ đang chạy không trả lời getpriority","f_uid":"UID của công cụ root: gói","n_uid":"Mỗi dòng một gói, bổ sung cho danh sách có sẵn. Hoạt động cùng “Ẩn UID của công cụ root”: ẩn khỏi getpriority, không ẩn chính gói đó.","f_keep":"Giữ hiển thị","n_keep":"Ngoại lệ của việc tự động ẩn trong /data/local/tmp và trên /sdcard: đường dẫn đầy đủ, dùng được * và ?. Trình phát hiện cũng sẽ thấy mọi thứ ghi ở đây.","w_keep":"Mẫu quá rộng: /* ở cuối sẽ tắt việc ẩn cả thư mục, còn một dấu * đơn lẻ thì không có tác dụng.","n_umount":"Chỉ tác động đến ứng dụng đã bật “Umount modules” trong trình quản lý root và các tiến trình cô lập."},
    "ja": {"brand_sub":"全視の守護者","motto":"大いなる建築家の目は見張る — KriSUSFS が見守る","loading":"状態を読み取り中…","v_active":"守護 作動中","v_partial":"部分的","v_off":"作動せず","d_active":"SUSFS 接続済み、カーネルを秘匿","d_partial":"SUSFS は応答するが全機能は有効でない","d_off":"カーネルが SUSFS 非対応、またはモジュールが無効","c_state":"状態","k_susfs":"SUSFS","k_variant":"バリアント","k_features":"カーネル機能","k_kernel":"カーネル","k_uname":"uname","k_boot":"Verified boot","k_marker":"..5.u.S マーカー","c_core":"基本の秘匿","c_props":"Bootloader とプロパティ","c_adv":"高度な設定","c_lists":"カスタムパス","c_about":"モジュール情報","f_uname_r":"uname kernel release","f_uname_v":"uname kernel version","b_save_uname":"uname を保存","b_save_lists":"リストを保存","b_log":"ログを表示","a_theme":"テーマ","a_dark":"ダーク","a_light":"ライト","a_glass":"Liquid Glass","a_lang":"言語","a_reload":"再読み込み","m_live":"すぐに反映","m_boot":"再起動後に反映","applied":"保存して適用しました","pend":"再起動待ち：","lists_note":"1 行に 1 パス。# で始まる行は無視されます。","tab_status":"状態","tab_settings":"守護","tab_lists":"リスト","marker_clean":"クリーン","marker_leak":"漏洩","saved":"保存しました","reboot_apply":"保存しました — 再起動後に反映","err":"エラー","defer":"プロパティ偽装は KRINTEGRITY に委任","owned":"設定元モジュール:","t_su_compat":"SU 互換","s_su_compat":"ユーザー空間 su（ksud 機能）","t_kernel_umount":"カーネル umount","s_kernel_umount":"カーネルがモジュールのマウントを秘匿","t_selinux_hide":"SELinux を秘匿","s_selinux_hide":"KernelSU のポリシー改変を隠蔽","t_hide_sus_mounts":"sus マウントを秘匿","s_hide_sus_mounts":"非 root プロセスから","t_avc_log_spoof":"AVC ログを偽装","s_avc_log_spoof":"列挙から 'su' ドメインを隠す","t_spoof_uname":"uname を偽装","s_spoof_uname":"kernel release/version を偽装","t_hide_ksu_dirs":"KSU の痕跡を消去","s_hide_ksu_dirs":"マネージャーのディレクトリ + /sdcard 上の ..5.u.S","t_hide_adb_socket":"adb ソケットを秘匿","s_hide_adb_socket":"/dev/socket/adbd","t_stock_tmp":"/data/local/tmp を純正状態に","s_stock_tmp":"inode・所有者・権限を出荷時と同じに","t_hide_tool_traces":"root ツールの痕跡を隠す","s_hide_tool_traces":"/data 内の Stryker、NoActive、Freezer など","t_hide_tmp":"/data/local/tmp を秘匿","s_hide_tmp":"一時フォルダの中身","t_hide_sdcard":"/sdcard/Android を秘匿","s_hide_sdcard":"非標準フォルダ","t_hide_data_adb":"/data/adb を秘匿","s_hide_data_adb":"アプリから見える最大の root 痕跡","t_hide_zygisk_maps":"zygisk マップを秘匿","s_hide_zygisk_maps":"/proc/self/maps 内のモジュール .so","t_hide_module_mounts":"モジュールのマウントを秘匿","s_hide_module_mounts":"sus_mount、アンマウントなし（add_sus_mount が必要）","t_hide_oplusex_overlays":"oplusex オーバーレイを秘匿","s_hide_oplusex_overlays":"Native Detector 向けの見た目対策（add_sus_mount が必要）","t_spoof_props":"プロパティを偽装","s_spoof_props":"verified boot、ro.debuggable…","t_spoof_patch_os":"システムパッチ","s_spoof_patch_os":"ro.build.version.security_patch","t_spoof_patch_vendor":"ベンダーパッチ","s_spoof_patch_vendor":"ro.vendor.build.security_patch","t_custom_uname":"カスタム uname","s_custom_uname":"下の値を使用","t_uid_filter":"UID フィルタ","s_uid_filter":"全アプリ向けの優先フィルタ","t_disable_child_restrict":"プロセス制限を解除","s_disable_child_restrict":"phantom process monitor","t_hide_oem_unlock":"OEM unlock を秘匿","s_hide_oem_unlock":"ロック解除トグルの状態","t_shrink_log":"logcat を縮小","s_shrink_log":"256K バッファ","t_debug_log":"デバッグログ","s_debug_log":"susfs enable_log + logs.txt","t_hide_recovery":"リカバリーの痕跡を隠す","s_hide_recovery":"/sdcard の TWRP / OrangeFox フォルダ","t_hide_rom_traces":"カスタムROMの痕跡を隠す","s_hide_rom_traces":"addon.d と lineage の init スクリプト","t_hide_module_loops":"モジュールの loop を隠す","s_hide_module_loops":"モジュールイメージの /proc/fs/*/loop","t_spoof_cmdline":"bootconfig を偽装","s_spoof_cmdline":"/proc の verifiedbootstate と device_state","t_hide_tool_uids":"root ツールの UID を秘匿","s_hide_tool_uids":"動作中のマネージャーやツールが getpriority に応答しない","f_uid":"root ツールの UID：パッケージ","n_uid":"1 行に 1 パッケージ。内蔵リストに追加されます。「root ツールの UID を秘匿」がオンのとき有効で、getpriority から隠しますが、パッケージ自体は隠しません。","f_keep":"表示したままにする","n_keep":"/data/local/tmp と /sdcard の自動秘匿の例外：フルパス、* と ? が使えます。ここに書いたものは検出アプリにも見えます。","w_keep":"パターンが広すぎます：末尾の /* はフォルダー全体の秘匿を無効にし、* だけの行は効果がありません。","n_umount":"root マネージャーで「Umount modules」がオンのアプリと、隔離プロセスにのみ作用します。"},
    "ko": {"brand_sub":"모든 것을 보는 수호자","motto":"위대한 건축가의 눈은 깨어 있다 — KriSUSFS가 지켜본다","loading":"상태 읽는 중…","v_active":"수호 활성","v_partial":"부분 작동","v_off":"작동 안 함","d_active":"SUSFS 연결됨, 커널 은폐됨","d_partial":"SUSFS는 응답하나 일부 기능만 켜짐","d_off":"커널에 SUSFS가 없거나 모듈이 비활성","c_state":"상태","k_susfs":"SUSFS","k_variant":"변형","k_features":"커널 기능","k_kernel":"커널","k_uname":"uname","k_boot":"Verified boot","k_marker":"..5.u.S 마커","c_core":"핵심 은폐","c_props":"부트로더 및 속성","c_adv":"고급","c_lists":"사용자 지정 경로","c_about":"정보","f_uname_r":"uname 커널 릴리스","f_uname_v":"uname 커널 버전","b_save_uname":"uname 저장","b_save_lists":"목록 저장","b_log":"로그 보기","a_theme":"테마","a_dark":"어둡게","a_light":"밝게","a_glass":"Liquid Glass","a_lang":"언어","a_reload":"새로고침","m_live":"즉시","m_boot":"재부팅 후","applied":"저장 및 적용됨","pend":"재부팅 대기:","lists_note":"한 줄에 경로 하나. #으로 시작하는 줄은 무시됩니다.","tab_status":"상태","tab_settings":"수호","tab_lists":"목록","marker_clean":"깨끗함","marker_leak":"누출","saved":"저장됨","reboot_apply":"저장됨 — 재부팅 후 적용","err":"오류","defer":"속성 스푸핑은 KRINTEGRITY에 위임됨","owned":"설정 모듈:","t_su_compat":"SU 호환성","s_su_compat":"사용자 공간 su (ksud 기능)","t_kernel_umount":"커널 umount","s_kernel_umount":"커널이 모듈 마운트를 숨김","t_selinux_hide":"SELinux 숨기기","s_selinux_hide":"KernelSU 정책 수정 은폐","t_hide_sus_mounts":"sus 마운트 숨기기","s_hide_sus_mounts":"비루트 프로세스로부터","t_avc_log_spoof":"AVC 로그 스푸핑","s_avc_log_spoof":"'su' 도메인을 열거에서 숨김","t_spoof_uname":"uname 스푸핑","s_spoof_uname":"커널 release/version 위조","t_hide_ksu_dirs":"KSU 흔적 제거","s_hide_ksu_dirs":"매니저 디렉터리 + /sdcard의 ..5.u.S","t_hide_adb_socket":"adb 소켓 숨기기","s_hide_adb_socket":"/dev/socket/adbd","t_stock_tmp":"순정 /data/local/tmp","s_stock_tmp":"inode, 소유자, 권한을 출고 상태로","t_hide_tool_traces":"루트 도구 흔적 숨기기","s_hide_tool_traces":"/data의 Stryker, NoActive, Freezer 등","t_hide_tmp":"/data/local/tmp 숨기기","s_hide_tmp":"임시 폴더 내용","t_hide_sdcard":"/sdcard/Android 숨기기","s_hide_sdcard":"비표준 폴더","t_hide_data_adb":"/data/adb 숨기기","s_hide_data_adb":"앱에 드러나는 1순위 루트 흔적","t_hide_zygisk_maps":"zygisk 맵 숨기기","s_hide_zygisk_maps":"/proc/self/maps 내 모듈 .so","t_hide_module_mounts":"모듈 마운트 숨기기","s_hide_module_mounts":"sus_mount, 언마운트 없음 (add_sus_mount 필요)","t_hide_oplusex_overlays":"oplusex 오버레이 숨기기","s_hide_oplusex_overlays":"Native Detector용 겉치레 (add_sus_mount 필요)","t_spoof_props":"속성 스푸핑","s_spoof_props":"verified boot, ro.debuggable…","t_spoof_patch_os":"시스템 패치","s_spoof_patch_os":"ro.build.version.security_patch","t_spoof_patch_vendor":"벤더 패치","s_spoof_patch_vendor":"ro.vendor.build.security_patch","t_custom_uname":"사용자 지정 uname","s_custom_uname":"아래 값 사용","t_uid_filter":"UID 필터","s_uid_filter":"모든 앱에 대한 우선 필터","t_disable_child_restrict":"프로세스 제한 해제","s_disable_child_restrict":"phantom process monitor","t_hide_oem_unlock":"OEM 잠금 해제 숨기기","s_hide_oem_unlock":"잠금 해제 토글 상태","t_shrink_log":"logcat 축소","s_shrink_log":"256K 버퍼","t_debug_log":"디버그 로그","s_debug_log":"susfs enable_log + logs.txt","t_hide_recovery":"리커버리 흔적 숨기기","s_hide_recovery":"/sdcard의 TWRP / OrangeFox 폴더","t_hide_rom_traces":"커스텀 ROM 흔적 숨기기","s_hide_rom_traces":"addon.d 및 lineage init 스크립트","t_hide_module_loops":"모듈 loop 숨기기","s_hide_module_loops":"모듈 이미지의 /proc/fs/*/loop","t_spoof_cmdline":"bootconfig 위장","s_spoof_cmdline":"/proc의 verifiedbootstate 및 device_state","t_hide_tool_uids":"루트 도구 UID 숨기기","s_hide_tool_uids":"실행 중인 관리자나 도구가 getpriority에 응답하지 않음","f_uid":"루트 도구 UID: 패키지","n_uid":"한 줄에 패키지 하나, 내장 목록에 추가됩니다. ‘루트 도구 UID 숨기기’가 켜져 있을 때 작동하며, getpriority에서만 숨기고 패키지 자체는 숨기지 않습니다.","f_keep":"계속 표시","n_keep":"/data/local/tmp와 /sdcard 자동 숨김의 예외: 전체 경로, *와 ? 사용 가능. 여기에 적은 항목은 탐지 앱에도 보입니다.","w_keep":"패턴이 너무 넓습니다: 끝의 /*는 폴더 전체의 숨김을 끄고, * 하나만 쓰면 효과가 없습니다.","n_umount":"루트 관리자에서 ‘Umount modules’가 켜진 앱과 격리된 프로세스에만 작동합니다."},
    "zh-Hans": {"brand_sub":"全视守护","motto":"伟大建筑师之眼常醒 — KriSUSFS 守望","loading":"正在读取状态…","v_active":"守护已激活","v_partial":"部分启用","v_off":"未运行","d_active":"SUSFS 已接入，内核已隐藏","d_partial":"SUSFS 有响应，但并非所有功能已启用","d_off":"内核不支持 SUSFS 或模块未激活","c_state":"状态","k_susfs":"SUSFS","k_variant":"变体","k_features":"内核功能","k_kernel":"内核","k_uname":"uname","k_boot":"Verified boot","k_marker":"..5.u.S 标记","c_core":"核心隐藏","c_props":"引导加载器与属性","c_adv":"高级","c_lists":"自定义路径","c_about":"关于","f_uname_r":"uname 内核发行版","f_uname_v":"uname 内核版本","b_save_uname":"保存 uname","b_save_lists":"保存列表","b_log":"显示日志","a_theme":"主题","a_dark":"深色","a_light":"浅色","a_glass":"Liquid Glass","a_lang":"语言","a_reload":"刷新","m_live":"立即生效","m_boot":"重启后生效","applied":"已保存并应用","pend":"等待重启：","lists_note":"每行一个路径。以 # 开头的行将被忽略。","tab_status":"状态","tab_settings":"守护","tab_lists":"列表","marker_clean":"干净","marker_leak":"泄露","saved":"已保存","reboot_apply":"已保存 — 重启后生效","err":"错误","defer":"属性伪装已交由 KRINTEGRITY","owned":"设置模块：","t_su_compat":"SU 兼容性","s_su_compat":"用户空间 su (ksud 功能)","t_kernel_umount":"内核 umount","s_kernel_umount":"由内核隐藏模块挂载","t_selinux_hide":"隐藏 SELinux","s_selinux_hide":"掩盖 KernelSU 策略修改","t_hide_sus_mounts":"隐藏 sus 挂载","s_hide_sus_mounts":"对非 root 进程隐藏","t_avc_log_spoof":"伪装 AVC 日志","s_avc_log_spoof":"从枚举中隐藏 'su' 域","t_spoof_uname":"伪装 uname","s_spoof_uname":"伪造内核 release/version","t_hide_ksu_dirs":"清除 KSU 痕迹","s_hide_ksu_dirs":"管理器目录 + /sdcard 上的 ..5.u.S","t_hide_adb_socket":"隐藏 adb 套接字","s_hide_adb_socket":"/dev/socket/adbd","t_stock_tmp":"原厂 /data/local/tmp","s_stock_tmp":"inode、所有者和权限与出厂一致","t_hide_tool_traces":"隐藏 root 工具痕迹","s_hide_tool_traces":"/data 中的 Stryker、NoActive、Freezer 等","t_hide_tmp":"隐藏 /data/local/tmp","s_hide_tmp":"临时文件夹内容","t_hide_sdcard":"隐藏 /sdcard/Android","s_hide_sdcard":"非标准文件夹","t_hide_data_adb":"隐藏 /data/adb","s_hide_data_adb":"应用可见的头号 root 痕迹","t_hide_zygisk_maps":"隐藏 zygisk 映射","s_hide_zygisk_maps":"/proc/self/maps 中的模块 .so","t_hide_module_mounts":"隐藏模块挂载","s_hide_module_mounts":"sus_mount，不卸载 (需要 add_sus_mount)","t_hide_oplusex_overlays":"隐藏 oplusex 叠加层","s_hide_oplusex_overlays":"Native Detector 表面修饰 (需要 add_sus_mount)","t_spoof_props":"伪装属性","s_spoof_props":"verified boot、ro.debuggable…","t_spoof_patch_os":"系统补丁","s_spoof_patch_os":"ro.build.version.security_patch","t_spoof_patch_vendor":"供应商补丁","s_spoof_patch_vendor":"ro.vendor.build.security_patch","t_custom_uname":"自定义 uname","s_custom_uname":"使用下方的值","t_uid_filter":"UID 过滤","s_uid_filter":"对所有应用的优先过滤","t_disable_child_restrict":"解除进程限制","s_disable_child_restrict":"phantom process monitor","t_hide_oem_unlock":"隐藏 OEM 解锁","s_hide_oem_unlock":"解锁开关状态","t_shrink_log":"缩减 logcat","s_shrink_log":"256K 缓冲区","t_debug_log":"调试日志","s_debug_log":"susfs enable_log + logs.txt","t_hide_recovery":"隐藏 Recovery 痕迹","s_hide_recovery":"/sdcard 上的 TWRP / OrangeFox 文件夹","t_hide_rom_traces":"隐藏第三方 ROM 痕迹","s_hide_rom_traces":"addon.d 与 lineage init 脚本","t_hide_module_loops":"隐藏模块 loop","s_hide_module_loops":"模块镜像的 /proc/fs/*/loop","t_spoof_cmdline":"伪装 bootconfig","s_spoof_cmdline":"/proc 中的 verifiedbootstate 与 device_state","t_hide_tool_uids":"隐藏 root 工具的 UID","s_hide_tool_uids":"运行中的管理器或工具不响应 getpriority","f_uid":"root 工具的 UID：软件包","n_uid":"每行一个软件包，作为内置列表的补充。需开启“隐藏 root 工具的 UID”：仅对 getpriority 隐藏，不隐藏软件包本身。","f_keep":"保持可见","n_keep":"/data/local/tmp 和 /sdcard 自动隐藏的例外：完整路径，可用 * 和 ?。此处列出的内容检测应用也能看到。","w_keep":"匹配范围过大：末尾的 /* 会关闭整个文件夹的隐藏，单独一个 * 则不起作用。","n_umount":"仅对在 root 管理器中开启“卸载模块”（Umount modules）的应用和隔离进程生效。"},
    "zh-Hant": {"brand_sub":"全視之守","motto":"偉大建築師之眼常醒 — KriSUSFS 守望","loading":"正在讀取狀態…","v_active":"守護生效","v_partial":"部分生效","v_off":"未運作","d_active":"SUSFS 已接上，核心已隱藏","d_partial":"SUSFS 有回應，但並非所有功能皆已啟用","d_off":"核心不支援 SUSFS，或模組未啟用","c_state":"狀態","k_susfs":"SUSFS","k_variant":"變體","k_features":"核心功能","k_kernel":"核心","k_uname":"uname","k_boot":"Verified boot","k_marker":"..5.u.S 標記","c_core":"主要隱藏","c_props":"開機載入器與屬性","c_adv":"進階","c_lists":"自訂路徑","c_about":"關於","f_uname_r":"uname 核心發行版本 (release)","f_uname_v":"uname 核心版本 (version)","b_save_uname":"儲存 uname","b_save_lists":"儲存清單","b_log":"顯示日誌","a_theme":"主題","a_dark":"深色","a_light":"淺色","a_glass":"Liquid Glass","a_lang":"語言","a_reload":"重新整理","m_live":"立即生效","m_boot":"重新開機後生效","applied":"已儲存並套用","pend":"等待重新開機：","lists_note":"每行一個路徑。以 # 開頭的行將被忽略。","tab_status":"狀態","tab_settings":"守護","tab_lists":"清單","marker_clean":"乾淨","marker_leak":"外洩","saved":"已儲存","reboot_apply":"已儲存 — 重新開機後生效","err":"錯誤","defer":"屬性偽裝交由 KRINTEGRITY 負責","owned":"設定於模組","t_su_compat":"SU 相容性","s_su_compat":"使用者空間 su（ksud 功能）","t_kernel_umount":"核心 umount","s_kernel_umount":"由核心隱藏模組掛載","t_selinux_hide":"隱藏 SELinux","s_selinux_hide":"遮蔽 KernelSU 的策略修改","t_hide_sus_mounts":"隱藏 sus 掛載點","s_hide_sus_mounts":"對非 root 行程隱藏","t_avc_log_spoof":"偽裝 AVC 日誌","s_avc_log_spoof":"使 'su' 網域免於列舉","t_spoof_uname":"偽裝 uname","s_spoof_uname":"偽造核心 release/version","t_hide_ksu_dirs":"清除 KSU 痕跡","s_hide_ksu_dirs":"管理器目錄 + /sdcard 上的 ..5.u.S","t_hide_adb_socket":"隱藏 adb socket","s_hide_adb_socket":"/dev/socket/adbd","t_stock_tmp":"原廠 /data/local/tmp","s_stock_tmp":"inode、擁有者與權限與出廠一致","t_hide_tool_traces":"隱藏 root 工具痕跡","s_hide_tool_traces":"/data 中的 Stryker、NoActive、Freezer 等","t_hide_tmp":"隱藏 /data/local/tmp","s_hide_tmp":"暫存資料夾內容","t_hide_sdcard":"隱藏 /sdcard/Android","s_hide_sdcard":"非標準資料夾","t_hide_data_adb":"隱藏 /data/adb","s_hide_data_adb":"應用程式可見的頭號 root 破綻","t_hide_zygisk_maps":"隱藏 zygisk 映射","s_hide_zygisk_maps":"/proc/self/maps 中的模組 .so","t_hide_module_mounts":"隱藏模組掛載","s_hide_module_mounts":"sus_mount，不卸載（需 add_sus_mount）","t_hide_oplusex_overlays":"隱藏 oplusex 覆蓋層","s_hide_oplusex_overlays":"Native Detector 的門面修飾（需 add_sus_mount）","t_spoof_props":"偽裝屬性","s_spoof_props":"verified boot、ro.debuggable…","t_spoof_patch_os":"系統修補等級","s_spoof_patch_os":"ro.build.version.security_patch","t_spoof_patch_vendor":"廠商修補等級","s_spoof_patch_vendor":"ro.vendor.build.security_patch","t_custom_uname":"自訂 uname","s_custom_uname":"使用下方的值","t_uid_filter":"UID 過濾器","s_uid_filter":"針對所有應用程式的優先過濾","t_disable_child_restrict":"解除行程限制","s_disable_child_restrict":"phantom process monitor","t_hide_oem_unlock":"隱藏 OEM 解鎖","s_hide_oem_unlock":"解鎖開關狀態","t_shrink_log":"縮減 logcat","s_shrink_log":"256K 緩衝區","t_debug_log":"除錯日誌","s_debug_log":"susfs enable_log + logs.txt","t_hide_recovery":"隱藏 Recovery 痕跡","s_hide_recovery":"/sdcard 上的 TWRP / OrangeFox 資料夾","t_hide_rom_traces":"隱藏第三方 ROM 痕跡","s_hide_rom_traces":"addon.d 與 lineage init 腳本","t_hide_module_loops":"隱藏模組 loop","s_hide_module_loops":"模組映像的 /proc/fs/*/loop","t_spoof_cmdline":"偽裝 bootconfig","s_spoof_cmdline":"/proc 中的 verifiedbootstate 與 device_state","t_hide_tool_uids":"隱藏 root 工具的 UID","s_hide_tool_uids":"執行中的管理器或工具不回應 getpriority","f_uid":"root 工具的 UID：套件","n_uid":"每行一個套件，作為內建清單的補充。需開啟「隱藏 root 工具的 UID」：僅對 getpriority 隱藏，不隱藏套件本身。","f_keep":"保持可見","n_keep":"/data/local/tmp 與 /sdcard 自動隱藏的例外：完整路徑，可用 * 和 ?。此處列出的內容偵測應用程式也看得到。","w_keep":"比對範圍過大：結尾的 /* 會關閉整個資料夾的隱藏，單獨一個 * 則沒有作用。","n_umount":"僅對在 root 管理器中開啟「卸載模組」（Umount modules）的應用程式與隔離行程生效。"}
  };
  var lang = localStorage.getItem("krisusfs_lang") || localStorage.getItem("krisufs_lang") || "ru"; // krisufs_*: the former name
  function t(k) { return (I[lang] && I[lang][k]) || (I.en[k]) || k; }
  function applyI18n() {
    document.documentElement.lang = lang;
    $$("[data-i18n]").forEach(function (el) { el.textContent = t(el.getAttribute("data-i18n")); });
    labelMarks(); paintPending(); fitBrand(); fitView();
  }

  // Status and Check are one screen each, on any height, language and system font size: when the
  // content is taller than the room between the header and the tab bar, the page is zoomed out step
  // by step until it fits. A screen too low even for that (a phone on its side) scrolls as usual.
  // The answer is kept until the content or the screen changes, so a page switch measures nothing.
  var fitMemo = {};
  function fitView(kept) {
    var app = $("app"), m = document.querySelector("main"), v = null, n;
    if (!kept) fitMemo = {};
    for (n in { status: 1, diag: 1 }) if (!$("v-" + n).hidden) { v = $("v-" + n); break; }
    if (v && fitMemo[n]) { v.style.zoom = fitMemo[n] > 0 && fitMemo[n] < 1 ? fitMemo[n].toFixed(2) : ""; app.classList.toggle("fit", fitMemo[n] > 0); return; }
    app.classList.toggle("fit", !!v);
    if (!v) return;
    v.style.zoom = "";
    fitCreed();
    var step = 0, lo = 0, hi = 13;                      // zoom = 1 - 0.03 * step, 13 = does not fit
    while (lo < hi) {
      step = lo ? (lo + hi) >> 1 : 0;
      v.style.zoom = step ? (1 - 0.03 * step).toFixed(2) : "";
      if (m.scrollHeight > m.clientHeight) lo = step + 1; else hi = step;
    }
    if (lo === 13) { v.style.zoom = ""; app.classList.remove("fit"); fitMemo[n] = -1; return; }
    v.style.zoom = lo ? (1 - 0.03 * lo).toFixed(2) : "";
    fitMemo[n] = lo ? 1 - 0.03 * lo : 1;
    window.scrollTo(0, 0);
  }

  // ---------------- toggle metadata ----------------
  var TOGGLES = {
    core: ["cfg_su_compat", "cfg_kernel_umount", "cfg_selinux_hide", "cfg_hide_sus_mounts",
      "cfg_avc_log_spoof", "cfg_spoof_uname", "cfg_hide_data_adb", "cfg_hide_ksu_dirs",
      "cfg_hide_adb_socket", "cfg_hide_tmp", "cfg_stock_tmp", "cfg_hide_sdcard", "cfg_hide_recovery", "cfg_hide_rom_traces", "cfg_hide_tool_traces", "cfg_hide_tool_uids", "cfg_hide_module_loops",
      "cfg_hide_zygisk_maps", "cfg_hide_module_mounts"],
    props: ["cfg_spoof_props", "cfg_spoof_patch_os", "cfg_spoof_patch_vendor", "cfg_spoof_cmdline"],
    adv: ["cfg_custom_uname", "cfg_uid_filter", "cfg_hide_oplusex_overlays", "cfg_hide_overlay_idmap", "cfg_hide_dex_maps",
      "cfg_disable_child_restrict", "cfg_hide_oem_unlock", "cfg_shrink_log", "cfg_debug_log"]
  };
  // Settings a running system takes in both directions; apply_live in utils.sh does it. All the
  // others are read by the boot scripts only, so they wait for a reboot.
  var LIVE = ["cfg_su_compat", "cfg_kernel_umount", "cfg_selinux_hide", "cfg_hide_sus_mounts", "cfg_avc_log_spoof", "cfg_debug_log"];
  function mark(live) {
    return '<i class="mark ' + (live ? "live" : "boot") + '" role="img" data-mark="' + (live ? "m_live" : "m_boot") +
      '"><svg viewBox="0 0 24 24"><use href="#i-' + (live ? "bolt" : "power") + '"/></svg></i>';
  }
  function labelMarks() {
    $$("[data-mark]").forEach(function (el) { el.title = t(el.getAttribute("data-mark")); el.setAttribute("aria-label", el.title); });
  }

  // What the boot scripts read at this boot: a setting waits while its value differs from that.
  // Remembered per boot id, so a reboot clears it.
  var bootId = "", base = {};
  function loadBase(id) {
    bootId = id; base = {};
    try { var o = JSON.parse(localStorage.getItem("krisusfs_base") || "{}"); if (id && o.boot === id) base = o.base || {}; } catch (e) {}
  }
  function changed(key, was, done) {
    if (!bootId) return;
    if (done) delete base[key]; else if (!(key in base)) base[key] = was === undefined ? "" : was;
    try { localStorage.setItem("krisusfs_base", JSON.stringify({ boot: bootId, base: base })); } catch (e) {}
  }
  function paintPending() {
    var n = 0;
    $$(".row[data-cfg]").forEach(function (row) {
      var k = row.getAttribute("data-cfg"), on = k in base && base[k] !== (cfg[k] || "");
      row.classList.toggle("pending", on); if (on) n++;
    });
    ["cfg_uname_release", "cfg_uname_version"].forEach(function (k) { if (k in base && base[k] !== (cfg[k] || "")) n++; });
    $("pend").hidden = !n; $("pend").textContent = t("pend") + " " + n;
  }
  var cfg = {}; // key -> "0"/"1"/string

  function rowHTML(key) {
    var name = key.replace(/^cfg_/, "");
    return '<div class="row" data-cfg="' + key + '">' +
      '<div class="row-main"><div class="row-title"><span id="l_' + name + '" data-i18n="t_' + name + '">' + t("t_" + name) + '</span>' + mark(LIVE.indexOf(key) >= 0) + '</div>' +
      '<div class="row-sub" data-i18n="s_' + name + '">' + t("s_" + name) + '</div></div>' +
      '<button class="switch" role="switch" aria-checked="false" aria-labelledby="l_' + name + '" data-key="' + key + '"></button></div>';
  }
  function buildToggles() {
    $("grp-core").innerHTML = TOGGLES.core.map(rowHTML).join("");
    $("grp-props").innerHTML = TOGGLES.props.map(rowHTML).join("");
    $("grp-adv-rows").innerHTML = TOGGLES.adv.map(rowHTML).join("");
    $$(".switch[data-key]").forEach(function (sw) {
      sw.addEventListener("click", function () { toggle(sw); });
    });
  }
  function paintSwitches() {
    $$(".switch[data-key]").forEach(function (sw) {
      sw.setAttribute("aria-checked", cfg[sw.getAttribute("data-key")] === "1" ? "true" : "false");
    });
  }

  function setKey(key, val) {
    // escape for sed
    var v = String(val).replace(/[\/&]/g, "\\$&");
    var cmd = "f=" + CFG + "; grep -q '^" + key + "=' \"$f\" && " +
      "sed -i \"s/^" + key + "=.*/" + key + "=" + v + "/\" \"$f\" || echo '" + key + "=" + val + "' >> \"$f\"";
    return sh(cmd);
  }

  function toggle(sw) {
    var key = sw.getAttribute("data-key");
    var next = cfg[key] === "1" ? "0" : "1";
    sw.setAttribute("aria-busy", "true");
    setKey(key, next).then(function (r) {
      if (r.code !== 0) { sw.removeAttribute("aria-busy"); toast(t("err") + ": " + (r.stderr || r.code), true); return; }
      var was = cfg[key], live = LIVE.indexOf(key) >= 0;
      (live ? sh(". /data/adb/modules/krisusfs/utils.sh && apply_live " + key + " " + next) : Promise.resolve({ code: 1 })).then(function (a) {
        var done = a.code === 0;
        changed(key, was, done);               // not taken now: the next boot does it
        sw.removeAttribute("aria-busy");
        cfg[key] = next; sw.setAttribute("aria-checked", next === "1" ? "true" : "false");
        paintPending(); toast(t(done ? "applied" : "reboot_apply"));
      });
    });
  }

  // ---------------- state load ----------------
  function parseConfig(text) {
    var o = {};
    (text || "").split("\n").forEach(function (ln) {
      var m = ln.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)=['"]?([^'"#]*?)['"]?\s*(#.*)?$/);
      if (m) o[m[1]] = m[2];
    });
    return o;
  }

  function loadState() {
    out("cat /proc/sys/kernel/random/boot_id 2>/dev/null; cat " + CFG + " 2>/dev/null").then(function (txt) {
      var id = /^[0-9a-f-]{36}(?=\n|$)/.exec(txt); loadBase(id ? id[0] : "");
      cfg = parseConfig(txt);
      paintSwitches(); paintPending();
      $("in-uname-r").value = cfg.cfg_uname_release && cfg.cfg_uname_release !== "default" ? cfg.cfg_uname_release : "";
      $("in-uname-v").value = cfg.cfg_uname_version && cfg.cfg_uname_version !== "default" ? cfg.cfg_uname_version : "";
    });

    // one combined probe, cheap
    var probe =
      "echo \"@ver=$(" + SUSFS + " show version 2>/dev/null)\"; " +
      "echo \"@var=$(" + SUSFS + " show variant 2>/dev/null)\"; " +
      "echo \"@feat=$(" + SUSFS + " show enabled_features 2>/dev/null | wc -l)\"; " +
      "echo \"@featlist=$(" + SUSFS + " show enabled_features 2>/dev/null | tr '\\n' '|')\"; " +
      "echo \"@kver=$(awk '{print $3}' /proc/version 2>/dev/null)\"; " +
      "echo \"@uname=$(uname -r 2>/dev/null)\"; " +
      "echo \"@vbs=$(getprop ro.boot.verifiedbootstate 2>/dev/null)\"; " +
      "echo \"@lock=$(getprop ro.boot.flash.locked 2>/dev/null)\"; " +
      "echo \"@marker=$([ -e /storage/emulated/0/..5.u.S ] && echo leak || echo clean)\"; " +
      "echo \"@krint=$([ -d /data/adb/modules/krintegrity ] && [ ! -f /data/adb/modules/krintegrity/disable ] && echo 1 || echo 0)\"; " +
      "(. /data/adb/modules/krisusfs/utils.sh; echo \"@umown=$(feature_owner kernel_umount)\"; " +
      "asb_enabled && echo @asb=AutoSystemBoost) 2>/dev/null";
    out(probe).then(function (txt) { renderState(parseAt(txt)); });
    loadStack();

    // All the lists in one root shell: each command costs a shell of its own.
    var LISTS = { loop: "custom_sus_path_loop", path: "custom_sus_path", map: "custom_sus_map",
      umount: "custom_kernel_umount", uid: "custom_uid_filter", keep: "custom_keep_visible" };
    out(Object.keys(LISTS).map(function (k) {
      return "echo @@list:" + k + "; grep -v '^#' " + PERSIST + "/" + LISTS[k] + ".txt 2>/dev/null";
    }).join("; ") + "; true").then(function (x) {
      x.split(/^@@list:/m).slice(1).forEach(function (part) {
        var at = part.indexOf("\n"), k = at < 0 ? part : part.slice(0, at);
        if (LISTS[k]) $("ta-" + k).value = at < 0 ? "" : part.slice(at + 1).trim();
      });
      keepWarn();
    });
    out("grep -m1 '^version=' /data/adb/modules/krisusfs/module.prop 2>/dev/null | cut -d= -f2").then(function (v) {
      $("ab-ver").textContent = v || "—"; $("brand-ver").textContent = t("brand_sub");
    });
  }

  // The neighbours of this module (krilikd_stack.sh); without an answer the card stays hidden.
  function loadStack() {
    out("sh /data/adb/modules/krisusfs/krilikd_stack.sh 2>/dev/null").then(function (txt) {
      window.KrilikdStack.paint($("stack-card"), $("stack-body"), txt, lang);
      fitView();
    });
  }

  function parseAt(txt) {
    var o = {};
    (txt || "").split("\n").forEach(function (ln) { var m = ln.match(/^@(\w+)=(.*)$/); if (m) o[m[1]] = m[2]; });
    return o;
  }

  function setKV(id, val, cls) {
    var el = $(id); if (!el) return;
    el.textContent = (val === undefined || val === null || val === "") ? "—" : val;
    el.className = el.className.replace(/\b(good|warn|bad)\b/g, "").trim();
    if (cls) el.classList.add(cls);
  }

  // The SUSFS CLI emits one enabled-feature token per line (e.g. CONFIG_KSU_SUSFS_SUS_PATH).
  // Show the real tokens, lightly cleaned — strip the CONFIG_KSU_SUSFS_ noise prefix and the
  // underscores — so the owner sees the concrete feature names, not a bare count. No mapping is
  // invented: whatever the kernel reports is what is shown.
  function prettyFeat(raw) {
    var s = raw.replace(/^CONFIG_KSU_SUSFS_/i, "").replace(/^CONFIG_KSU_/i, "").replace(/^CONFIG_/i, "");
    s = s.replace(/_/g, " ").trim();
    return s || raw;
  }
  function renderFeatures(listStr) {
    var card = $("feat-card"), grid = $("feat-grid"), cnt = $("feat-count");
    if (!card || !grid) return;
    var names = (listStr || "").split("|").map(function (x) { return x.trim(); }).filter(Boolean);
    grid.innerHTML = "";
    if (!names.length) { card.hidden = true; if (cnt) cnt.textContent = ""; return; }
    names.forEach(function (raw) {
      var el = document.createElement("span");
      el.className = "feat-chip";
      el.textContent = prettyFeat(raw);
      el.title = raw;
      grid.appendChild(el);
    });
    if (cnt) cnt.textContent = names.length + "";
    card.hidden = false;
  }

  function renderState(s) {
    var ver = s.ver || "", feat = parseInt(s.feat || "0", 10);
    var hero = $("hero"), hv = $("hero-verdict"), hd = $("hero-desc");
    hv.classList.remove("sk");
    hero.classList.remove("tone-ok", "tone-warn", "tone-down");
    var ok = /^v2/.test(ver);
    if (ok && feat >= 5) { hero.classList.add("tone-ok"); hv.textContent = t("v_active"); hd.textContent = t("d_active"); }
    else if (ok) { hero.classList.add("tone-warn"); hv.textContent = t("v_partial"); hd.textContent = t("d_partial"); }
    else { hero.classList.add("tone-down"); hv.textContent = t("v_off"); hd.textContent = t("d_off"); }

    chip("chip-susfs", ok);
    chip("chip-umount", !!s.umown || cfg.cfg_kernel_umount === "1");
    chip("chip-clean", s.marker === "clean");

    setKV("st-susfs", ver, ok ? "good" : "bad");
    setKV("st-variant", s.var);
    setKV("st-features", feat ? (feat + "") : "0", feat >= 5 ? "good" : "warn");
    renderFeatures(s.featlist || "");
    setKV("st-kernel", s.kver);
    setKV("st-uname", s.uname);
    setKV("st-boot", (s.vbs || "?") + " / locked=" + (s.lock || "?"), s.vbs === "green" ? "good" : "warn");
    setKV("st-marker", s.marker === "clean" ? t("marker_clean") + " ✅" : t("marker_leak") + " ⚠", s.marker === "clean" ? "good" : "bad");

    // stack coordination hint
    if (s.krint === "1") {
      ["cfg_spoof_props", "cfg_spoof_patch_os", "cfg_spoof_patch_vendor", "cfg_hide_oem_unlock"].forEach(function (k) {
        var row = document.querySelector('.row[data-cfg="' + k + '"] .row-sub');
        if (row) { row.textContent = t("defer"); row.closest(".row").classList.add("owned"); }
      });
    }
    ownedBy("cfg_kernel_umount", s.umown);
    ownedBy("cfg_disable_child_restrict", s.asb);
    fitView();
  }
  // The boot scripts leave a setting to the module that owns it, so its switch only says where
  // the setting is made.
  function ownedBy(key, id) {
    var row = document.querySelector('.row[data-cfg="' + key + '"]');
    if (!row) return;
    var name = { krizygisk: "KriZygisk" }[id] || id;
    row.querySelector(".row-sub").textContent = id ? t("owned") + " " + name : t(key.replace(/^cfg_/, "s_"));
    row.querySelector(".switch").disabled = !!id;
    row.classList.toggle("owned", !!id);
  }
  function chip(id, on) { var el = $(id); if (el) { el.classList.remove("on", "off"); el.classList.add(on ? "on" : "off"); } }

  // ---------------- saves ----------------
  function saveUname() {
    var b = $("btn-uname-save"); b.classList.add("busy");
    var r = $("in-uname-r").value.trim() || "default", v = $("in-uname-v").value.trim() || "default";
    Promise.all([setKey("cfg_uname_release", r), setKey("cfg_uname_version", v)]).then(function () {
      changed("cfg_uname_release", cfg.cfg_uname_release); changed("cfg_uname_version", cfg.cfg_uname_version);
      cfg.cfg_uname_release = r; cfg.cfg_uname_version = v; paintPending();
      b.classList.remove("busy"); toast(t("reboot_apply"));
    });
  }
  function writeList(file, textareaId) {
    var lines = $(textareaId).value.replace(/\r/g, "").replace(/'/g, "");
    var cmd = "cat > " + PERSIST + "/" + file + " <<'KRISUSFS_EOF'\n" + lines + "\nKRISUSFS_EOF";
    return sh(cmd);
  }
  // A last path part made of wildcards only spares the whole folder.
  function keepWarn() { $("keep-warn").hidden = !/(^|\/)[*?]*\*[*?]*\/?[ \t\r]*$/m.test($("ta-keep").value); }
  function saveLists() {
    var b = $("btn-lists-save"); b.classList.add("busy");
    Promise.all([
      writeList("custom_sus_path_loop.txt", "ta-loop"),
      writeList("custom_sus_path.txt", "ta-path"),
      writeList("custom_sus_map.txt", "ta-map"),
      writeList("custom_kernel_umount.txt", "ta-umount"),
      writeList("custom_uid_filter.txt", "ta-uid"),
      writeList("custom_keep_visible.txt", "ta-keep")
    ]).then(function () { b.classList.remove("busy"); toast(t("reboot_apply")); });
  }

  // ---------------- chrome ----------------
  var toastTimer;
  function toast(msg, isErr) {
    var el = $("toast"); $("toast-txt").textContent = msg;
    el.classList.toggle("err", !!isErr);
    $("toast-ico").setAttribute("href", isErr ? "#i-info" : "#i-check");
    el.classList.remove("hidden"); clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.add("hidden"); }, 2600);
  }
  function setTab(name) {
    ["status", "settings", "lists", "diag"].forEach(function (n) { $("v-" + n).hidden = n !== name; });
    // Vertically centre the short Status page (like KRINTEGRITY's overview); leave the taller
    // tabs top-aligned so they scroll from the top. `safe center` falls back to top on overflow.
    var mainEl = document.querySelector("main");
    if (mainEl) mainEl.classList.toggle("vcenter", name === "status");
    $$(".tabbar button").forEach(function (b) {
      var on = b.getAttribute("data-tab") === name;
      if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    fitView(true); window.scrollTo(0, 0);
  }
  function updateLangCode() {
    var el = $("lang-code"); if (el) el.textContent = String(lang || "ru").slice(0, 2).toUpperCase();
  }
  function buildLangMenu() {
    var m = $("lang-menu"); m.innerHTML = "";
    Object.keys(LANGS).forEach(function (code) {
      var b = document.createElement("button");
      b.textContent = LANGS[code]; b.setAttribute("role", "menuitem");
      if (code === lang) b.setAttribute("aria-current", "true");
      b.addEventListener("click", function () {
        lang = code; localStorage.setItem("krisusfs_lang", code);
        buildLangMenu(); updateLangCode(); applyI18n(); buildToggles(); paintSwitches(); loadState();
      });
      m.appendChild(b);
    });
  }

  // ---- Diagnostics (read-only VFS probe) ----------------------------------
  // The manager's exec bridge holds the page until the command ends, so the probe is started in the
  // background and the page only asks for its progress: that is what keeps the animation moving.
  var vfsBusy = false;
  function lodgeBuild() {
    var g = $("lodge-stones"); if (g.firstChild) return;
    var NS = "http://www.w3.org/2000/svg", TOP = 103, H = 12, SLOPE = 0.564;
    for (var c = 0; c < 7; c++) {                       // 0 = the base course
      var y1 = TOP + (7 - c) * H, y0 = y1 - H + 1.4, w0 = (y0 - 44) * SLOPE, w1 = (y1 - 44) * SLOPE, n = 8 - c;
      var row = document.createElementNS(NS, "g");
      for (var k = 0; k < n; k++) {
        var a0 = 120 - w0 + 2 * w0 * k / n, b0 = 120 - w0 + 2 * w0 * (k + 1) / n;
        var a1 = k ? a0 : 120 - w1, b1 = k < n - 1 ? b0 : 120 + w1, p = document.createElementNS(NS, "polygon");
        p.setAttribute("points", [a0 + 0.5, y0, b0 - 0.5, y0, b1 - 0.5, y1, a1 + 0.5, y1].join(" "));
        row.appendChild(p);
      }
      g.appendChild(row);
    }
  }
  function lodgeShow(stage, pct, secs, done) {
    var rows = $("lodge-stones").childNodes;
    for (var c = 0; c < rows.length; c++) {
      rows[c].setAttribute("class", done || c < stage - 1 ? "laid" : c === stage - 1 ? "now" : "");
    }
    var line = done ? t("diag_done") : t("diag_s" + stage);
    if ($("lodge-line").textContent !== line) $("lodge-line").textContent = line;
    $("lodge-pct").textContent = Math.round(pct) + "%";
    $("lodge-time").textContent = secs + " " + t("diag_sec");
    $("lodge").classList.toggle("sealed", !!done);
  }
  function vfsRun() {
    if (vfsBusy) return;
    vfsBusy = true;
    var b = $("btn-vfs-run"), box = $("vfs-out"), sum = $("vfs-sum");
    var dir = PERSIST + "/.vfs_" + Date.now() + "_" + Math.floor(Math.random() * 1e6), t0 = Date.now();
    // Percent at which each stage of the probe ends: the shown stage follows the shown percent.
    var ENDS = [12, 24, 52, 72, 80, 90, 101], real = 0, shown = 0, result = null, slow = false, timer;
    b.classList.add("busy"); b.disabled = true;
    box.hidden = true; sum.hidden = true;
    $("btn-vfs-copy").hidden = true; $("btn-vfs-save").hidden = true;
    lodgeBuild(); lodgeShow(1, 0, 0, false); $("lodge").hidden = false;
    $("v-diag").classList.add("has-run"); $("v-diag").classList.remove("has-log"); fitView();

    function end(text, isReport) {
      clearTimeout(timer);
      vfsBusy = false; b.classList.remove("busy"); b.disabled = false;
      $("lodge").hidden = true;
      box.textContent = text; box.hidden = false; box.scrollTop = 0;
      $("v-diag").classList.add("has-log");
      if (!isReport) { fitView(); return; }
      lastVfs = text;
      var warn = (text.match(/^ {2}! /gm) || []).length, fine = (text.match(/^ {2}(?:·|ok) /gm) || []).length;
      sum.textContent = slow ? t("diag_slow") : (warn ? t("diag_sum_warn") + " " + warn : t("diag_sum_ok")) +
        (fine ? " · " + t("diag_sum_fine") + " " + fine : "");
      sum.classList.toggle("warn", slow || warn > 0); sum.hidden = false;
      $("btn-vfs-copy").hidden = false; $("btn-vfs-save").hidden = false;
      fitView();
    }
    function tick() {
      if (shown < real) shown = Math.min(real, shown + 3.5);
      var stage = 1; while (stage < 7 && shown >= ENDS[stage - 1]) stage++;
      var done = result !== null && (shown >= 100 || slow);
      lodgeShow(stage, shown, Math.floor((Date.now() - t0) / 1000), done && !slow);
      if (!done) timer = setTimeout(tick, 80); else setTimeout(function () { end(result, true); }, slow ? 0 : 1300);
    }
    function poll() {
      sh("cat " + dir + "/p 2>/dev/null; [ -f " + dir + "/rc ] && { echo __RC__; cat " + dir + "/out; rm -rf " + dir + "; }; true").then(function (r) {
        var o = r.stdout || "", at = o.indexOf("__RC__"), m = /^\s*\d+ (\d+)/.exec(o);
        if (m) real = Math.max(real, Math.min(100, +m[1]));
        if (at >= 0) {
          real = 100; result = o.slice(at + 6).trim() || t("diag_empty");
        } else if (Date.now() - t0 > 120000) {
          out("cat " + dir + "/out 2>/dev/null").then(function (x) { slow = true; result = x || t("diag_empty"); });
        } else setTimeout(poll, 500);
      });
    }
    // Two frames first: the lodge is on the screen before the bridge is asked for anything.
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      tick();
      sh("[ -f " + PROBE + " ] || { echo __MISSING__; exit 0; }; find " + PERSIST + " -maxdepth 1 -name '.vfs_*' -mmin +10 -exec rm -rf {} +; mkdir -p " + dir +
        " || exit 1; s=$(command -v setsid); $s sh -c 'KL_PROGRESS=" + dir + "/p sh " + PROBE + " >" + dir +
        "/out 2>&1; echo $? >" + dir + "/rc' </dev/null >/dev/null 2>&1 & echo __STARTED__").then(function (r) {
        var o = r.stdout || "";
        if (r.code === 127) end(t("diag_nobridge"));
        else if (o.indexOf("__MISSING__") >= 0) end(t("diag_missing"));
        else if (o.indexOf("__STARTED__") < 0) end((r.stderr || "").trim() || t("diag_empty"));
        else poll();
      });
    }); });
  }
  function b64utf8(s) { try { return btoa(unescape(encodeURIComponent(s))); } catch (e) { return btoa(s); } }
  function fallbackCopy(s) {
    try {
      var ta = document.createElement("textarea");
      ta.value = s; ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.focus(); ta.select();
      var ok = document.execCommand("copy"); document.body.removeChild(ta); return ok;
    } catch (e) { return false; }
  }
  function copyText(s) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(s).then(function () { return true; }, function () { return fallbackCopy(s); });
    }
    return Promise.resolve(fallbackCopy(s));
  }
  function vfsCopy() {
    if (!lastVfs) return;
    copyText(lastVfs).then(function (ok) { toast(ok ? t("diag_copied") : t("err"), !ok); });
  }
  function vfsSave() {
    if (!lastVfs) return;
    var cmd = "mkdir -p /sdcard/Download; f=/sdcard/Download/krisusfs_vfs_$(date +%Y%m%d_%H%M%S).txt; " +
      "printf '%s' '" + b64utf8(lastVfs) + "' | base64 -d > \"$f\" 2>/dev/null && echo \"$f\"";
    out(cmd).then(function (p) { p = (p || "").trim(); toast(p ? (t("diag_saved") + " " + p) : t("err"), !p); });
  }

  function init() {
    applyI18n(); buildLangMenu(); updateLangCode(); buildToggles();

    function langMenu(open) { $("lang-menu").classList.toggle("open", open); $("btn-lang").setAttribute("aria-expanded", String(open)); }
    $("btn-lang").addEventListener("click", function (e) { e.stopPropagation(); langMenu(!$("lang-menu").classList.contains("open")); });
    document.addEventListener("click", function () { langMenu(false); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") langMenu(false); });
    $("btn-reload").addEventListener("click", function () { loadState(); toast(t("saved")); });
    (function () { var tg = $("tg-link"); if (tg) tg.addEventListener("click", function () { sh("am start -a android.intent.action.VIEW -d 'tg://resolve?domain=KRILIKD' >/dev/null 2>&1 || am start -a android.intent.action.VIEW -d 'https://t.me/KRILIKD' >/dev/null 2>&1"); }); })();
    $$(".tabbar button").forEach(function (b) { b.addEventListener("click", function () { setTab(b.getAttribute("data-tab")); }); });
    setTab("status");   // land on Status and apply its centred layout (not just HTML defaults)

    // Swipe left/right to move between the four tabs (parity with ASB). Only decisive horizontal
    // gestures count, so it never fights vertical scroll; drags that start on an editor, the
    // language menu or a slider are left to that control.
    (function () {
      var ORDER = ["status", "settings", "lists", "diag"];
      var x0 = null, y0 = null, t0 = 0, tracking = false, swiped = false;
      function cur() {
        for (var i = 0; i < ORDER.length; i++) { var v = $("v-" + ORDER[i]); if (v && !v.hidden) return i; }
        return 0;
      }
      document.addEventListener("touchstart", function (e) {
        // Clear the stray-tap latch per gesture: Chromium drops the trailing click once a touch
        // moves past the slop (a >=55px swipe always does), so a flag armed on the last swipe may
        // never have been consumed; without this reset it would swallow this new, deliberate tap.
        swiped = false;
        if (e.touches && e.touches.length > 1) { tracking = false; return; }
        var tg = e.target;
        if (tg && tg.closest && tg.closest("input,select,textarea,[type=range],.pop-menu")) {
          tracking = false; x0 = null; return;
        }
        var t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; t0 = Date.now(); tracking = true;
      }, { passive: true });
      document.addEventListener("touchend", function (e) {
        if (!tracking || x0 === null) return; tracking = false;
        var t = (e.changedTouches && e.changedTouches[0]) || e;
        var dx = t.clientX - x0, dy = t.clientY - y0, dt = Date.now() - t0; x0 = y0 = null;
        if (dt > 800 || Math.abs(dx) < 55 || Math.abs(dy) > Math.abs(dx) * 0.6) return;
        var i = cur(), ni = dx < 0 ? Math.min(ORDER.length - 1, i + 1) : Math.max(0, i - 1);
        // Arm on any tab-changing swipe (bar or content), so a trailing click never falls through
        // onto a control in the view just swapped in; touchstart re-arms per gesture.
        if (ni !== i) { swiped = true; setTab(ORDER[ni]); }
      }, { passive: true });
      // Swallow exactly one trailing click after a swipe, wherever it lands.
      document.addEventListener("click", function (e) {
        if (!swiped) return; swiped = false;
        e.stopPropagation(); e.preventDefault();
      }, true);
    })();

    requestAnimationFrame(fitBrand);
    window.addEventListener("resize", function () { fitBrand(); fitView(); });
    $("btn-uname-save").addEventListener("click", saveUname);
    $("btn-lists-save").addEventListener("click", saveLists);
    $("ta-keep").addEventListener("input", keepWarn);
    $("btn-log").addEventListener("click", function () {
      var box = $("logbox");
      if (!box.hidden) { box.hidden = true; return; }
      out("cat " + PERSIST + "/logs.txt 2>/dev/null; echo; cat " + PERSIST + "/log.txt 2>/dev/null").then(function (x) {
        box.textContent = x || "(empty — enable the debug log toggle)"; box.hidden = false;
      });
    });
    $("btn-vfs-run").addEventListener("click", vfsRun);
    $("btn-vfs-copy").addEventListener("click", vfsCopy);
    $("btn-vfs-save").addEventListener("click", vfsSave);

    loadState();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
