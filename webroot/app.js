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
      diag_sum_own: "Решать вам:", unsaved: "Есть несохранённые изменения.", b_revert: "Отменить изменения", reloaded: "Обновлено", log_empty: "(пусто: включите «Отладочный лог»)",
      save_err: "Не удалось записать списки, изменения остались на странице.",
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
      diag_sum_own: "Your choice:", unsaved: "There are unsaved changes.", b_revert: "Discard changes", reloaded: "Reloaded", log_empty: "(empty: turn on “Debug log”)",
      save_err: "The lists could not be written, your changes are still on the page.",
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
    "uk": {"brand_sub":"Всевидющий страж","motto":"Око Великого Архітектора пильнує — KriSUSFS стежить","loading":"Читання стану…","v_active":"ЗАХИСТ АКТИВНИЙ","v_partial":"ЧАСТКОВО","v_off":"НЕ ПРАЦЮЄ","d_active":"SUSFS підключено, ядро приховано","d_partial":"SUSFS відповідає, але ввімкнено не всі функції","d_off":"Ядро без підтримки SUSFS або модуль неактивний","c_state":"Стан","k_susfs":"SUSFS","k_variant":"Варіант","k_features":"Функції ядра","k_kernel":"Ядро","k_uname":"uname","k_boot":"Verified boot","k_marker":"Маркер ..5.u.S","c_core":"Основне приховування","c_props":"Завантажувач і властивості","c_adv":"Розширене","c_lists":"Власні шляхи","c_about":"Про модуль","f_uname_r":"uname kernel release","f_uname_v":"uname kernel version","b_save_uname":"Зберегти uname","b_save_lists":"Зберегти списки","b_log":"Показати лог","a_theme":"Тема","a_dark":"Темна","a_light":"Світла","a_glass":"Liquid Glass","a_lang":"Мова","a_reload":"Оновити","m_live":"Одразу","m_boot":"Після перезавантаження","applied":"Збережено й застосовано","pend":"Чекають перезавантаження:","lists_note":"Один шлях на рядок. Рядки, що починаються з #, ігноруються.","tab_status":"Статус","tab_settings":"Захист","tab_lists":"Списки","marker_clean":"чисто","marker_leak":"витік","saved":"Збережено","reboot_apply":"Збережено — застосується після перезавантаження","err":"Помилка","defer":"спуфінг властивостей передано KRINTEGRITY","owned":"задається в модулі","t_su_compat":"SU-сумісність","s_su_compat":"userspace su (функція ksud)","t_kernel_umount":"Kernel umount","s_kernel_umount":"ядро приховує маунти модулів","t_selinux_hide":"Приховати SELinux","s_selinux_hide":"маскувати правки KernelSU у політиці","t_hide_sus_mounts":"Приховати sus-маунти","s_hide_sus_mounts":"для процесів без root","t_avc_log_spoof":"Спуф AVC-логів","s_avc_log_spoof":"приховує домен 'su' від перелічення","t_spoof_uname":"Спуф uname","s_spoof_uname":"підміна kernel release/version","t_hide_ksu_dirs":"Чистити сліди KSU","s_hide_ksu_dirs":"теки менеджера + ..5.u.S на /sdcard","t_hide_adb_socket":"Приховати adb-сокет","s_hide_adb_socket":"/dev/socket/adbd","t_stock_tmp":"Стоковий /data/local/tmp","s_stock_tmp":"inode, власник і права як із заводу","t_hide_tool_traces":"Приховати сліди root-утиліт","s_hide_tool_traces":"Stryker, NoActive, Freezer та інші в /data","t_hide_tmp":"Приховати /data/local/tmp","s_hide_tmp":"вміст тимчасової теки","t_hide_sdcard":"Приховати /sdcard/Android","s_hide_sdcard":"нестандартні теки","t_hide_data_adb":"Приховати /data/adb","s_hide_data_adb":"головний слід root для застосунків","t_hide_zygisk_maps":"Приховати zygisk-карти","s_hide_zygisk_maps":".so модулів у /proc/self/maps","t_hide_module_mounts":"Приховати маунти модулів","s_hide_module_mounts":"sus_mount, без розмонтування (потрібен add_sus_mount)","t_hide_oplusex_overlays":"Приховати oplusex-оверлеї","s_hide_oplusex_overlays":"косметика Native Detector (потрібен add_sus_mount)","t_spoof_props":"Спуф властивостей","s_spoof_props":"verified boot, ro.debuggable…","t_spoof_patch_os":"Патч системи","s_spoof_patch_os":"ro.build.version.security_patch","t_spoof_patch_vendor":"Патч вендора","s_spoof_patch_vendor":"ro.vendor.build.security_patch","t_custom_uname":"Власний uname","s_custom_uname":"використовувати значення нижче","t_uid_filter":"UID-фільтр","s_uid_filter":"пріоритетний фільтр для всіх застосунків","t_disable_child_restrict":"Зняти ліміт процесів","s_disable_child_restrict":"phantom process monitor","t_hide_oem_unlock":"Приховати OEM-unlock","s_hide_oem_unlock":"стан розблокування","t_shrink_log":"Стиснути logcat","s_shrink_log":"буфер 256K","t_debug_log":"Налагоджувальний лог","s_debug_log":"susfs enable_log + logs.txt","t_hide_recovery":"Приховати сліди рекавері","s_hide_recovery":"теки TWRP / OrangeFox на /sdcard","t_hide_rom_traces":"Приховати сліди кастомної ROM","s_hide_rom_traces":"addon.d та init-скрипти lineage","t_hide_module_loops":"Приховати loop модулів","s_hide_module_loops":"/proc/fs/*/loop образу модулів","t_spoof_cmdline":"Спуф bootconfig","s_spoof_cmdline":"verifiedbootstate і device_state у /proc","t_hide_tool_uids":"Приховати UID root-утиліт","s_hide_tool_uids":"запущений менеджер або утиліта не відповідає на getpriority","f_uid":"UID root-утиліт: пакети","n_uid":"По одному пакету в рядку, на додачу до вбудованого списку. Працює разом із «Приховати UID root-утиліт»: ховає від getpriority, але не сам пакет.","f_keep":"Залишити видимими","n_keep":"Винятки з автоматичного приховування в /data/local/tmp і на /sdcard: повний шлях, можна * і ?. Усе, що тут указано, побачать і детектори.","w_keep":"Занадто широкий шаблон: /* наприкінці вимикає приховування всієї теки, а одиночна * не діє.","n_umount":"Діє лише на застосунки, для яких у root-менеджері ввімкнено «Розмонтувати модулі» (Umount modules), і на ізольовані процеси.","feat_sub":"Увімкнені функції SUSFS у ядрі","tab_diag":"Перевірка","c_diag":"Діагностика","diag_desc":"Перевірка VFS-метаданих лише на читання: шукає розбіжності st_dev, overlay-бекенди та UID-розриви, за якими детектори ловлять маунти. Нічого не змінює.","diag_run":"Запустити перевірку","diag_copy":"Копіювати","diag_save":"У Download","diag_s1":"Закладаю перший камінь: файли модулів","diag_s2":"Звіряю рівнем: сусіди по каталогу","diag_s3":"Відмірюю циркулем: точки монтування","diag_s4":"Дивлюся чужими очима: звичайний користувач","diag_s5":"Перевіряю кутником: прив'язки ASB","diag_s6":"Рахую братів ложі: процеси й пакети","diag_s7":"Ставлю печатку: SELinux і маунти root","diag_done":"Око відкрито","diag_sec":"с","diag_sum_ok":"Уваги ніщо не потребує.","diag_sum_warn":"Варте уваги:","diag_sum_fine":"уже вирівняно:","diag_slow":"Перевірка не завершилася за дві хвилини. Нижче те, що вона встигла зібрати.","diag_copied":"Скопійовано","diag_saved":"Звіт збережено:","diag_missing":"Скрипт перевірки не знайдено в модулі.","diag_nobridge":"Немає root-моста: відкрийте WebUI у root-менеджері.","diag_empty":"Порожній вивід.","t_hide_dex_maps":"Приховати dex/odex-карти","s_hide_dex_maps":"dex/oat/vdex/art модулів у /proc/self/maps (потрібен add_sus_map)","t_hide_overlay_idmap":"Приховати idmap оверлея","s_hide_overlay_idmap":"косметика для Native Detector «injection» (потрібен add_sus_map)","diag_sum_own":"Вирішувати вам:","unsaved":"Є незбережені зміни.","b_revert":"Скасувати зміни","reloaded":"Оновлено","log_empty":"(порожньо: увімкніть журнал налагодження)","save_err":"Не вдалося записати списки, зміни лишилися на сторінці."},
    "de": {"brand_sub":"Allsehende Wacht","motto":"Das Auge des Großen Architekten ist wachsam — KriSUSFS wacht","loading":"Zustand wird gelesen…","v_active":"SCHUTZ AKTIV","v_partial":"TEILWEISE","v_off":"FUNKTIONIERT NICHT","d_active":"SUSFS eingebunden, Kernel verborgen","d_partial":"SUSFS antwortet, aber nicht alle Funktionen sind aktiv","d_off":"Kernel ohne SUSFS-Unterstützung oder Modul inaktiv","c_state":"Zustand","k_susfs":"SUSFS","k_variant":"Variante","k_features":"Kernel-Funktionen","k_kernel":"Kernel","k_uname":"uname","k_boot":"Verified boot","k_marker":"..5.u.S-Marker","c_core":"Grundlegendes Verbergen","c_props":"Bootloader & Eigenschaften","c_adv":"Erweitert","c_lists":"Eigene Pfade","c_about":"Über das Modul","f_uname_r":"uname kernel release","f_uname_v":"uname kernel version","b_save_uname":"uname speichern","b_save_lists":"Listen speichern","b_log":"Log anzeigen","a_theme":"Design","a_dark":"Dunkel","a_light":"Hell","a_glass":"Liquid Glass","a_lang":"Sprache","a_reload":"Neu laden","m_live":"Sofort","m_boot":"Nach Neustart","applied":"Gespeichert und angewendet","pend":"Warten auf Neustart:","lists_note":"Ein Pfad pro Zeile. Zeilen mit # werden ignoriert.","tab_status":"Status","tab_settings":"Schutz","tab_lists":"Listen","marker_clean":"sauber","marker_leak":"Leck","saved":"Gespeichert","reboot_apply":"Gespeichert — wird nach Neustart wirksam","err":"Fehler","defer":"Eigenschaften-Spoofing an KRINTEGRITY delegiert","owned":"im Modul festgelegt","t_su_compat":"SU-Kompatibilität","s_su_compat":"userspace su (ksud-Funktion)","t_kernel_umount":"Kernel umount","s_kernel_umount":"Kernel verbirgt Modul-Mounts","t_selinux_hide":"SELinux verbergen","s_selinux_hide":"KernelSU-Richtlinienänderungen maskieren","t_hide_sus_mounts":"sus-Mounts verbergen","s_hide_sus_mounts":"vor Nicht-root-Prozessen","t_avc_log_spoof":"AVC-Log spoofen","s_avc_log_spoof":"verbirgt die 'su'-Domain vor der Auflistung","t_spoof_uname":"uname spoofen","s_spoof_uname":"kernel release/version fälschen","t_hide_ksu_dirs":"KSU-Spuren tilgen","s_hide_ksu_dirs":"Manager-Verzeichnisse + ..5.u.S auf /sdcard","t_hide_adb_socket":"adb-Socket verbergen","s_hide_adb_socket":"/dev/socket/adbd","t_stock_tmp":"/data/local/tmp wie ab Werk","s_stock_tmp":"Inode, Besitzer und Rechte wie original","t_hide_tool_traces":"Spuren von Root-Tools verbergen","s_hide_tool_traces":"Stryker, NoActive, Freezer u. a. in /data","t_hide_tmp":"/data/local/tmp verbergen","s_hide_tmp":"Inhalt des Temp-Ordners","t_hide_sdcard":"/sdcard/Android verbergen","s_hide_sdcard":"Nicht-Standard-Ordner","t_hide_data_adb":"/data/adb verbergen","s_hide_data_adb":"auffälligste root-Spur für Apps","t_hide_zygisk_maps":"zygisk-Maps verbergen","s_hide_zygisk_maps":"Modul-.so in /proc/self/maps","t_hide_module_mounts":"Modul-Mounts verbergen","s_hide_module_mounts":"sus_mount, kein Aushängen (benötigt add_sus_mount)","t_hide_oplusex_overlays":"oplusex-Overlays verbergen","s_hide_oplusex_overlays":"Kosmetik für Native Detector (benötigt add_sus_mount)","t_spoof_props":"Eigenschaften spoofen","s_spoof_props":"verified boot, ro.debuggable…","t_spoof_patch_os":"System-Patch","s_spoof_patch_os":"ro.build.version.security_patch","t_spoof_patch_vendor":"Vendor-Patch","s_spoof_patch_vendor":"ro.vendor.build.security_patch","t_custom_uname":"Eigener uname","s_custom_uname":"Werte unten verwenden","t_uid_filter":"UID-Filter","s_uid_filter":"Prioritätsfilter für alle Apps","t_disable_child_restrict":"Prozesslimit aufheben","s_disable_child_restrict":"phantom process monitor","t_hide_oem_unlock":"OEM-unlock verbergen","s_hide_oem_unlock":"Status der Entsperrung","t_shrink_log":"logcat verkleinern","s_shrink_log":"256K-Puffer","t_debug_log":"Debug-Log","s_debug_log":"susfs enable_log + logs.txt","t_hide_recovery":"Recovery-Spuren verbergen","s_hide_recovery":"TWRP-/OrangeFox-Ordner auf /sdcard","t_hide_rom_traces":"Custom-ROM-Spuren verbergen","s_hide_rom_traces":"addon.d und lineage-Init-Skripte","t_hide_module_loops":"Modul-Loops verbergen","s_hide_module_loops":"/proc/fs/*/loop des Modul-Images","t_spoof_cmdline":"bootconfig spoofen","s_spoof_cmdline":"verifiedbootstate und device_state in /proc","t_hide_tool_uids":"UIDs von Root-Tools verbergen","s_hide_tool_uids":"laufende Manager und Tools antworten nicht auf getpriority","f_uid":"UIDs von Root-Tools: Pakete","n_uid":"Ein Paket pro Zeile, zusätzlich zur eingebauten Liste. Wirkt zusammen mit „UIDs von Root-Tools verbergen“: verbirgt vor getpriority, nicht das Paket selbst.","f_keep":"Sichtbar lassen","n_keep":"Ausnahmen vom automatischen Verbergen in /data/local/tmp und auf /sdcard: voller Pfad, * und ? erlaubt. Alles hier Genannte sehen auch Detektoren.","w_keep":"Muster zu weit: /* am Ende schaltet das Verbergen des ganzen Ordners ab, ein einzelnes * wirkt nicht.","n_umount":"Gilt nur für Apps, bei denen im Root-Manager „Umount modules“ aktiv ist, und für isolierte Prozesse.","feat_sub":"Aktive SUSFS-Funktionen im Kernel","tab_diag":"Prüfung","c_diag":"Diagnose","diag_desc":"Reine Leseprüfung der VFS-Metadaten: sucht abweichende st_dev, Overlay-Backends und UID-Lücken, an denen Detektoren Mounts erkennen. Ändert nichts.","diag_run":"Prüfung starten","diag_copy":"Kopieren","diag_save":"In Download","diag_s1":"Der erste Stein: Moduldateien","diag_s2":"Mit der Wasserwaage: Nachbarn im Ordner","diag_s3":"Mit dem Zirkel: Mountpunkte","diag_s4":"Mit fremden Augen: ein normaler Nutzer","diag_s5":"Mit dem Winkelmaß: ASB-Binds","diag_s6":"Die Brüder zählen: Prozesse und Pakete","diag_s7":"Das Siegel setzen: SELinux und Root-Mounts","diag_done":"Das Auge ist offen","diag_sec":"s","diag_sum_ok":"Nichts erfordert Aufmerksamkeit.","diag_sum_warn":"Beachtenswert:","diag_sum_fine":"bereits angeglichen:","diag_slow":"Die Prüfung wurde in zwei Minuten nicht fertig. Unten steht, was sie gesammelt hat.","diag_copied":"Kopiert","diag_saved":"Bericht gespeichert:","diag_missing":"Prüfskript im Modul nicht gefunden.","diag_nobridge":"Keine Root-Brücke: WebUI in einem Root-Manager öffnen.","diag_empty":"Leere Ausgabe.","t_hide_dex_maps":"dex/odex-Maps verbergen","s_hide_dex_maps":"dex/oat/vdex/art der Module in /proc/self/maps (braucht add_sus_map)","t_hide_overlay_idmap":"Overlay-idmap verbergen","s_hide_overlay_idmap":"Kosmetik gegen „injection“ im Native Detector (braucht add_sus_map)","diag_sum_own":"Ihre Entscheidung:","unsaved":"Es gibt ungespeicherte Änderungen.","b_revert":"Änderungen verwerfen","reloaded":"Neu geladen","log_empty":"(leer: Debug-Log einschalten)","save_err":"Die Listen konnten nicht geschrieben werden, die Änderungen stehen noch auf der Seite."},
    "es": {"brand_sub":"Guardián que todo lo ve","motto":"El Ojo del Gran Arquitecto vigila — KriSUSFS observa","loading":"Leyendo estado…","v_active":"GUARDIÁN ACTIVO","v_partial":"PARCIAL","v_off":"NO FUNCIONA","d_active":"SUSFS conectado, núcleo oculto","d_partial":"SUSFS responde, pero no todas las funciones están activas","d_off":"El núcleo no tiene SUSFS o el módulo está inactivo","c_state":"Estado","k_susfs":"SUSFS","k_variant":"Variante","k_features":"Funciones del núcleo","k_kernel":"Núcleo","k_uname":"uname","k_boot":"Verified boot","k_marker":"Marcador ..5.u.S","c_core":"Ocultación principal","c_props":"Bootloader y propiedades","c_adv":"Avanzado","c_lists":"Rutas personalizadas","c_about":"Acerca de","f_uname_r":"uname kernel release","f_uname_v":"uname kernel version","b_save_uname":"Guardar uname","b_save_lists":"Guardar listas","b_log":"Mostrar registro","a_theme":"Tema","a_dark":"Oscuro","a_light":"Claro","a_glass":"Liquid Glass","a_lang":"Idioma","a_reload":"Actualizar","m_live":"Al instante","m_boot":"Tras reiniciar","applied":"Guardado y aplicado","pend":"Pendientes de reinicio:","lists_note":"Una ruta por línea. Las líneas que empiezan con # se ignoran.","tab_status":"Estado","tab_settings":"Guardián","tab_lists":"Listas","marker_clean":"limpio","marker_leak":"fuga","saved":"Guardado","reboot_apply":"Guardado — se aplica tras reiniciar","err":"Error","defer":"falsificación de propiedades delegada a KRINTEGRITY","owned":"definido en el módulo","t_su_compat":"Compatibilidad SU","s_su_compat":"su en espacio de usuario (función de ksud)","t_kernel_umount":"umount del núcleo","s_kernel_umount":"el núcleo oculta los montajes de módulos","t_selinux_hide":"Ocultar SELinux","s_selinux_hide":"enmascara las modificaciones de política de KernelSU","t_hide_sus_mounts":"Ocultar montajes sus","s_hide_sus_mounts":"para procesos sin root","t_avc_log_spoof":"Falsificar registro AVC","s_avc_log_spoof":"oculta el dominio 'su' de la enumeración","t_spoof_uname":"Falsificar uname","s_spoof_uname":"falsifica kernel release/version","t_hide_ksu_dirs":"Limpiar rastros de KSU","s_hide_ksu_dirs":"carpetas del gestor + ..5.u.S en /sdcard","t_hide_adb_socket":"Ocultar socket adb","s_hide_adb_socket":"/dev/socket/adbd","t_stock_tmp":"/data/local/tmp de fábrica","s_stock_tmp":"inode, propietario y permisos originales","t_hide_tool_traces":"Ocultar rastros de herramientas root","s_hide_tool_traces":"Stryker, NoActive, Freezer y otros en /data","t_hide_tmp":"Ocultar /data/local/tmp","s_hide_tmp":"contenido de la carpeta temporal","t_hide_sdcard":"Ocultar /sdcard/Android","s_hide_sdcard":"carpetas no estándar","t_hide_data_adb":"Ocultar /data/adb","s_hide_data_adb":"el principal indicio de root visible para las apps","t_hide_zygisk_maps":"Ocultar mapas de zygisk","s_hide_zygisk_maps":".so de módulos en /proc/self/maps","t_hide_module_mounts":"Ocultar montajes de módulos","s_hide_module_mounts":"sus_mount, sin desmontar (necesita add_sus_mount)","t_hide_oplusex_overlays":"Ocultar overlays oplusex","s_hide_oplusex_overlays":"cosmético para Native Detector (necesita add_sus_mount)","t_spoof_props":"Falsificar propiedades","s_spoof_props":"verified boot, ro.debuggable…","t_spoof_patch_os":"Parche del sistema","s_spoof_patch_os":"ro.build.version.security_patch","t_spoof_patch_vendor":"Parche del proveedor","s_spoof_patch_vendor":"ro.vendor.build.security_patch","t_custom_uname":"uname personalizado","s_custom_uname":"usar los valores de abajo","t_uid_filter":"Filtro UID","s_uid_filter":"filtro prioritario para todas las apps","t_disable_child_restrict":"Quitar límite de procesos","s_disable_child_restrict":"phantom process monitor","t_hide_oem_unlock":"Ocultar desbloqueo OEM","s_hide_oem_unlock":"estado del interruptor de desbloqueo","t_shrink_log":"Reducir logcat","s_shrink_log":"búfer de 256K","t_debug_log":"Registro de depuración","s_debug_log":"susfs enable_log + logs.txt","t_hide_recovery":"Ocultar rastros de recovery","s_hide_recovery":"carpetas TWRP / OrangeFox en /sdcard","t_hide_rom_traces":"Ocultar rastros de ROM personalizada","s_hide_rom_traces":"addon.d y scripts init de lineage","t_hide_module_loops":"Ocultar loops de módulos","s_hide_module_loops":"/proc/fs/*/loop de la imagen de módulos","t_spoof_cmdline":"Falsificar bootconfig","s_spoof_cmdline":"verifiedbootstate y device_state en /proc","t_hide_tool_uids":"Ocultar UID de herramientas root","s_hide_tool_uids":"un gestor o herramienta en marcha no responde a getpriority","f_uid":"UID de herramientas root: paquetes","n_uid":"Un paquete por línea, además de la lista integrada. Funciona con «Ocultar UID de herramientas root»: oculta ante getpriority, no el paquete.","f_keep":"Dejar visibles","n_keep":"Excepciones del ocultamiento automático en /data/local/tmp y /sdcard: ruta completa, se admiten * y ?. Los detectores también verán lo que se indique aquí.","w_keep":"Patrón demasiado amplio: /* al final desactiva el ocultamiento de toda la carpeta, y un * solo no tiene efecto.","n_umount":"Solo actúa sobre apps con «Umount modules» activado en el gestor root y sobre procesos aislados.","feat_sub":"Funciones de SUSFS activas en el núcleo","tab_diag":"Prueba","c_diag":"Diagnóstico","diag_desc":"Comprobación de metadatos VFS, solo de lectura: busca diferencias de st_dev, backends overlay y huecos de UID con los que los detectores descubren montajes. No cambia nada.","diag_run":"Iniciar comprobación","diag_copy":"Copiar","diag_save":"A Download","diag_s1":"Coloco la primera piedra: archivos de módulos","diag_s2":"Compruebo con el nivel: vecinos de carpeta","diag_s3":"Mido con el compás: puntos de montaje","diag_s4":"Miro con otros ojos: un usuario común","diag_s5":"Pruebo con la escuadra: binds de ASB","diag_s6":"Cuento a los hermanos: procesos y paquetes","diag_s7":"Pongo el sello: SELinux y montajes root","diag_done":"El Ojo está abierto","diag_sec":"s","diag_sum_ok":"Nada requiere atención.","diag_sum_warn":"Merece atención:","diag_sum_fine":"ya alineado:","diag_slow":"La comprobación no terminó en dos minutos. Abajo está lo que reunió.","diag_copied":"Copiado","diag_saved":"Informe guardado:","diag_missing":"No se encontró el script de comprobación en el módulo.","diag_nobridge":"Sin puente root: abre la WebUI en un gestor root.","diag_empty":"Salida vacía.","t_hide_dex_maps":"Ocultar mapas dex/odex","s_hide_dex_maps":"dex/oat/vdex/art de módulos en /proc/self/maps (requiere add_sus_map)","t_hide_overlay_idmap":"Ocultar idmap de overlay","s_hide_overlay_idmap":"cosmético para «injection» de Native Detector (requiere add_sus_map)","diag_sum_own":"Usted decide:","unsaved":"Hay cambios sin guardar.","b_revert":"Descartar cambios","reloaded":"Actualizado","log_empty":"(vacío: active el registro de depuración)","save_err":"No se pudieron escribir las listas; los cambios siguen en la página."},
    "fr": {"brand_sub":"Gardien qui voit tout","motto":"L’Œil du Grand Architecte veille — KriSUSFS observe","loading":"Lecture de l'état…","v_active":"GARDIEN ACTIF","v_partial":"PARTIEL","v_off":"NE FONCTIONNE PAS","d_active":"SUSFS connecté, noyau caché","d_partial":"SUSFS répond mais toutes les fonctions ne sont pas activées","d_off":"Le noyau n'a pas SUSFS ou le module est inactif","c_state":"État","k_susfs":"SUSFS","k_variant":"Variante","k_features":"Fonctions du noyau","k_kernel":"Noyau","k_uname":"uname","k_boot":"Verified boot","k_marker":"Marqueur ..5.u.S","c_core":"Masquage principal","c_props":"Bootloader et propriétés","c_adv":"Avancé","c_lists":"Chemins personnalisés","c_about":"À propos","f_uname_r":"uname kernel release","f_uname_v":"uname kernel version","b_save_uname":"Enregistrer uname","b_save_lists":"Enregistrer les listes","b_log":"Afficher le journal","a_theme":"Thème","a_dark":"Sombre","a_light":"Clair","a_glass":"Liquid Glass","a_lang":"Langue","a_reload":"Actualiser","m_live":"Immédiat","m_boot":"Après redémarrage","applied":"Enregistré et appliqué","pend":"En attente de redémarrage :","lists_note":"Un chemin par ligne. Les lignes commençant par # sont ignorées.","tab_status":"État","tab_settings":"Gardien","tab_lists":"Listes","marker_clean":"propre","marker_leak":"fuite","saved":"Enregistré","reboot_apply":"Enregistré — s'applique après redémarrage","err":"Erreur","defer":"falsification des propriétés déléguée à KRINTEGRITY","owned":"défini dans le module","t_su_compat":"Compatibilité SU","s_su_compat":"su en espace utilisateur (fonctionnalité de ksud)","t_kernel_umount":"umount du noyau","s_kernel_umount":"le noyau masque les montages de modules","t_selinux_hide":"Masquer SELinux","s_selinux_hide":"masque les modifications de politique KernelSU","t_hide_sus_mounts":"Masquer les montages sus","s_hide_sus_mounts":"pour les processus sans root","t_avc_log_spoof":"Falsifier le journal AVC","s_avc_log_spoof":"masque le domaine 'su' de l'énumération","t_spoof_uname":"Falsifier uname","s_spoof_uname":"falsifie kernel release/version","t_hide_ksu_dirs":"Nettoyer les traces KSU","s_hide_ksu_dirs":"dossiers du gestionnaire + ..5.u.S sur /sdcard","t_hide_adb_socket":"Masquer le socket adb","s_hide_adb_socket":"/dev/socket/adbd","t_stock_tmp":"/data/local/tmp d’origine","s_stock_tmp":"inode, propriétaire et droits d’usine","t_hide_tool_traces":"Masquer les traces d’outils root","s_hide_tool_traces":"Stryker, NoActive, Freezer et autres dans /data","t_hide_tmp":"Masquer /data/local/tmp","s_hide_tmp":"contenu du dossier temporaire","t_hide_sdcard":"Masquer /sdcard/Android","s_hide_sdcard":"dossiers non standard","t_hide_data_adb":"Masquer /data/adb","s_hide_data_adb":"le principal indice de root visible par les applis","t_hide_zygisk_maps":"Masquer les maps de zygisk","s_hide_zygisk_maps":".so des modules dans /proc/self/maps","t_hide_module_mounts":"Masquer les montages de modules","s_hide_module_mounts":"sus_mount, sans démontage (nécessite add_sus_mount)","t_hide_oplusex_overlays":"Masquer les overlays oplusex","s_hide_oplusex_overlays":"cosmétique pour Native Detector (nécessite add_sus_mount)","t_spoof_props":"Falsifier les propriétés","s_spoof_props":"verified boot, ro.debuggable…","t_spoof_patch_os":"Correctif système","s_spoof_patch_os":"ro.build.version.security_patch","t_spoof_patch_vendor":"Correctif fournisseur","s_spoof_patch_vendor":"ro.vendor.build.security_patch","t_custom_uname":"uname personnalisé","s_custom_uname":"utiliser les valeurs ci-dessous","t_uid_filter":"Filtre UID","s_uid_filter":"filtre prioritaire pour toutes les applis","t_disable_child_restrict":"Lever la limite de processus","s_disable_child_restrict":"phantom process monitor","t_hide_oem_unlock":"Masquer le déverrouillage OEM","s_hide_oem_unlock":"état de l'interrupteur de déverrouillage","t_shrink_log":"Réduire logcat","s_shrink_log":"tampon de 256K","t_debug_log":"Journal de débogage","s_debug_log":"susfs enable_log + logs.txt","t_hide_recovery":"Masquer les traces de recovery","s_hide_recovery":"dossiers TWRP / OrangeFox sur /sdcard","t_hide_rom_traces":"Masquer les traces de ROM custom","s_hide_rom_traces":"addon.d et scripts init lineage","t_hide_module_loops":"Masquer les loops des modules","s_hide_module_loops":"/proc/fs/*/loop de l'image des modules","t_spoof_cmdline":"Usurper bootconfig","s_spoof_cmdline":"verifiedbootstate et device_state dans /proc","t_hide_tool_uids":"Masquer les UID des outils root","s_hide_tool_uids":"un gestionnaire ou outil actif ne répond pas à getpriority","f_uid":"UID des outils root : paquets","n_uid":"Un paquet par ligne, en plus de la liste intégrée. Agit avec « Masquer les UID des outils root » : masque pour getpriority, pas le paquet lui-même.","f_keep":"Laisser visibles","n_keep":"Exceptions au masquage automatique dans /data/local/tmp et sur /sdcard : chemin complet, * et ? admis. Les détecteurs verront aussi tout ce qui figure ici.","w_keep":"Motif trop large : /* à la fin désactive le masquage de tout le dossier, et un * seul est sans effet.","n_umount":"N’agit que sur les applis pour lesquelles « Umount modules » est activé dans le gestionnaire root, et sur les processus isolés.","feat_sub":"Fonctions SUSFS actives dans le noyau","tab_diag":"Examen","c_diag":"Diagnostic","diag_desc":"Examen des métadonnées VFS en lecture seule : cherche les écarts de st_dev, les backends overlay et les trous d'UID qui trahissent les montages. Ne change rien.","diag_run":"Lancer l'examen","diag_copy":"Copier","diag_save":"Vers Download","diag_s1":"Je pose la première pierre : fichiers des modules","diag_s2":"Je vérifie au niveau : voisins du dossier","diag_s3":"Je mesure au compas : points de montage","diag_s4":"Je regarde avec d'autres yeux : un simple utilisateur","diag_s5":"Je contrôle à l'équerre : binds d'ASB","diag_s6":"Je compte les frères : processus et paquets","diag_s7":"J'appose le sceau : SELinux et montages root","diag_done":"L'Œil est ouvert","diag_sec":"s","diag_sum_ok":"Rien ne demande d'attention.","diag_sum_warn":"À examiner :","diag_sum_fine":"déjà aligné :","diag_slow":"L'examen n'a pas fini en deux minutes. Voici ce qu'il a recueilli.","diag_copied":"Copié","diag_saved":"Rapport enregistré :","diag_missing":"Script d'examen introuvable dans le module.","diag_nobridge":"Pas de pont root : ouvrez la WebUI dans un gestionnaire root.","diag_empty":"Sortie vide.","t_hide_dex_maps":"Masquer les maps dex/odex","s_hide_dex_maps":"dex/oat/vdex/art des modules dans /proc/self/maps (exige add_sus_map)","t_hide_overlay_idmap":"Masquer l'idmap d'overlay","s_hide_overlay_idmap":"cosmétique pour « injection » de Native Detector (exige add_sus_map)","diag_sum_own":"À vous de choisir :","unsaved":"Des modifications ne sont pas enregistrées.","b_revert":"Annuler les modifications","reloaded":"Actualisé","log_empty":"(vide : activez le journal de débogage)","save_err":"Impossible d'écrire les listes, vos modifications sont toujours sur la page."},
    "it": {"brand_sub":"Guardia Onniveggente","motto":"L’Occhio del Grande Architetto veglia — KriSUSFS osserva","loading":"Lettura dello stato…","v_active":"GUARDIA ATTIVA","v_partial":"PARZIALE","v_off":"NON FUNZIONA","d_active":"SUSFS collegato, kernel nascosto","d_partial":"SUSFS risponde ma non tutte le funzioni sono attive","d_off":"Il kernel non supporta SUSFS o il modulo è inattivo","c_state":"Stato","k_susfs":"SUSFS","k_variant":"Variante","k_features":"Funzioni del kernel","k_kernel":"Kernel","k_uname":"uname","k_boot":"Verified boot","k_marker":"Marcatore ..5.u.S","c_core":"Occultamento di base","c_props":"Bootloader e proprietà","c_adv":"Avanzate","c_lists":"Percorsi personalizzati","c_about":"Informazioni","f_uname_r":"uname kernel release","f_uname_v":"uname kernel version","b_save_uname":"Salva uname","b_save_lists":"Salva elenchi","b_log":"Mostra log","a_theme":"Tema","a_dark":"Scuro","a_light":"Chiaro","a_glass":"Liquid Glass","a_lang":"Lingua","a_reload":"Aggiorna","m_live":"Subito","m_boot":"Dopo il riavvio","applied":"Salvato e applicato","pend":"In attesa di riavvio:","lists_note":"Un percorso per riga. Le righe che iniziano con # vengono ignorate.","tab_status":"Stato","tab_settings":"Guardia","tab_lists":"Elenchi","marker_clean":"pulito","marker_leak":"falla","saved":"Salvato","reboot_apply":"Salvato — attivo dopo il riavvio","err":"Errore","defer":"spoofing delle proprietà delegato a KRINTEGRITY","owned":"impostato nel modulo","t_su_compat":"Compatibilità SU","s_su_compat":"su userspace (funzione ksud)","t_kernel_umount":"Umount del kernel","s_kernel_umount":"il kernel nasconde i mount dei moduli","t_selinux_hide":"Nascondi SELinux","s_selinux_hide":"maschera le modifiche alle policy di KernelSU","t_hide_sus_mounts":"Nascondi mount sus","s_hide_sus_mounts":"dai processi senza root","t_avc_log_spoof":"Spoof log AVC","s_avc_log_spoof":"nasconde il dominio 'su' dall'enumerazione","t_spoof_uname":"Spoof uname","s_spoof_uname":"falsifica kernel release/version","t_hide_ksu_dirs":"Cancella tracce KSU","s_hide_ksu_dirs":"cartelle del manager + ..5.u.S su /sdcard","t_hide_adb_socket":"Nascondi socket adb","s_hide_adb_socket":"/dev/socket/adbd","t_stock_tmp":"/data/local/tmp originale","s_stock_tmp":"inode, proprietario e permessi di fabbrica","t_hide_tool_traces":"Nascondi tracce di strumenti root","s_hide_tool_traces":"Stryker, NoActive, Freezer e altri in /data","t_hide_tmp":"Nascondi /data/local/tmp","s_hide_tmp":"contenuto della cartella temporanea","t_hide_sdcard":"Nascondi /sdcard/Android","s_hide_sdcard":"cartelle non standard","t_hide_data_adb":"Nascondi /data/adb","s_hide_data_adb":"la spia di root n.1 visibile alle app","t_hide_zygisk_maps":"Nascondi mappe zygisk","s_hide_zygisk_maps":"le .so dei moduli in /proc/self/maps","t_hide_module_mounts":"Nascondi mount dei moduli","s_hide_module_mounts":"sus_mount, senza smontaggio (richiede add_sus_mount)","t_hide_oplusex_overlays":"Nascondi overlay oplusex","s_hide_oplusex_overlays":"cosmetico per Native Detector (richiede add_sus_mount)","t_spoof_props":"Spoof proprietà","s_spoof_props":"verified boot, ro.debuggable…","t_spoof_patch_os":"Patch di sistema","s_spoof_patch_os":"ro.build.version.security_patch","t_spoof_patch_vendor":"Patch del vendor","s_spoof_patch_vendor":"ro.vendor.build.security_patch","t_custom_uname":"uname personalizzato","s_custom_uname":"usa i valori sottostanti","t_uid_filter":"Filtro UID","s_uid_filter":"filtro prioritario per tutte le app","t_disable_child_restrict":"Rimuovi il limite dei processi","s_disable_child_restrict":"phantom process monitor","t_hide_oem_unlock":"Nascondi sblocco OEM","s_hide_oem_unlock":"stato dell'interruttore di sblocco","t_shrink_log":"Riduci logcat","s_shrink_log":"buffer da 256K","t_debug_log":"Log di debug","s_debug_log":"susfs enable_log + logs.txt","t_hide_recovery":"Nascondi tracce della recovery","s_hide_recovery":"cartelle TWRP / OrangeFox su /sdcard","t_hide_rom_traces":"Nascondi tracce di ROM custom","s_hide_rom_traces":"addon.d e script init lineage","t_hide_module_loops":"Nascondi loop dei moduli","s_hide_module_loops":"/proc/fs/*/loop dell'immagine dei moduli","t_spoof_cmdline":"Falsifica bootconfig","s_spoof_cmdline":"verifiedbootstate e device_state in /proc","t_hide_tool_uids":"Nascondi UID degli strumenti root","s_hide_tool_uids":"un gestore o strumento attivo non risponde a getpriority","f_uid":"UID degli strumenti root: pacchetti","n_uid":"Un pacchetto per riga, oltre all’elenco integrato. Agisce con «Nascondi UID degli strumenti root»: nasconde a getpriority, non il pacchetto stesso.","f_keep":"Lascia visibili","n_keep":"Eccezioni all’occultamento automatico in /data/local/tmp e su /sdcard: percorso completo, * e ? ammessi. Anche i rilevatori vedranno ciò che è indicato qui.","w_keep":"Schema troppo ampio: /* alla fine disattiva l’occultamento dell’intera cartella, e un * da solo non ha effetto.","n_umount":"Agisce solo sulle app con «Umount modules» attivo nel gestore root e sui processi isolati.","feat_sub":"Funzioni SUSFS attive nel kernel","tab_diag":"Verifica","c_diag":"Diagnostica","diag_desc":"Verifica dei metadati VFS in sola lettura: cerca differenze di st_dev, backend overlay e buchi di UID con cui i rilevatori scoprono i mount. Non cambia nulla.","diag_run":"Avvia verifica","diag_copy":"Copia","diag_save":"In Download","diag_s1":"Poso la prima pietra: file dei moduli","diag_s2":"Controllo con la livella: vicini di cartella","diag_s3":"Misuro col compasso: punti di mount","diag_s4":"Guardo con altri occhi: un utente comune","diag_s5":"Provo con la squadra: bind di ASB","diag_s6":"Conto i fratelli: processi e pacchetti","diag_s7":"Appongo il sigillo: SELinux e mount root","diag_done":"L'Occhio è aperto","diag_sec":"s","diag_sum_ok":"Niente richiede attenzione.","diag_sum_warn":"Da controllare:","diag_sum_fine":"già allineato:","diag_slow":"La verifica non è finita in due minuti. Sotto c'è ciò che ha raccolto.","diag_copied":"Copiato","diag_saved":"Rapporto salvato:","diag_missing":"Script di verifica non trovato nel modulo.","diag_nobridge":"Nessun ponte root: apri la WebUI in un gestore root.","diag_empty":"Output vuoto.","t_hide_dex_maps":"Nascondi mappe dex/odex","s_hide_dex_maps":"dex/oat/vdex/art dei moduli in /proc/self/maps (serve add_sus_map)","t_hide_overlay_idmap":"Nascondi idmap dell'overlay","s_hide_overlay_idmap":"estetica per «injection» di Native Detector (serve add_sus_map)","diag_sum_own":"Decidi tu:","unsaved":"Ci sono modifiche non salvate.","b_revert":"Annulla modifiche","reloaded":"Aggiornato","log_empty":"(vuoto: attiva il log di debug)","save_err":"Impossibile scrivere gli elenchi, le modifiche sono ancora nella pagina."},
    "pt": {"brand_sub":"Guarda Onividente","motto":"O Olho do Grande Arquiteto vigia — KriSUSFS observa","loading":"Lendo o estado…","v_active":"GUARDA ATIVA","v_partial":"PARCIAL","v_off":"NÃO FUNCIONA","d_active":"SUSFS conectado, kernel oculto","d_partial":"SUSFS responde, mas nem todos os recursos estão ativos","d_off":"O kernel não tem SUSFS ou o módulo está inativo","c_state":"Estado","k_susfs":"SUSFS","k_variant":"Variante","k_features":"Recursos do kernel","k_kernel":"Kernel","k_uname":"uname","k_boot":"Verified boot","k_marker":"Marcador ..5.u.S","c_core":"Ocultação principal","c_props":"Bootloader e propriedades","c_adv":"Avançado","c_lists":"Caminhos personalizados","c_about":"Sobre","f_uname_r":"uname kernel release","f_uname_v":"uname kernel version","b_save_uname":"Salvar uname","b_save_lists":"Salvar listas","b_log":"Mostrar log","a_theme":"Tema","a_dark":"Escuro","a_light":"Claro","a_glass":"Liquid Glass","a_lang":"Idioma","a_reload":"Atualizar","m_live":"Na hora","m_boot":"Após reiniciar","applied":"Salvo e aplicado","pend":"Aguardando reinício:","lists_note":"Um caminho por linha. Linhas começando com # são ignoradas.","tab_status":"Status","tab_settings":"Guarda","tab_lists":"Listas","marker_clean":"limpo","marker_leak":"vazamento","saved":"Salvo","reboot_apply":"Salvo — aplica após reiniciar","err":"Erro","defer":"spoofing de propriedades delegado ao KRINTEGRITY","owned":"definido no módulo","t_su_compat":"Compatibilidade SU","s_su_compat":"su em userspace (recurso do ksud)","t_kernel_umount":"Umount do kernel","s_kernel_umount":"o kernel oculta os mounts dos módulos","t_selinux_hide":"Ocultar SELinux","s_selinux_hide":"mascara as edições de política do KernelSU","t_hide_sus_mounts":"Ocultar mounts sus","s_hide_sus_mounts":"de processos sem root","t_avc_log_spoof":"Spoof do log AVC","s_avc_log_spoof":"oculta o domínio 'su' da enumeração","t_spoof_uname":"Spoof do uname","s_spoof_uname":"falsifica kernel release/version","t_hide_ksu_dirs":"Limpar rastros do KSU","s_hide_ksu_dirs":"pastas do manager + ..5.u.S em /sdcard","t_hide_adb_socket":"Ocultar socket adb","s_hide_adb_socket":"/dev/socket/adbd","t_stock_tmp":"/data/local/tmp de fábrica","s_stock_tmp":"inode, dono e permissões originais","t_hide_tool_traces":"Ocultar rastros de ferramentas root","s_hide_tool_traces":"Stryker, NoActive, Freezer e outros em /data","t_hide_tmp":"Ocultar /data/local/tmp","s_hide_tmp":"conteúdo da pasta temporária","t_hide_sdcard":"Ocultar /sdcard/Android","s_hide_sdcard":"pastas não padrão","t_hide_data_adb":"Ocultar /data/adb","s_hide_data_adb":"o sinal de root nº 1 visível aos apps","t_hide_zygisk_maps":"Ocultar mapas do zygisk","s_hide_zygisk_maps":"os .so dos módulos em /proc/self/maps","t_hide_module_mounts":"Ocultar mounts dos módulos","s_hide_module_mounts":"sus_mount, sem desmontar (requer add_sus_mount)","t_hide_oplusex_overlays":"Ocultar overlays oplusex","s_hide_oplusex_overlays":"cosmético para o Native Detector (requer add_sus_mount)","t_spoof_props":"Spoof de propriedades","s_spoof_props":"verified boot, ro.debuggable…","t_spoof_patch_os":"Patch do sistema","s_spoof_patch_os":"ro.build.version.security_patch","t_spoof_patch_vendor":"Patch do vendor","s_spoof_patch_vendor":"ro.vendor.build.security_patch","t_custom_uname":"uname personalizado","s_custom_uname":"usa os valores abaixo","t_uid_filter":"Filtro UID","s_uid_filter":"filtro prioritário para todos os apps","t_disable_child_restrict":"Remover limite de processos","s_disable_child_restrict":"phantom process monitor","t_hide_oem_unlock":"Ocultar desbloqueio OEM","s_hide_oem_unlock":"estado do interruptor de desbloqueio","t_shrink_log":"Reduzir logcat","s_shrink_log":"buffer de 256K","t_debug_log":"Log de depuração","s_debug_log":"susfs enable_log + logs.txt","t_hide_recovery":"Ocultar rastros de recovery","s_hide_recovery":"pastas TWRP / OrangeFox em /sdcard","t_hide_rom_traces":"Ocultar rastros de ROM custom","s_hide_rom_traces":"addon.d e scripts init do lineage","t_hide_module_loops":"Ocultar loops de módulos","s_hide_module_loops":"/proc/fs/*/loop da imagem de módulos","t_spoof_cmdline":"Falsificar bootconfig","s_spoof_cmdline":"verifiedbootstate e device_state em /proc","t_hide_tool_uids":"Ocultar UIDs de ferramentas root","s_hide_tool_uids":"um gerenciador ou ferramenta em execução não responde ao getpriority","f_uid":"UIDs de ferramentas root: pacotes","n_uid":"Um pacote por linha, além da lista integrada. Funciona com “Ocultar UIDs de ferramentas root”: oculta do getpriority, não o pacote em si.","f_keep":"Manter visíveis","n_keep":"Exceções à ocultação automática em /data/local/tmp e /sdcard: caminho completo, * e ? permitidos. Os detectores também verão o que estiver aqui.","w_keep":"Padrão amplo demais: /* no final desativa a ocultação da pasta inteira, e um * sozinho não tem efeito.","n_umount":"Atua apenas em apps com “Umount modules” ativado no gerenciador root e em processos isolados.","feat_sub":"Recursos do SUSFS ativos no kernel","tab_diag":"Exame","c_diag":"Diagnóstico","diag_desc":"Verificação de metadados VFS somente leitura: procura diferenças de st_dev, backends overlay e lacunas de UID que os detectores usam para achar montagens. Não altera nada.","diag_run":"Iniciar verificação","diag_copy":"Copiar","diag_save":"Para Download","diag_s1":"Assento a primeira pedra: arquivos dos módulos","diag_s2":"Confiro com o nível: vizinhos de pasta","diag_s3":"Meço com o compasso: pontos de montagem","diag_s4":"Olho com outros olhos: um usuário comum","diag_s5":"Testo com o esquadro: binds do ASB","diag_s6":"Conto os irmãos: processos e pacotes","diag_s7":"Ponho o selo: SELinux e montagens root","diag_done":"O Olho está aberto","diag_sec":"s","diag_sum_ok":"Nada exige atenção.","diag_sum_warn":"Merece atenção:","diag_sum_fine":"já alinhado:","diag_slow":"A verificação não terminou em dois minutos. Abaixo está o que ela reuniu.","diag_copied":"Copiado","diag_saved":"Relatório salvo:","diag_missing":"Script de verificação não encontrado no módulo.","diag_nobridge":"Sem ponte root: abra a WebUI em um gerenciador root.","diag_empty":"Saída vazia.","t_hide_dex_maps":"Ocultar mapas dex/odex","s_hide_dex_maps":"dex/oat/vdex/art dos módulos em /proc/self/maps (requer add_sus_map)","t_hide_overlay_idmap":"Ocultar idmap de overlay","s_hide_overlay_idmap":"cosmético para “injection” do Native Detector (requer add_sus_map)","diag_sum_own":"Você decide:","unsaved":"Há alterações não salvas.","b_revert":"Descartar alterações","reloaded":"Atualizado","log_empty":"(vazio: ative o log de depuração)","save_err":"Não foi possível gravar as listas; as alterações continuam na página."},
    "tr": {"brand_sub":"Her Şeyi Gören Bekçi","motto":"Ulu Mimar’ın Gözü uyanıktır — KriSUSFS gözler","loading":"Durum okunuyor…","v_active":"KORUMA ETKİN","v_partial":"KISMİ","v_off":"ÇALIŞMIYOR","d_active":"SUSFS bağlı, çekirdek gizli","d_partial":"SUSFS yanıt veriyor ama tüm özellikler açık değil","d_off":"Çekirdekte SUSFS yok ya da modül etkin değil","c_state":"Durum","k_susfs":"SUSFS","k_variant":"Varyant","k_features":"Çekirdek özellikleri","k_kernel":"Çekirdek","k_uname":"uname","k_boot":"Verified boot","k_marker":"..5.u.S işareti","c_core":"Temel gizleme","c_props":"Önyükleyici ve özellikler","c_adv":"Gelişmiş","c_lists":"Özel yollar","c_about":"Hakkında","f_uname_r":"uname çekirdek sürümü","f_uname_v":"uname çekirdek versiyonu","b_save_uname":"uname'yi kaydet","b_save_lists":"Listeleri kaydet","b_log":"Günlüğü göster","a_theme":"Tema","a_dark":"Koyu","a_light":"Açık","a_glass":"Liquid Glass","a_lang":"Dil","a_reload":"Yenile","m_live":"Hemen","m_boot":"Yeniden başlatınca","applied":"Kaydedildi ve uygulandı","pend":"Yeniden başlatma bekleyen:","lists_note":"Her satıra bir yol. # ile başlayan satırlar yok sayılır.","tab_status":"Durum","tab_settings":"Koruma","tab_lists":"Listeler","marker_clean":"temiz","marker_leak":"sızıntı","saved":"Kaydedildi","reboot_apply":"Kaydedildi — yeniden başlatmadan sonra uygulanır","err":"Hata","defer":"özellik sahteleme KRINTEGRITY'ye devredildi","owned":"modülde ayarlı:","t_su_compat":"SU uyumluluğu","s_su_compat":"userspace su (ksud özelliği)","t_kernel_umount":"Çekirdek umount","s_kernel_umount":"çekirdek, modül mount'larını gizler","t_selinux_hide":"SELinux'u gizle","s_selinux_hide":"KernelSU politika düzenlemelerini maskeler","t_hide_sus_mounts":"sus mount'larını gizle","s_hide_sus_mounts":"root olmayan süreçlerden","t_avc_log_spoof":"Sahte AVC günlüğü","s_avc_log_spoof":"'su' domain'ini listelemeden gizler","t_spoof_uname":"Sahte uname","s_spoof_uname":"sahte çekirdek release/version","t_hide_ksu_dirs":"KSU izlerini temizle","s_hide_ksu_dirs":"yönetici dizinleri + /sdcard'daki ..5.u.S","t_hide_adb_socket":"adb soketini gizle","s_hide_adb_socket":"/dev/socket/adbd","t_stock_tmp":"Fabrika hâlinde /data/local/tmp","s_stock_tmp":"inode, sahip ve izinler orijinal gibi","t_hide_tool_traces":"Root araçlarının izlerini gizle","s_hide_tool_traces":"/data içinde Stryker, NoActive, Freezer vb.","t_hide_tmp":"/data/local/tmp'yi gizle","s_hide_tmp":"geçici klasör içeriği","t_hide_sdcard":"/sdcard/Android'i gizle","s_hide_sdcard":"standart dışı klasörler","t_hide_data_adb":"/data/adb'yi gizle","s_hide_data_adb":"uygulamalara görünen 1 numaralı root izi","t_hide_zygisk_maps":"zygisk haritalarını gizle","s_hide_zygisk_maps":"/proc/self/maps içindeki modül .so dosyaları","t_hide_module_mounts":"modül mount'larını gizle","s_hide_module_mounts":"sus_mount, unmount yok (add_sus_mount gerekir)","t_hide_oplusex_overlays":"oplusex kaplamalarını gizle","s_hide_oplusex_overlays":"Native Detector için göstermelik (add_sus_mount gerekir)","t_spoof_props":"Sahte özellikler","s_spoof_props":"verified boot, ro.debuggable…","t_spoof_patch_os":"Sistem yaması","s_spoof_patch_os":"ro.build.version.security_patch","t_spoof_patch_vendor":"Vendor yaması","s_spoof_patch_vendor":"ro.vendor.build.security_patch","t_custom_uname":"Özel uname","s_custom_uname":"aşağıdaki değerleri kullanır","t_uid_filter":"UID filtresi","s_uid_filter":"tüm uygulamalar için öncelikli filtre","t_disable_child_restrict":"Süreç sınırını kaldır","s_disable_child_restrict":"phantom process monitor","t_hide_oem_unlock":"OEM unlock'u gizle","s_hide_oem_unlock":"kilit açma anahtarının durumu","t_shrink_log":"logcat'ı küçült","s_shrink_log":"256K tampon","t_debug_log":"Hata ayıklama günlüğü","s_debug_log":"susfs enable_log + logs.txt","t_hide_recovery":"Recovery izlerini gizle","s_hide_recovery":"/sdcard üzerindeki TWRP / OrangeFox klasörleri","t_hide_rom_traces":"Özel ROM izlerini gizle","s_hide_rom_traces":"addon.d ve lineage init betikleri","t_hide_module_loops":"Modül loop'larını gizle","s_hide_module_loops":"modül imajının /proc/fs/*/loop girdileri","t_spoof_cmdline":"bootconfig sahteleme","s_spoof_cmdline":"/proc içinde verifiedbootstate ve device_state","t_hide_tool_uids":"Root araçlarının UID’lerini gizle","s_hide_tool_uids":"çalışan yönetici veya araç getpriority’ye yanıt vermez","f_uid":"Root araçlarının UID’leri: paketler","n_uid":"Yerleşik listeye ek olarak her satıra bir paket. “Root araçlarının UID’lerini gizle” ile çalışır: getpriority’den gizler, paketin kendisini değil.","f_keep":"Görünür kalsın","n_keep":"/data/local/tmp ve /sdcard içindeki otomatik gizlemenin istisnaları: tam yol, * ve ? kullanılabilir. Buradaki her şeyi dedektörler de görür.","w_keep":"Desen çok geniş: sondaki /* tüm klasörün gizlenmesini kapatır, tek başına * ise etkisizdir.","n_umount":"Yalnızca root yöneticisinde “Umount modules” açık olan uygulamalarda ve yalıtılmış süreçlerde çalışır.","feat_sub":"Çekirdekte açık SUSFS özellikleri","tab_diag":"Denetim","c_diag":"Tanılama","diag_desc":"VFS meta verisinin salt okunur denetimi: algılayıcıların bağlamaları yakaladığı st_dev farklarını, overlay arka uçlarını ve UID boşluklarını arar. Hiçbir şeyi değiştirmez.","diag_run":"Denetimi başlat","diag_copy":"Kopyala","diag_save":"Download'a","diag_s1":"İlk taşı koyuyorum: modül dosyaları","diag_s2":"Terazi ile bakıyorum: klasör komşuları","diag_s3":"Pergelle ölçüyorum: bağlama noktaları","diag_s4":"Başka gözle bakıyorum: sıradan kullanıcı","diag_s5":"Gönyeyle sınıyorum: ASB bağlamaları","diag_s6":"Kardeşleri sayıyorum: süreçler ve paketler","diag_s7":"Mührü basıyorum: SELinux ve root bağlamaları","diag_done":"Göz açık","diag_sec":"sn","diag_sum_ok":"Dikkat gerektiren bir şey yok.","diag_sum_warn":"Dikkate değer:","diag_sum_fine":"zaten hizalı:","diag_slow":"Denetim iki dakikada bitmedi. Toplayabildikleri aşağıda.","diag_copied":"Kopyalandı","diag_saved":"Rapor kaydedildi:","diag_missing":"Denetim betiği modülde bulunamadı.","diag_nobridge":"Root köprüsü yok: WebUI'yi bir root yöneticisinde açın.","diag_empty":"Boş çıktı.","t_hide_dex_maps":"dex/odex haritalarını gizle","s_hide_dex_maps":"/proc/self/maps içindeki modül dex/oat/vdex/art dosyaları (add_sus_map gerekir)","t_hide_overlay_idmap":"Overlay idmap'i gizle","s_hide_overlay_idmap":"Native Detector “injection” için kozmetik (add_sus_map gerekir)","diag_sum_own":"Karar sizin:","unsaved":"Kaydedilmemiş değişiklikler var.","b_revert":"Değişiklikleri geri al","reloaded":"Yenilendi","log_empty":"(boş: hata ayıklama günlüğünü açın)","save_err":"Listeler yazılamadı, değişiklikleriniz sayfada duruyor."},
    "id": {"brand_sub":"Penjaga Yang Maha Melihat","motto":"Mata Sang Arsitek Agung berjaga — KriSUSFS mengawasi","loading":"Membaca status…","v_active":"PERLINDUNGAN AKTIF","v_partial":"SEBAGIAN","v_off":"TIDAK BERFUNGSI","d_active":"SUSFS terpasang, kernel tersembunyi","d_partial":"SUSFS merespons tetapi tidak semua fitur aktif","d_off":"Kernel tanpa dukungan SUSFS atau modul tidak aktif","c_state":"Keadaan","k_susfs":"SUSFS","k_variant":"Varian","k_features":"Fitur kernel","k_kernel":"Kernel","k_uname":"uname","k_boot":"Verified boot","k_marker":"Penanda ..5.u.S","c_core":"Penyembunyian inti","c_props":"Bootloader dan properti","c_adv":"Lanjutan","c_lists":"Jalur kustom","c_about":"Tentang","f_uname_r":"uname rilis kernel","f_uname_v":"uname versi kernel","b_save_uname":"Simpan uname","b_save_lists":"Simpan daftar","b_log":"Tampilkan log","a_theme":"Tema","a_dark":"Gelap","a_light":"Terang","a_glass":"Liquid Glass","a_lang":"Bahasa","a_reload":"Muat ulang","m_live":"Langsung","m_boot":"Setelah reboot","applied":"Tersimpan dan diterapkan","pend":"Menunggu reboot:","lists_note":"Satu jalur per baris. Baris yang diawali # diabaikan.","tab_status":"Status","tab_settings":"Perlindungan","tab_lists":"Daftar","marker_clean":"bersih","marker_leak":"bocor","saved":"Tersimpan","reboot_apply":"Tersimpan — berlaku setelah reboot","err":"Kesalahan","defer":"pemalsuan properti diserahkan ke KRINTEGRITY","owned":"diatur di modul","t_su_compat":"Kompatibilitas SU","s_su_compat":"su userspace (fitur ksud)","t_kernel_umount":"Umount kernel","s_kernel_umount":"kernel menyembunyikan mount modul","t_selinux_hide":"Sembunyikan SELinux","s_selinux_hide":"menyamarkan suntingan kebijakan KernelSU","t_hide_sus_mounts":"Sembunyikan mount sus","s_hide_sus_mounts":"dari proses non-root","t_avc_log_spoof":"Palsukan log AVC","s_avc_log_spoof":"menyembunyikan domain 'su' dari enumerasi","t_spoof_uname":"Palsukan uname","s_spoof_uname":"kernel release/version palsu","t_hide_ksu_dirs":"Bersihkan jejak KSU","s_hide_ksu_dirs":"direktori manajer + ..5.u.S di /sdcard","t_hide_adb_socket":"Sembunyikan soket adb","s_hide_adb_socket":"/dev/socket/adbd","t_stock_tmp":"/data/local/tmp bawaan","s_stock_tmp":"inode, pemilik, dan izin seperti dari pabrik","t_hide_tool_traces":"Sembunyikan jejak alat root","s_hide_tool_traces":"Stryker, NoActive, Freezer, dll. di /data","t_hide_tmp":"Sembunyikan /data/local/tmp","s_hide_tmp":"isi folder sementara","t_hide_sdcard":"Sembunyikan /sdcard/Android","s_hide_sdcard":"folder non-standar","t_hide_data_adb":"Sembunyikan /data/adb","s_hide_data_adb":"jejak root nomor 1 yang terlihat oleh aplikasi","t_hide_zygisk_maps":"Sembunyikan peta zygisk","s_hide_zygisk_maps":".so modul di /proc/self/maps","t_hide_module_mounts":"Sembunyikan mount modul","s_hide_module_mounts":"sus_mount, tanpa unmount (perlu add_sus_mount)","t_hide_oplusex_overlays":"Sembunyikan overlay oplusex","s_hide_oplusex_overlays":"kosmetik Native Detector (perlu add_sus_mount)","t_spoof_props":"Palsukan properti","s_spoof_props":"verified boot, ro.debuggable…","t_spoof_patch_os":"Patch sistem","s_spoof_patch_os":"ro.build.version.security_patch","t_spoof_patch_vendor":"Patch vendor","s_spoof_patch_vendor":"ro.vendor.build.security_patch","t_custom_uname":"uname kustom","s_custom_uname":"gunakan nilai di bawah","t_uid_filter":"Filter UID","s_uid_filter":"filter prioritas untuk semua aplikasi","t_disable_child_restrict":"Cabut batas proses","s_disable_child_restrict":"phantom process monitor","t_hide_oem_unlock":"Sembunyikan OEM unlock","s_hide_oem_unlock":"status sakelar unlock","t_shrink_log":"Perkecil logcat","s_shrink_log":"buffer 256K","t_debug_log":"Log debug","s_debug_log":"susfs enable_log + logs.txt","t_hide_recovery":"Sembunyikan jejak recovery","s_hide_recovery":"folder TWRP / OrangeFox di /sdcard","t_hide_rom_traces":"Sembunyikan jejak ROM kustom","s_hide_rom_traces":"addon.d dan skrip init lineage","t_hide_module_loops":"Sembunyikan loop modul","s_hide_module_loops":"/proc/fs/*/loop dari image modul","t_spoof_cmdline":"Palsukan bootconfig","s_spoof_cmdline":"verifiedbootstate dan device_state di /proc","t_hide_tool_uids":"Sembunyikan UID alat root","s_hide_tool_uids":"manajer atau alat yang berjalan tidak menjawab getpriority","f_uid":"UID alat root: paket","n_uid":"Satu paket per baris, sebagai tambahan daftar bawaan. Bekerja bersama “Sembunyikan UID alat root”: menyembunyikan dari getpriority, bukan paketnya.","f_keep":"Biarkan terlihat","n_keep":"Pengecualian dari penyembunyian otomatis di /data/local/tmp dan /sdcard: jalur lengkap, * dan ? boleh dipakai. Detektor juga akan melihat semua yang tercantum di sini.","w_keep":"Pola terlalu luas: /* di akhir mematikan penyembunyian seluruh folder, dan * saja tidak berpengaruh.","n_umount":"Hanya berlaku untuk aplikasi dengan “Umount modules” aktif di manajer root, dan untuk proses terisolasi.","feat_sub":"Fitur SUSFS yang aktif di kernel","tab_diag":"Periksa","c_diag":"Diagnostik","diag_desc":"Pemeriksaan metadata VFS hanya-baca: mencari ketidakcocokan st_dev, backend overlay, dan celah UID yang dipakai detektor untuk menemukan mount. Tidak mengubah apa pun.","diag_run":"Mulai pemeriksaan","diag_copy":"Salin","diag_save":"Ke Download","diag_s1":"Meletakkan batu pertama: file modul","diag_s2":"Memeriksa dengan waterpas: tetangga folder","diag_s3":"Mengukur dengan jangka: titik mount","diag_s4":"Melihat dengan mata lain: pengguna biasa","diag_s5":"Menguji dengan siku: bind ASB","diag_s6":"Menghitung para saudara: proses dan paket","diag_s7":"Membubuhkan segel: SELinux dan mount root","diag_done":"Mata telah terbuka","diag_sec":"dtk","diag_sum_ok":"Tidak ada yang perlu diperhatikan.","diag_sum_warn":"Perlu diperhatikan:","diag_sum_fine":"sudah selaras:","diag_slow":"Pemeriksaan tidak selesai dalam dua menit. Di bawah ini yang sempat terkumpul.","diag_copied":"Disalin","diag_saved":"Laporan disimpan:","diag_missing":"Skrip pemeriksaan tidak ditemukan di modul.","diag_nobridge":"Tidak ada jembatan root: buka WebUI di manajer root.","diag_empty":"Keluaran kosong.","t_hide_dex_maps":"Sembunyikan peta dex/odex","s_hide_dex_maps":"dex/oat/vdex/art modul di /proc/self/maps (perlu add_sus_map)","t_hide_overlay_idmap":"Sembunyikan idmap overlay","s_hide_overlay_idmap":"kosmetik untuk “injection” Native Detector (perlu add_sus_map)","diag_sum_own":"Anda yang memutuskan:","unsaved":"Ada perubahan yang belum disimpan.","b_revert":"Batalkan perubahan","reloaded":"Dimuat ulang","log_empty":"(kosong: aktifkan log debug)","save_err":"Daftar gagal ditulis, perubahan Anda masih ada di halaman."},
    "vi": {"brand_sub":"Hộ vệ toàn nhãn","motto":"Con Mắt của Vị Kiến Trúc Sư Vĩ Đại luôn thức canh — KriSUSFS dõi theo","loading":"Đang đọc trạng thái…","v_active":"HỘ VỆ KÍCH HOẠT","v_partial":"MỘT PHẦN","v_off":"KHÔNG HOẠT ĐỘNG","d_active":"SUSFS đã gắn, nhân đã ẩn","d_partial":"SUSFS phản hồi nhưng chưa bật hết tính năng","d_off":"Nhân không hỗ trợ SUSFS hoặc mô-đun chưa hoạt động","c_state":"Trạng thái","k_susfs":"SUSFS","k_variant":"Biến thể","k_features":"Tính năng nhân","k_kernel":"Nhân","k_uname":"uname","k_boot":"Verified boot","k_marker":"Dấu ..5.u.S","c_core":"Ẩn cơ bản","c_props":"Bootloader & thuộc tính","c_adv":"Nâng cao","c_lists":"Đường dẫn tùy chỉnh","c_about":"Giới thiệu","f_uname_r":"uname kernel release","f_uname_v":"uname kernel version","b_save_uname":"Lưu uname","b_save_lists":"Lưu danh sách","b_log":"Xem nhật ký","a_theme":"Giao diện","a_dark":"Tối","a_light":"Sáng","a_glass":"Liquid Glass","a_lang":"Ngôn ngữ","a_reload":"Tải lại","m_live":"Ngay lập tức","m_boot":"Sau khi khởi động lại","applied":"Đã lưu và áp dụng","pend":"Chờ khởi động lại:","lists_note":"Mỗi dòng một đường dẫn. Dòng bắt đầu bằng # sẽ bị bỏ qua.","tab_status":"Trạng thái","tab_settings":"Hộ vệ","tab_lists":"Danh sách","marker_clean":"sạch","marker_leak":"rò rỉ","saved":"Đã lưu","reboot_apply":"Đã lưu — áp dụng sau khi khởi động lại","err":"Lỗi","defer":"giả mạo thuộc tính giao cho KRINTEGRITY","owned":"đặt trong mô-đun","t_su_compat":"Tương thích SU","s_su_compat":"su userspace (tính năng ksud)","t_kernel_umount":"Umount bằng nhân","s_kernel_umount":"nhân ẩn mount của mô-đun","t_selinux_hide":"Ẩn SELinux","s_selinux_hide":"che các sửa đổi chính sách KernelSU","t_hide_sus_mounts":"Ẩn sus mount","s_hide_sus_mounts":"khỏi tiến trình không root","t_avc_log_spoof":"Giả mạo log AVC","s_avc_log_spoof":"ẩn domain 'su' khỏi việc liệt kê","t_spoof_uname":"Giả mạo uname","s_spoof_uname":"giả kernel release/version","t_hide_ksu_dirs":"Dọn dấu vết KSU","s_hide_ksu_dirs":"thư mục trình quản lý + ..5.u.S trên /sdcard","t_hide_adb_socket":"Ẩn socket adb","s_hide_adb_socket":"/dev/socket/adbd","t_stock_tmp":"/data/local/tmp nguyên bản","s_stock_tmp":"inode, chủ sở hữu và quyền như xuất xưởng","t_hide_tool_traces":"Ẩn dấu vết công cụ root","s_hide_tool_traces":"Stryker, NoActive, Freezer và khác trong /data","t_hide_tmp":"Ẩn /data/local/tmp","s_hide_tmp":"nội dung thư mục tạm","t_hide_sdcard":"Ẩn /sdcard/Android","s_hide_sdcard":"thư mục không chuẩn","t_hide_data_adb":"Ẩn /data/adb","s_hide_data_adb":"dấu hiệu root số 1 mà ứng dụng thấy","t_hide_zygisk_maps":"Ẩn map zygisk","s_hide_zygisk_maps":".so của mô-đun trong /proc/self/maps","t_hide_module_mounts":"Ẩn mount mô-đun","s_hide_module_mounts":"sus_mount, không gỡ mount (cần add_sus_mount)","t_hide_oplusex_overlays":"Ẩn overlay oplusex","s_hide_oplusex_overlays":"thẩm mỹ cho Native Detector (cần add_sus_mount)","t_spoof_props":"Giả mạo thuộc tính","s_spoof_props":"verified boot, ro.debuggable…","t_spoof_patch_os":"Bản vá hệ thống","s_spoof_patch_os":"ro.build.version.security_patch","t_spoof_patch_vendor":"Bản vá vendor","s_spoof_patch_vendor":"ro.vendor.build.security_patch","t_custom_uname":"uname tùy chỉnh","s_custom_uname":"dùng các giá trị bên dưới","t_uid_filter":"Bộ lọc UID","s_uid_filter":"bộ lọc ưu tiên cho mọi ứng dụng","t_disable_child_restrict":"Bỏ giới hạn tiến trình","s_disable_child_restrict":"phantom process monitor","t_hide_oem_unlock":"Ẩn OEM unlock","s_hide_oem_unlock":"trạng thái công tắc mở khóa","t_shrink_log":"Thu gọn logcat","s_shrink_log":"bộ đệm 256K","t_debug_log":"Nhật ký gỡ lỗi","s_debug_log":"susfs enable_log + logs.txt","t_hide_recovery":"Ẩn dấu vết recovery","s_hide_recovery":"thư mục TWRP / OrangeFox trên /sdcard","t_hide_rom_traces":"Ẩn dấu vết ROM tùy biến","s_hide_rom_traces":"addon.d và script init của lineage","t_hide_module_loops":"Ẩn loop của mô-đun","s_hide_module_loops":"/proc/fs/*/loop của ảnh mô-đun","t_spoof_cmdline":"Giả mạo bootconfig","s_spoof_cmdline":"verifiedbootstate và device_state trong /proc","t_hide_tool_uids":"Ẩn UID của công cụ root","s_hide_tool_uids":"trình quản lý hoặc công cụ đang chạy không trả lời getpriority","f_uid":"UID của công cụ root: gói","n_uid":"Mỗi dòng một gói, bổ sung cho danh sách có sẵn. Hoạt động cùng “Ẩn UID của công cụ root”: ẩn khỏi getpriority, không ẩn chính gói đó.","f_keep":"Giữ hiển thị","n_keep":"Ngoại lệ của việc tự động ẩn trong /data/local/tmp và trên /sdcard: đường dẫn đầy đủ, dùng được * và ?. Trình phát hiện cũng sẽ thấy mọi thứ ghi ở đây.","w_keep":"Mẫu quá rộng: /* ở cuối sẽ tắt việc ẩn cả thư mục, còn một dấu * đơn lẻ thì không có tác dụng.","n_umount":"Chỉ tác động đến ứng dụng đã bật “Umount modules” trong trình quản lý root và các tiến trình cô lập.","feat_sub":"Các tính năng SUSFS đang bật trong nhân","tab_diag":"Kiểm tra","c_diag":"Chẩn đoán","diag_desc":"Kiểm tra siêu dữ liệu VFS chỉ đọc: tìm st_dev lệch, backend overlay và khoảng trống UID mà trình phát hiện dùng để bắt mount. Không thay đổi gì.","diag_run":"Chạy kiểm tra","diag_copy":"Sao chép","diag_save":"Vào Download","diag_s1":"Đặt viên đá đầu tiên: tệp mô-đun","diag_s2":"So bằng thước thủy: tệp cùng thư mục","diag_s3":"Đo bằng compa: điểm mount","diag_s4":"Nhìn bằng mắt khác: người dùng thường","diag_s5":"Thử bằng ê-ke: bind của ASB","diag_s6":"Đếm các huynh đệ: tiến trình và gói","diag_s7":"Đóng ấn: SELinux và mount root","diag_done":"Con Mắt đã mở","diag_sec":"giây","diag_sum_ok":"Không có gì cần chú ý.","diag_sum_warn":"Đáng chú ý:","diag_sum_fine":"đã khớp:","diag_slow":"Kiểm tra chưa xong sau hai phút. Dưới đây là những gì đã thu thập.","diag_copied":"Đã sao chép","diag_saved":"Đã lưu báo cáo:","diag_missing":"Không tìm thấy tập lệnh kiểm tra trong mô-đun.","diag_nobridge":"Không có cầu root: hãy mở WebUI trong trình quản lý root.","diag_empty":"Không có đầu ra.","t_hide_dex_maps":"Ẩn map dex/odex","s_hide_dex_maps":"dex/oat/vdex/art của mô-đun trong /proc/self/maps (cần add_sus_map)","t_hide_overlay_idmap":"Ẩn idmap của overlay","s_hide_overlay_idmap":"chỉnh cho mục “injection” của Native Detector (cần add_sus_map)","diag_sum_own":"Tùy bạn quyết định:","unsaved":"Có thay đổi chưa lưu.","b_revert":"Bỏ thay đổi","reloaded":"Đã tải lại","log_empty":"(trống: hãy bật nhật ký gỡ lỗi)","save_err":"Không ghi được danh sách, thay đổi của bạn vẫn còn trên trang."},
    "ja": {"brand_sub":"全視の守護者","motto":"大いなる建築家の目は見張る — KriSUSFS が見守る","loading":"状態を読み取り中…","v_active":"守護 作動中","v_partial":"部分的","v_off":"作動せず","d_active":"SUSFS 接続済み、カーネルを秘匿","d_partial":"SUSFS は応答するが全機能は有効でない","d_off":"カーネルが SUSFS 非対応、またはモジュールが無効","c_state":"状態","k_susfs":"SUSFS","k_variant":"バリアント","k_features":"カーネル機能","k_kernel":"カーネル","k_uname":"uname","k_boot":"Verified boot","k_marker":"..5.u.S マーカー","c_core":"基本の秘匿","c_props":"Bootloader とプロパティ","c_adv":"高度な設定","c_lists":"カスタムパス","c_about":"モジュール情報","f_uname_r":"uname kernel release","f_uname_v":"uname kernel version","b_save_uname":"uname を保存","b_save_lists":"リストを保存","b_log":"ログを表示","a_theme":"テーマ","a_dark":"ダーク","a_light":"ライト","a_glass":"Liquid Glass","a_lang":"言語","a_reload":"再読み込み","m_live":"すぐに反映","m_boot":"再起動後に反映","applied":"保存して適用しました","pend":"再起動待ち：","lists_note":"1 行に 1 パス。# で始まる行は無視されます。","tab_status":"状態","tab_settings":"守護","tab_lists":"リスト","marker_clean":"クリーン","marker_leak":"漏洩","saved":"保存しました","reboot_apply":"保存しました — 再起動後に反映","err":"エラー","defer":"プロパティ偽装は KRINTEGRITY に委任","owned":"設定元モジュール:","t_su_compat":"SU 互換","s_su_compat":"ユーザー空間 su（ksud 機能）","t_kernel_umount":"カーネル umount","s_kernel_umount":"カーネルがモジュールのマウントを秘匿","t_selinux_hide":"SELinux を秘匿","s_selinux_hide":"KernelSU のポリシー改変を隠蔽","t_hide_sus_mounts":"sus マウントを秘匿","s_hide_sus_mounts":"非 root プロセスから","t_avc_log_spoof":"AVC ログを偽装","s_avc_log_spoof":"列挙から 'su' ドメインを隠す","t_spoof_uname":"uname を偽装","s_spoof_uname":"kernel release/version を偽装","t_hide_ksu_dirs":"KSU の痕跡を消去","s_hide_ksu_dirs":"マネージャーのディレクトリ + /sdcard 上の ..5.u.S","t_hide_adb_socket":"adb ソケットを秘匿","s_hide_adb_socket":"/dev/socket/adbd","t_stock_tmp":"/data/local/tmp を純正状態に","s_stock_tmp":"inode・所有者・権限を出荷時と同じに","t_hide_tool_traces":"root ツールの痕跡を隠す","s_hide_tool_traces":"/data 内の Stryker、NoActive、Freezer など","t_hide_tmp":"/data/local/tmp を秘匿","s_hide_tmp":"一時フォルダの中身","t_hide_sdcard":"/sdcard/Android を秘匿","s_hide_sdcard":"非標準フォルダ","t_hide_data_adb":"/data/adb を秘匿","s_hide_data_adb":"アプリから見える最大の root 痕跡","t_hide_zygisk_maps":"zygisk マップを秘匿","s_hide_zygisk_maps":"/proc/self/maps 内のモジュール .so","t_hide_module_mounts":"モジュールのマウントを秘匿","s_hide_module_mounts":"sus_mount、アンマウントなし（add_sus_mount が必要）","t_hide_oplusex_overlays":"oplusex オーバーレイを秘匿","s_hide_oplusex_overlays":"Native Detector 向けの見た目対策（add_sus_mount が必要）","t_spoof_props":"プロパティを偽装","s_spoof_props":"verified boot、ro.debuggable…","t_spoof_patch_os":"システムパッチ","s_spoof_patch_os":"ro.build.version.security_patch","t_spoof_patch_vendor":"ベンダーパッチ","s_spoof_patch_vendor":"ro.vendor.build.security_patch","t_custom_uname":"カスタム uname","s_custom_uname":"下の値を使用","t_uid_filter":"UID フィルタ","s_uid_filter":"全アプリ向けの優先フィルタ","t_disable_child_restrict":"プロセス制限を解除","s_disable_child_restrict":"phantom process monitor","t_hide_oem_unlock":"OEM unlock を秘匿","s_hide_oem_unlock":"ロック解除トグルの状態","t_shrink_log":"logcat を縮小","s_shrink_log":"256K バッファ","t_debug_log":"デバッグログ","s_debug_log":"susfs enable_log + logs.txt","t_hide_recovery":"リカバリーの痕跡を隠す","s_hide_recovery":"/sdcard の TWRP / OrangeFox フォルダ","t_hide_rom_traces":"カスタムROMの痕跡を隠す","s_hide_rom_traces":"addon.d と lineage の init スクリプト","t_hide_module_loops":"モジュールの loop を隠す","s_hide_module_loops":"モジュールイメージの /proc/fs/*/loop","t_spoof_cmdline":"bootconfig を偽装","s_spoof_cmdline":"/proc の verifiedbootstate と device_state","t_hide_tool_uids":"root ツールの UID を秘匿","s_hide_tool_uids":"動作中のマネージャーやツールが getpriority に応答しない","f_uid":"root ツールの UID：パッケージ","n_uid":"1 行に 1 パッケージ。内蔵リストに追加されます。「root ツールの UID を秘匿」がオンのとき有効で、getpriority から隠しますが、パッケージ自体は隠しません。","f_keep":"表示したままにする","n_keep":"/data/local/tmp と /sdcard の自動秘匿の例外：フルパス、* と ? が使えます。ここに書いたものは検出アプリにも見えます。","w_keep":"パターンが広すぎます：末尾の /* はフォルダー全体の秘匿を無効にし、* だけの行は効果がありません。","n_umount":"root マネージャーで「Umount modules」がオンのアプリと、隔離プロセスにのみ作用します。","feat_sub":"カーネルで有効な SUSFS 機能","tab_diag":"検査","c_diag":"診断","diag_desc":"VFS メタデータの読み取り専用検査です。検出アプリがマウントを見破る手がかり（st_dev の不一致、overlay バックエンド、UID の欠落）を探します。何も変更しません。","diag_run":"検査を開始","diag_copy":"コピー","diag_save":"Download へ","diag_s1":"最初の石を据える：モジュールのファイル","diag_s2":"水準器で確かめる：同じフォルダの隣","diag_s3":"コンパスで測る：マウントポイント","diag_s4":"他者の目で見る：一般ユーザー","diag_s5":"直角定規で試す：ASB のバインド","diag_s6":"兄弟を数える：プロセスとパッケージ","diag_s7":"封印を押す：SELinux と root マウント","diag_done":"目は開かれた","diag_sec":"秒","diag_sum_ok":"注意が必要なものはありません。","diag_sum_warn":"要注意：","diag_sum_fine":"調整済み：","diag_slow":"検査が 2 分で終わりませんでした。以下は収集できた分です。","diag_copied":"コピーしました","diag_saved":"レポートを保存：","diag_missing":"モジュール内に検査スクリプトがありません。","diag_nobridge":"root ブリッジがありません。root マネージャーで WebUI を開いてください。","diag_empty":"出力がありません。","t_hide_dex_maps":"dex/odex マップを秘匿","s_hide_dex_maps":"/proc/self/maps 内のモジュール dex/oat/vdex/art（add_sus_map が必要）","t_hide_overlay_idmap":"オーバーレイ idmap を秘匿","s_hide_overlay_idmap":"Native Detector の「injection」表示対策（add_sus_map が必要）","diag_sum_own":"ご判断ください：","unsaved":"未保存の変更があります。","b_revert":"変更を破棄","reloaded":"再読み込みしました","log_empty":"（空です。デバッグログをオンにしてください）","save_err":"リストを書き込めませんでした。変更はページに残っています。"},
    "ko": {"brand_sub":"모든 것을 보는 수호자","motto":"위대한 건축가의 눈은 깨어 있다 — KriSUSFS가 지켜본다","loading":"상태 읽는 중…","v_active":"수호 활성","v_partial":"부분 작동","v_off":"작동 안 함","d_active":"SUSFS 연결됨, 커널 은폐됨","d_partial":"SUSFS는 응답하나 일부 기능만 켜짐","d_off":"커널에 SUSFS가 없거나 모듈이 비활성","c_state":"상태","k_susfs":"SUSFS","k_variant":"변형","k_features":"커널 기능","k_kernel":"커널","k_uname":"uname","k_boot":"Verified boot","k_marker":"..5.u.S 마커","c_core":"핵심 은폐","c_props":"부트로더 및 속성","c_adv":"고급","c_lists":"사용자 지정 경로","c_about":"정보","f_uname_r":"uname 커널 릴리스","f_uname_v":"uname 커널 버전","b_save_uname":"uname 저장","b_save_lists":"목록 저장","b_log":"로그 보기","a_theme":"테마","a_dark":"어둡게","a_light":"밝게","a_glass":"Liquid Glass","a_lang":"언어","a_reload":"새로고침","m_live":"즉시","m_boot":"재부팅 후","applied":"저장 및 적용됨","pend":"재부팅 대기:","lists_note":"한 줄에 경로 하나. #으로 시작하는 줄은 무시됩니다.","tab_status":"상태","tab_settings":"수호","tab_lists":"목록","marker_clean":"깨끗함","marker_leak":"누출","saved":"저장됨","reboot_apply":"저장됨 — 재부팅 후 적용","err":"오류","defer":"속성 스푸핑은 KRINTEGRITY에 위임됨","owned":"설정 모듈:","t_su_compat":"SU 호환성","s_su_compat":"사용자 공간 su (ksud 기능)","t_kernel_umount":"커널 umount","s_kernel_umount":"커널이 모듈 마운트를 숨김","t_selinux_hide":"SELinux 숨기기","s_selinux_hide":"KernelSU 정책 수정 은폐","t_hide_sus_mounts":"sus 마운트 숨기기","s_hide_sus_mounts":"비루트 프로세스로부터","t_avc_log_spoof":"AVC 로그 스푸핑","s_avc_log_spoof":"'su' 도메인을 열거에서 숨김","t_spoof_uname":"uname 스푸핑","s_spoof_uname":"커널 release/version 위조","t_hide_ksu_dirs":"KSU 흔적 제거","s_hide_ksu_dirs":"매니저 디렉터리 + /sdcard의 ..5.u.S","t_hide_adb_socket":"adb 소켓 숨기기","s_hide_adb_socket":"/dev/socket/adbd","t_stock_tmp":"순정 /data/local/tmp","s_stock_tmp":"inode, 소유자, 권한을 출고 상태로","t_hide_tool_traces":"루트 도구 흔적 숨기기","s_hide_tool_traces":"/data의 Stryker, NoActive, Freezer 등","t_hide_tmp":"/data/local/tmp 숨기기","s_hide_tmp":"임시 폴더 내용","t_hide_sdcard":"/sdcard/Android 숨기기","s_hide_sdcard":"비표준 폴더","t_hide_data_adb":"/data/adb 숨기기","s_hide_data_adb":"앱에 드러나는 1순위 루트 흔적","t_hide_zygisk_maps":"zygisk 맵 숨기기","s_hide_zygisk_maps":"/proc/self/maps 내 모듈 .so","t_hide_module_mounts":"모듈 마운트 숨기기","s_hide_module_mounts":"sus_mount, 언마운트 없음 (add_sus_mount 필요)","t_hide_oplusex_overlays":"oplusex 오버레이 숨기기","s_hide_oplusex_overlays":"Native Detector용 겉치레 (add_sus_mount 필요)","t_spoof_props":"속성 스푸핑","s_spoof_props":"verified boot, ro.debuggable…","t_spoof_patch_os":"시스템 패치","s_spoof_patch_os":"ro.build.version.security_patch","t_spoof_patch_vendor":"벤더 패치","s_spoof_patch_vendor":"ro.vendor.build.security_patch","t_custom_uname":"사용자 지정 uname","s_custom_uname":"아래 값 사용","t_uid_filter":"UID 필터","s_uid_filter":"모든 앱에 대한 우선 필터","t_disable_child_restrict":"프로세스 제한 해제","s_disable_child_restrict":"phantom process monitor","t_hide_oem_unlock":"OEM 잠금 해제 숨기기","s_hide_oem_unlock":"잠금 해제 토글 상태","t_shrink_log":"logcat 축소","s_shrink_log":"256K 버퍼","t_debug_log":"디버그 로그","s_debug_log":"susfs enable_log + logs.txt","t_hide_recovery":"리커버리 흔적 숨기기","s_hide_recovery":"/sdcard의 TWRP / OrangeFox 폴더","t_hide_rom_traces":"커스텀 ROM 흔적 숨기기","s_hide_rom_traces":"addon.d 및 lineage init 스크립트","t_hide_module_loops":"모듈 loop 숨기기","s_hide_module_loops":"모듈 이미지의 /proc/fs/*/loop","t_spoof_cmdline":"bootconfig 위장","s_spoof_cmdline":"/proc의 verifiedbootstate 및 device_state","t_hide_tool_uids":"루트 도구 UID 숨기기","s_hide_tool_uids":"실행 중인 관리자나 도구가 getpriority에 응답하지 않음","f_uid":"루트 도구 UID: 패키지","n_uid":"한 줄에 패키지 하나, 내장 목록에 추가됩니다. ‘루트 도구 UID 숨기기’가 켜져 있을 때 작동하며, getpriority에서만 숨기고 패키지 자체는 숨기지 않습니다.","f_keep":"계속 표시","n_keep":"/data/local/tmp와 /sdcard 자동 숨김의 예외: 전체 경로, *와 ? 사용 가능. 여기에 적은 항목은 탐지 앱에도 보입니다.","w_keep":"패턴이 너무 넓습니다: 끝의 /*는 폴더 전체의 숨김을 끄고, * 하나만 쓰면 효과가 없습니다.","n_umount":"루트 관리자에서 ‘Umount modules’가 켜진 앱과 격리된 프로세스에만 작동합니다.","feat_sub":"커널에서 켜진 SUSFS 기능","tab_diag":"검사","c_diag":"진단","diag_desc":"VFS 메타데이터 읽기 전용 검사: 탐지 앱이 마운트를 찾는 단서인 st_dev 불일치, overlay 백엔드, UID 공백을 찾습니다. 아무것도 바꾸지 않습니다.","diag_run":"검사 시작","diag_copy":"복사","diag_save":"Download로","diag_s1":"첫 돌을 놓는 중: 모듈 파일","diag_s2":"수평기로 확인: 같은 폴더의 이웃","diag_s3":"컴퍼스로 측정: 마운트 지점","diag_s4":"다른 눈으로 보기: 일반 사용자","diag_s5":"직각자로 시험: ASB 바인드","diag_s6":"형제를 세는 중: 프로세스와 패키지","diag_s7":"봉인을 찍는 중: SELinux와 root 마운트","diag_done":"눈이 열렸다","diag_sec":"초","diag_sum_ok":"주의할 것이 없습니다.","diag_sum_warn":"주의 필요:","diag_sum_fine":"이미 맞춰짐:","diag_slow":"검사가 2분 안에 끝나지 않았습니다. 아래는 모은 내용입니다.","diag_copied":"복사됨","diag_saved":"보고서 저장됨:","diag_missing":"모듈에 검사 스크립트가 없습니다.","diag_nobridge":"root 브리지가 없습니다. root 관리자에서 WebUI를 여세요.","diag_empty":"출력이 비어 있습니다.","t_hide_dex_maps":"dex/odex 맵 숨기기","s_hide_dex_maps":"/proc/self/maps 내 모듈 dex/oat/vdex/art (add_sus_map 필요)","t_hide_overlay_idmap":"오버레이 idmap 숨기기","s_hide_overlay_idmap":"Native Detector ‘injection’ 표시 대응 (add_sus_map 필요)","diag_sum_own":"직접 결정:","unsaved":"저장하지 않은 변경 사항이 있습니다.","b_revert":"변경 취소","reloaded":"새로고침됨","log_empty":"(비어 있음: 디버그 로그를 켜세요)","save_err":"목록을 쓰지 못했습니다. 변경 사항은 페이지에 남아 있습니다."},
    "zh-Hans": {"brand_sub":"全视守护","motto":"伟大建筑师之眼常醒 — KriSUSFS 守望","loading":"正在读取状态…","v_active":"守护已激活","v_partial":"部分启用","v_off":"未运行","d_active":"SUSFS 已接入，内核已隐藏","d_partial":"SUSFS 有响应，但并非所有功能已启用","d_off":"内核不支持 SUSFS 或模块未激活","c_state":"状态","k_susfs":"SUSFS","k_variant":"变体","k_features":"内核功能","k_kernel":"内核","k_uname":"uname","k_boot":"Verified boot","k_marker":"..5.u.S 标记","c_core":"核心隐藏","c_props":"引导加载器与属性","c_adv":"高级","c_lists":"自定义路径","c_about":"关于","f_uname_r":"uname 内核发行版","f_uname_v":"uname 内核版本","b_save_uname":"保存 uname","b_save_lists":"保存列表","b_log":"显示日志","a_theme":"主题","a_dark":"深色","a_light":"浅色","a_glass":"Liquid Glass","a_lang":"语言","a_reload":"刷新","m_live":"立即生效","m_boot":"重启后生效","applied":"已保存并应用","pend":"等待重启：","lists_note":"每行一个路径。以 # 开头的行将被忽略。","tab_status":"状态","tab_settings":"守护","tab_lists":"列表","marker_clean":"干净","marker_leak":"泄露","saved":"已保存","reboot_apply":"已保存 — 重启后生效","err":"错误","defer":"属性伪装已交由 KRINTEGRITY","owned":"设置模块：","t_su_compat":"SU 兼容性","s_su_compat":"用户空间 su (ksud 功能)","t_kernel_umount":"内核 umount","s_kernel_umount":"由内核隐藏模块挂载","t_selinux_hide":"隐藏 SELinux","s_selinux_hide":"掩盖 KernelSU 策略修改","t_hide_sus_mounts":"隐藏 sus 挂载","s_hide_sus_mounts":"对非 root 进程隐藏","t_avc_log_spoof":"伪装 AVC 日志","s_avc_log_spoof":"从枚举中隐藏 'su' 域","t_spoof_uname":"伪装 uname","s_spoof_uname":"伪造内核 release/version","t_hide_ksu_dirs":"清除 KSU 痕迹","s_hide_ksu_dirs":"管理器目录 + /sdcard 上的 ..5.u.S","t_hide_adb_socket":"隐藏 adb 套接字","s_hide_adb_socket":"/dev/socket/adbd","t_stock_tmp":"原厂 /data/local/tmp","s_stock_tmp":"inode、所有者和权限与出厂一致","t_hide_tool_traces":"隐藏 root 工具痕迹","s_hide_tool_traces":"/data 中的 Stryker、NoActive、Freezer 等","t_hide_tmp":"隐藏 /data/local/tmp","s_hide_tmp":"临时文件夹内容","t_hide_sdcard":"隐藏 /sdcard/Android","s_hide_sdcard":"非标准文件夹","t_hide_data_adb":"隐藏 /data/adb","s_hide_data_adb":"应用可见的头号 root 痕迹","t_hide_zygisk_maps":"隐藏 zygisk 映射","s_hide_zygisk_maps":"/proc/self/maps 中的模块 .so","t_hide_module_mounts":"隐藏模块挂载","s_hide_module_mounts":"sus_mount，不卸载 (需要 add_sus_mount)","t_hide_oplusex_overlays":"隐藏 oplusex 叠加层","s_hide_oplusex_overlays":"Native Detector 表面修饰 (需要 add_sus_mount)","t_spoof_props":"伪装属性","s_spoof_props":"verified boot、ro.debuggable…","t_spoof_patch_os":"系统补丁","s_spoof_patch_os":"ro.build.version.security_patch","t_spoof_patch_vendor":"供应商补丁","s_spoof_patch_vendor":"ro.vendor.build.security_patch","t_custom_uname":"自定义 uname","s_custom_uname":"使用下方的值","t_uid_filter":"UID 过滤","s_uid_filter":"对所有应用的优先过滤","t_disable_child_restrict":"解除进程限制","s_disable_child_restrict":"phantom process monitor","t_hide_oem_unlock":"隐藏 OEM 解锁","s_hide_oem_unlock":"解锁开关状态","t_shrink_log":"缩减 logcat","s_shrink_log":"256K 缓冲区","t_debug_log":"调试日志","s_debug_log":"susfs enable_log + logs.txt","t_hide_recovery":"隐藏 Recovery 痕迹","s_hide_recovery":"/sdcard 上的 TWRP / OrangeFox 文件夹","t_hide_rom_traces":"隐藏第三方 ROM 痕迹","s_hide_rom_traces":"addon.d 与 lineage init 脚本","t_hide_module_loops":"隐藏模块 loop","s_hide_module_loops":"模块镜像的 /proc/fs/*/loop","t_spoof_cmdline":"伪装 bootconfig","s_spoof_cmdline":"/proc 中的 verifiedbootstate 与 device_state","t_hide_tool_uids":"隐藏 root 工具的 UID","s_hide_tool_uids":"运行中的管理器或工具不响应 getpriority","f_uid":"root 工具的 UID：软件包","n_uid":"每行一个软件包，作为内置列表的补充。需开启“隐藏 root 工具的 UID”：仅对 getpriority 隐藏，不隐藏软件包本身。","f_keep":"保持可见","n_keep":"/data/local/tmp 和 /sdcard 自动隐藏的例外：完整路径，可用 * 和 ?。此处列出的内容检测应用也能看到。","w_keep":"匹配范围过大：末尾的 /* 会关闭整个文件夹的隐藏，单独一个 * 则不起作用。","n_umount":"仅对在 root 管理器中开启“卸载模块”（Umount modules）的应用和隔离进程生效。","feat_sub":"内核中已启用的 SUSFS 功能","tab_diag":"检查","c_diag":"诊断","diag_desc":"只读检查 VFS 元数据：查找检测器用来发现挂载的 st_dev 不一致、overlay 后端和 UID 缺口。不做任何更改。","diag_run":"开始检查","diag_copy":"复制","diag_save":"存到 Download","diag_s1":"奠下第一块石：模块文件","diag_s2":"用水平仪校对：同目录的邻居","diag_s3":"用圆规丈量：挂载点","diag_s4":"换一双眼睛看：普通用户","diag_s5":"用直角尺检验：ASB 绑定","diag_s6":"清点弟兄：进程与软件包","diag_s7":"盖上封印：SELinux 与 root 挂载","diag_done":"神眼已开","diag_sec":"秒","diag_sum_ok":"没有需要注意的内容。","diag_sum_warn":"值得注意：","diag_sum_fine":"已对齐：","diag_slow":"检查未能在两分钟内完成。以下是已收集的内容。","diag_copied":"已复制","diag_saved":"报告已保存：","diag_missing":"模块中找不到检查脚本。","diag_nobridge":"没有 root 桥接：请在 root 管理器中打开 WebUI。","diag_empty":"输出为空。","t_hide_dex_maps":"隐藏 dex/odex 映射","s_hide_dex_maps":"/proc/self/maps 中的模块 dex/oat/vdex/art（需要 add_sus_map）","t_hide_overlay_idmap":"隐藏 overlay idmap","s_hide_overlay_idmap":"针对 Native Detector “injection” 的表面处理（需要 add_sus_map）","diag_sum_own":"由您决定：","unsaved":"有未保存的更改。","b_revert":"放弃更改","reloaded":"已刷新","log_empty":"（空：请开启调试日志）","save_err":"无法写入列表，您的更改仍保留在页面上。"},
    "zh-Hant": {"brand_sub":"全視之守","motto":"偉大建築師之眼常醒 — KriSUSFS 守望","loading":"正在讀取狀態…","v_active":"守護生效","v_partial":"部分生效","v_off":"未運作","d_active":"SUSFS 已接上，核心已隱藏","d_partial":"SUSFS 有回應，但並非所有功能皆已啟用","d_off":"核心不支援 SUSFS，或模組未啟用","c_state":"狀態","k_susfs":"SUSFS","k_variant":"變體","k_features":"核心功能","k_kernel":"核心","k_uname":"uname","k_boot":"Verified boot","k_marker":"..5.u.S 標記","c_core":"主要隱藏","c_props":"開機載入器與屬性","c_adv":"進階","c_lists":"自訂路徑","c_about":"關於","f_uname_r":"uname 核心發行版本 (release)","f_uname_v":"uname 核心版本 (version)","b_save_uname":"儲存 uname","b_save_lists":"儲存清單","b_log":"顯示日誌","a_theme":"主題","a_dark":"深色","a_light":"淺色","a_glass":"Liquid Glass","a_lang":"語言","a_reload":"重新整理","m_live":"立即生效","m_boot":"重新開機後生效","applied":"已儲存並套用","pend":"等待重新開機：","lists_note":"每行一個路徑。以 # 開頭的行將被忽略。","tab_status":"狀態","tab_settings":"守護","tab_lists":"清單","marker_clean":"乾淨","marker_leak":"外洩","saved":"已儲存","reboot_apply":"已儲存 — 重新開機後生效","err":"錯誤","defer":"屬性偽裝交由 KRINTEGRITY 負責","owned":"設定於模組","t_su_compat":"SU 相容性","s_su_compat":"使用者空間 su（ksud 功能）","t_kernel_umount":"核心 umount","s_kernel_umount":"由核心隱藏模組掛載","t_selinux_hide":"隱藏 SELinux","s_selinux_hide":"遮蔽 KernelSU 的策略修改","t_hide_sus_mounts":"隱藏 sus 掛載點","s_hide_sus_mounts":"對非 root 行程隱藏","t_avc_log_spoof":"偽裝 AVC 日誌","s_avc_log_spoof":"使 'su' 網域免於列舉","t_spoof_uname":"偽裝 uname","s_spoof_uname":"偽造核心 release/version","t_hide_ksu_dirs":"清除 KSU 痕跡","s_hide_ksu_dirs":"管理器目錄 + /sdcard 上的 ..5.u.S","t_hide_adb_socket":"隱藏 adb socket","s_hide_adb_socket":"/dev/socket/adbd","t_stock_tmp":"原廠 /data/local/tmp","s_stock_tmp":"inode、擁有者與權限與出廠一致","t_hide_tool_traces":"隱藏 root 工具痕跡","s_hide_tool_traces":"/data 中的 Stryker、NoActive、Freezer 等","t_hide_tmp":"隱藏 /data/local/tmp","s_hide_tmp":"暫存資料夾內容","t_hide_sdcard":"隱藏 /sdcard/Android","s_hide_sdcard":"非標準資料夾","t_hide_data_adb":"隱藏 /data/adb","s_hide_data_adb":"應用程式可見的頭號 root 破綻","t_hide_zygisk_maps":"隱藏 zygisk 映射","s_hide_zygisk_maps":"/proc/self/maps 中的模組 .so","t_hide_module_mounts":"隱藏模組掛載","s_hide_module_mounts":"sus_mount，不卸載（需 add_sus_mount）","t_hide_oplusex_overlays":"隱藏 oplusex 覆蓋層","s_hide_oplusex_overlays":"Native Detector 的門面修飾（需 add_sus_mount）","t_spoof_props":"偽裝屬性","s_spoof_props":"verified boot、ro.debuggable…","t_spoof_patch_os":"系統修補等級","s_spoof_patch_os":"ro.build.version.security_patch","t_spoof_patch_vendor":"廠商修補等級","s_spoof_patch_vendor":"ro.vendor.build.security_patch","t_custom_uname":"自訂 uname","s_custom_uname":"使用下方的值","t_uid_filter":"UID 過濾器","s_uid_filter":"針對所有應用程式的優先過濾","t_disable_child_restrict":"解除行程限制","s_disable_child_restrict":"phantom process monitor","t_hide_oem_unlock":"隱藏 OEM 解鎖","s_hide_oem_unlock":"解鎖開關狀態","t_shrink_log":"縮減 logcat","s_shrink_log":"256K 緩衝區","t_debug_log":"除錯日誌","s_debug_log":"susfs enable_log + logs.txt","t_hide_recovery":"隱藏 Recovery 痕跡","s_hide_recovery":"/sdcard 上的 TWRP / OrangeFox 資料夾","t_hide_rom_traces":"隱藏第三方 ROM 痕跡","s_hide_rom_traces":"addon.d 與 lineage init 腳本","t_hide_module_loops":"隱藏模組 loop","s_hide_module_loops":"模組映像的 /proc/fs/*/loop","t_spoof_cmdline":"偽裝 bootconfig","s_spoof_cmdline":"/proc 中的 verifiedbootstate 與 device_state","t_hide_tool_uids":"隱藏 root 工具的 UID","s_hide_tool_uids":"執行中的管理器或工具不回應 getpriority","f_uid":"root 工具的 UID：套件","n_uid":"每行一個套件，作為內建清單的補充。需開啟「隱藏 root 工具的 UID」：僅對 getpriority 隱藏，不隱藏套件本身。","f_keep":"保持可見","n_keep":"/data/local/tmp 與 /sdcard 自動隱藏的例外：完整路徑，可用 * 和 ?。此處列出的內容偵測應用程式也看得到。","w_keep":"比對範圍過大：結尾的 /* 會關閉整個資料夾的隱藏，單獨一個 * 則沒有作用。","n_umount":"僅對在 root 管理器中開啟「卸載模組」（Umount modules）的應用程式與隔離行程生效。","feat_sub":"核心中已啟用的 SUSFS 功能","tab_diag":"檢查","c_diag":"診斷","diag_desc":"唯讀檢查 VFS 中繼資料：尋找偵測器用來發現掛載的 st_dev 不一致、overlay 後端與 UID 缺口。不做任何變更。","diag_run":"開始檢查","diag_copy":"複製","diag_save":"存到 Download","diag_s1":"奠下第一塊石：模組檔案","diag_s2":"用水平儀校對：同目錄的鄰居","diag_s3":"用圓規丈量：掛載點","diag_s4":"換一雙眼睛看：一般使用者","diag_s5":"用直角尺檢驗：ASB 綁定","diag_s6":"清點弟兄：行程與套件","diag_s7":"蓋上封印：SELinux 與 root 掛載","diag_done":"神眼已開","diag_sec":"秒","diag_sum_ok":"沒有需要注意的內容。","diag_sum_warn":"值得注意：","diag_sum_fine":"已對齊：","diag_slow":"檢查未能在兩分鐘內完成。以下是已收集的內容。","diag_copied":"已複製","diag_saved":"報告已儲存：","diag_missing":"模組中找不到檢查指令稿。","diag_nobridge":"沒有 root 橋接：請在 root 管理器中開啟 WebUI。","diag_empty":"輸出為空。","t_hide_dex_maps":"隱藏 dex/odex 映射","s_hide_dex_maps":"/proc/self/maps 中的模組 dex/oat/vdex/art（需要 add_sus_map）","t_hide_overlay_idmap":"隱藏 overlay idmap","s_hide_overlay_idmap":"針對 Native Detector「injection」的表面處理（需要 add_sus_map）","diag_sum_own":"由您決定：","unsaved":"有未儲存的變更。","b_revert":"捨棄變更","reloaded":"已重新整理","log_empty":"（空白：請開啟除錯日誌）","save_err":"無法寫入清單，您的變更仍保留在頁面上。"}
  };
  // Recommendations after the check. r_*: the reasons of diagnostics/list_advice.sh, {x} = its detail.
  var REC = {
    "ru": {"rec_title":"Рекомендации","rec_report":"Отчёт","rec_none":"Вносить нечего: то, что нашла проверка, модуль уже скрывает сам, лишних строк в списках нет.","rec_part":"Часть проверок не выполнена, подробности в отчёте.","rec_all":"Внести всё","rec_add":"Внести","rec_del":"Убрать","rec_move":"Перенести","rec_go":"Открыть","rec_done":"Готово","rec_toast":"Списки изменены, но не записаны. Нажмите «{x}»","rec_note":"Пока не нажать «{x}», ничего не записано. Пути и карты SUSFS скрывает только от приложений, для которых root-менеджер размонтирует модули.","rec_more":"Более слабых советов, не показанных здесь:","r_sd":"Это имя детекторы спрашивают напрямую. Файловый менеджер без root тоже перестанет его видеть.","r_sd_own":"Детекторы знают это имя, но оно обычное. Вносите, только если это след root-утилиты, а не ваша папка.","r_rootbin":"Классическое место su и busybox: его проверяют почти все детекторы root. Самим утилитам скрытие не мешает.","r_tmp_dot":"На стоке папка /data/local/tmp пуста. Имена с точки автоматическое скрытие пропускает, а этот файл лежит здесь больше суток.","r_map":"Файл модуля {x} отображён в память приложений: путь /data/adb виден в /proc/self/maps.","r_umount":"Живой маунт модуля {x}: строка видна в mountinfo. Действует только на приложения с включённым «Размонтировать модули». Файлы модуля там тоже пропадут.","r_uid_run":"Root-утилита работает сейчас и отвечает на getpriority, а встроенный список её не знает.","r_uid_inst":"Root-утилита установлена, встроенный список её не знает: запущенная, она выдаст себя через getpriority.","r_volatile":"add_sus_path срабатывает один раз при загрузке, когда /sdcard ещё закрыта, и теряется, если файл создан заново. Здесь нужен add_sus_path_loop.","r_sysfile":"Это родной файл прошивки: скрытие ломает его для приложений, а пропажа заметна детектору. Строку маунта это не убирает.","r_wide":"Шаблон оставляет видимой всю папку: автоматическое скрытие в ней выключено.","r_keep":"Из-за этой строки приложениям виден {x}, а детекторы ищут его по имени. Уберите, если исключение больше не нужно.","r_uid_sys":"Это системное приложение: на обычном телефоне оно отвечает на getpriority, и молчание само заметно.","r_auto":"Модуль уже скрывает это сам, строка лишняя.","r_dead":"Сейчас этого на телефоне нет, строка ничего не делает.","r_dead_loop":"Сейчас этого на телефоне нет. Уберите строку, только если файл больше не появится: вернётся — она снова его скроет.","r_nomount":"Это не точка монтирования, размонтировать нечего.","r_dup":"Строка повторяется.","r_noop":"В этом поле такая строка не действует.","r_owner":"Этот маунт ведёт {x}: он сам решает, от кого его прятать.","r_sw":"Список не нужен: для этого есть переключатель, он выключен. Найдено: {x}","rec_have":"Уже скрыто:","rec_scope":"Пути и карты скрыты только от приложений, у которых в root-менеджере включено «Размонтировать модули». Включите его тем, кто ищет root.","r_umount_ov":"Оверлей модуля {x} с обычным id: приложения его видят, и это не сбой KriSUSFS. Вносите, только если он мешает: во всех приложениях с «Размонтировать модули» файлы модуля пропадут, остальные увидят маунт как раньше.","r_ov_rro":"Оверлей модуля {x} с темой или ресурсами виден приложениям. Это не сбой KriSUSFS, лучше оставить как есть: эти файлы открывают сами приложения. Строка в kernel umount уберёт его во всех приложениях с «Размонтировать модули», но тема там пропадёт, а ресурсы могут сломаться.","r_ov_idle":"Оверлей модуля {x} виден приложениям, и это не сбой KriSUSFS. Строка в kernel umount здесь не поможет: размонтирование ядром выключено или это целый раздел. Убрать его может только сам модуль: его настройки или отключение."},
    "en": {"rec_title":"Recommendations","rec_report":"Report","rec_none":"Nothing to enter: what the check found, the module already hides by itself, and the lists hold no needless lines.","rec_part":"Part of the check was not done, see the report.","rec_all":"Add all","rec_add":"Add","rec_del":"Remove","rec_move":"Move","rec_go":"Open","rec_done":"Done","rec_toast":"The lists are changed but not written. Press “{x}”","rec_note":"Nothing is written until you press “{x}”. SUSFS hides paths and maps only from apps the root manager unmounts modules for.","rec_more":"Weaker advice not shown here:","r_sd":"Detectors ask for this name directly. A file manager without root will stop seeing it too.","r_sd_own":"Detectors know this name, but it is an everyday one. Add it only if a root tool left it, not if the folder is yours.","r_rootbin":"The classic place of su and busybox: nearly every root detector checks it. Hiding does not get in the way of the tools.","r_tmp_dot":"On a stock phone /data/local/tmp is empty. Automatic hiding skips dot-names, and this one has been here for over a day.","r_map":"A file of the module {x} is mapped into apps: a /data/adb path shows in /proc/self/maps.","r_umount":"A live mount of the module {x}: its line shows in mountinfo. Acts only on apps with “Umount modules” on. The files of the module are gone there too.","r_uid_run":"This root tool is running and answers getpriority, and the built-in list does not know it.","r_uid_inst":"This root tool is installed and the built-in list does not know it: once running, it gives itself away through getpriority.","r_volatile":"add_sus_path works once, at boot, while /sdcard is still locked, and is lost when the file is made anew. This needs add_sus_path_loop.","r_sysfile":"This is the phone's own system file: hiding breaks it for apps, and a detector notices the gap. It does not remove a mount line.","r_wide":"The pattern keeps the whole folder visible: automatic hiding is off there.","r_keep":"This line lets apps see {x}, and detectors look for it by name. Remove it if you no longer need the exception.","r_uid_sys":"This is a system app: on an ordinary phone it answers getpriority, so its silence stands out.","r_auto":"The module already hides this by itself, the line is needless.","r_dead":"This is not on the phone now, the line does nothing.","r_dead_loop":"This is not on the phone now. Remove the line only if the file will not come back: if it does, the line hides it again.","r_nomount":"This is not a mount point, there is nothing to unmount.","r_dup":"The line is repeated.","r_noop":"Such a line has no effect in this field.","r_owner":"{x} looks after this mount and decides itself whom to hide it from.","r_sw":"No list needed: there is a switch for this, and it is off. Found: {x}","rec_have":"Already hidden:","rec_scope":"Paths and maps are hidden only from apps with “Umount modules” on in the root manager. Turn it on for the apps that look for root.","r_umount_ov":"An overlay of the module {x} with an ordinary id: apps see it, and it is not a KriSUSFS fault. Enter it only if it gets in the way: in every app with “Umount modules” on the files of the module are gone, all others see the mount as before.","r_ov_rro":"An overlay of the module {x} with a theme or resources is visible to apps. It is not a KriSUSFS fault and is best left alone: the apps open these files themselves. A kernel umount line takes it away in every app with “Umount modules” on, but the theme is lost there and resources may break.","r_ov_idle":"An overlay of the module {x} is visible to apps, and it is not a KriSUSFS fault. A kernel umount line does not help here: unmounting by the kernel is off, or this is a whole partition. Only the module itself can remove it: its settings or switching it off."},
    "uk": {"rec_title":"Рекомендації","rec_report":"Звіт","rec_none":"Вносити нічого: те, що знайшла перевірка, модуль уже приховує сам, зайвих рядків у списках немає.","rec_part":"Частину перевірок не виконано, подробиці у звіті.","rec_all":"Внести все","rec_add":"Внести","rec_del":"Прибрати","rec_move":"Перенести","rec_go":"Відкрити","rec_done":"Готово","rec_toast":"Списки змінено, але не записано. Натисніть «{x}»","rec_note":"Доки не натиснути «{x}», нічого не записано. Шляхи й карти SUSFS приховує лише від застосунків, для яких root-менеджер розмонтовує модулі.","rec_more":"Слабших порад, не показаних тут:","r_sd":"Це ім'я детектори питають напряму. Файловий менеджер без root теж перестане його бачити.","r_sd_own":"Детектори знають це ім'я, але воно звичайне. Вносьте, лише якщо це слід root-утиліти, а не ваша тека.","r_rootbin":"Класичне місце su та busybox: його перевіряють майже всі детектори root. Самим утилітам приховування не заважає.","r_tmp_dot":"На стоку тека /data/local/tmp порожня. Імена з крапки автоматичне приховування пропускає, а цей файл лежить тут понад добу.","r_map":"Файл модуля {x} відображено в пам'ять застосунків: шлях /data/adb видно в /proc/self/maps.","r_umount":"Живий маунт модуля {x}: рядок видно в mountinfo. Діє лише на застосунки з увімкненим «Розмонтувати модулі». Файли модуля там теж зникнуть.","r_uid_run":"Root-утиліта зараз працює і відповідає на getpriority, а вбудований список її не знає.","r_uid_inst":"Root-утиліту встановлено, вбудований список її не знає: запущена, вона видасть себе через getpriority.","r_volatile":"add_sus_path спрацьовує один раз під час завантаження, коли /sdcard ще закрита, і губиться, якщо файл створено заново. Тут потрібен add_sus_path_loop.","r_sysfile":"Це рідний файл прошивки: приховування ламає його для застосунків, а зникнення помітне детектору. Рядок маунта це не прибирає.","r_wide":"Шаблон лишає видимою всю теку: автоматичне приховування в ній вимкнено.","r_keep":"Через цей рядок застосункам видно {x}, а детектори шукають його за ім'ям. Приберіть, якщо виняток більше не потрібен.","r_uid_sys":"Це системний застосунок: на звичайному телефоні він відповідає на getpriority, і мовчання саме помітне.","r_auto":"Модуль уже приховує це сам, рядок зайвий.","r_dead":"Зараз цього на телефоні немає, рядок нічого не робить.","r_dead_loop":"Зараз цього на телефоні немає. Приберіть рядок, лише якщо файл більше не з’явиться: повернеться — рядок знову його приховає.","r_nomount":"Це не точка монтування, розмонтовувати нічого.","r_dup":"Рядок повторюється.","r_noop":"У цьому полі такий рядок не діє.","r_owner":"Цей маунт веде {x}: він сам вирішує, від кого його ховати.","r_sw":"Список не потрібен: для цього є перемикач, він вимкнений. Знайдено: {x}","rec_have":"Уже приховано:","rec_scope":"Шляхи й карти приховано лише від застосунків, для яких у root-менеджері ввімкнено «Розмонтувати модулі». Увімкніть його тим, хто шукає root.","r_umount_ov":"Оверлей модуля {x} зі звичайним id: застосунки його бачать, і це не збій KriSUSFS. Вносьте, лише якщо він заважає: в усіх застосунках із «Розмонтувати модулі» файли модуля зникнуть, решта бачитиме маунт, як і раніше.","r_ov_rro":"Оверлей модуля {x} з темою чи ресурсами видно застосункам. Це не збій KriSUSFS, краще лишити як є: ці файли відкривають самі застосунки. Рядок у kernel umount прибере його в усіх застосунках із «Розмонтувати модулі», але тема там зникне, а ресурси можуть зламатися.","r_ov_idle":"Оверлей модуля {x} видно застосункам, і це не збій KriSUSFS. Рядок у kernel umount тут не допоможе: розмонтування ядром вимкнено або це цілий розділ. Прибрати його може лише сам модуль: його налаштування або вимкнення."},
    "de": {"rec_title":"Empfehlungen","rec_report":"Bericht","rec_none":"Nichts einzutragen: Was die Prüfung fand, verbirgt das Modul bereits selbst, und die Listen haben keine überflüssigen Zeilen.","rec_part":"Ein Teil der Prüfung fehlt, Näheres im Bericht.","rec_all":"Alles eintragen","rec_add":"Eintragen","rec_del":"Entfernen","rec_move":"Verschieben","rec_go":"Öffnen","rec_done":"Fertig","rec_toast":"Listen geändert, aber nicht gespeichert. Tippe auf „{x}“","rec_note":"Bis du auf „{x}“ tippst, wird nichts gespeichert. SUSFS verbirgt Pfade und Maps nur vor Apps, für die der Root-Manager Module aushängt.","rec_more":"Schwächere Hinweise, hier nicht gezeigt:","r_sd":"Detektoren fragen direkt nach diesem Namen. Auch ein Dateimanager ohne Root sieht ihn dann nicht mehr.","r_sd_own":"Detektoren kennen diesen Namen, doch er ist alltäglich. Nur eintragen, wenn er von einem Root-Werkzeug stammt und nicht dein Ordner ist.","r_rootbin":"Der klassische Ort von su und busybox: Fast jeder Root-Detektor prüft ihn. Die Werkzeuge selbst stört das Verbergen nicht.","r_tmp_dot":"Ab Werk ist /data/local/tmp leer. Namen mit Punkt überspringt das automatische Verbergen, und diese Datei liegt hier seit über einem Tag.","r_map":"Eine Datei des Moduls {x} ist in Apps eingeblendet: Ein Pfad aus /data/adb steht in /proc/self/maps.","r_umount":"Aktiver Mount des Moduls {x}: Seine Zeile steht in mountinfo. Wirkt nur bei Apps mit aktivem „Umount modules“. Auch die Dateien des Moduls fehlen dort dann.","r_uid_run":"Dieses Root-Werkzeug läuft gerade und antwortet auf getpriority, die eingebaute Liste kennt es nicht.","r_uid_inst":"Dieses Root-Werkzeug ist installiert, die eingebaute Liste kennt es nicht: Läuft es, verrät es sich über getpriority.","r_volatile":"add_sus_path wirkt einmal beim Start, solange /sdcard noch gesperrt ist, und geht verloren, wenn die Datei neu entsteht. Hier gehört add_sus_path_loop hin.","r_sysfile":"Das ist eine eigene Systemdatei des Telefons: Verbergen macht sie für Apps kaputt, und die Lücke fällt auf. Die Mount-Zeile verschwindet davon nicht.","r_wide":"Das Muster lässt den ganzen Ordner sichtbar: Das automatische Verbergen ist dort aus.","r_keep":"Wegen dieser Zeile sehen Apps {x}, und Detektoren suchen danach. Entfernen, wenn die Ausnahme nicht mehr nötig ist.","r_uid_sys":"Das ist eine System-App: Auf einem normalen Telefon antwortet sie auf getpriority, ihr Schweigen fällt auf.","r_auto":"Das Modul verbirgt das bereits selbst, die Zeile ist überflüssig.","r_dead":"Das gibt es auf dem Telefon gerade nicht, die Zeile bewirkt nichts.","r_dead_loop":"Das gibt es gerade nicht auf dem Telefon. Entfernen Sie die Zeile nur, wenn die Datei nicht wiederkommt: Sonst verbirgt die Zeile sie erneut.","r_nomount":"Das ist kein Einhängepunkt, es gibt nichts auszuhängen.","r_dup":"Die Zeile ist doppelt.","r_noop":"In diesem Feld wirkt eine solche Zeile nicht.","r_owner":"Um diesen Mount kümmert sich {x} und entscheidet selbst, vor wem er verborgen wird.","r_sw":"Keine Liste nötig: Dafür gibt es einen Schalter, er ist aus. Gefunden: {x}","rec_have":"Bereits verborgen:","rec_scope":"Pfade und Maps sind nur vor Apps verborgen, bei denen im Root-Manager „Umount modules“ aktiv ist. Aktivieren Sie es für Apps, die nach Root suchen.","r_umount_ov":"Overlay des Moduls {x} mit gewöhnlicher ID: Apps sehen es, und das ist kein Fehler von KriSUSFS. Nur eintragen, wenn es stört: In allen Apps mit „Umount modules“ fehlen dann die Dateien des Moduls, alle anderen sehen den Mount wie bisher.","r_ov_rro":"Ein Overlay des Moduls {x} mit Theme oder Ressourcen ist für Apps sichtbar. Das ist kein Fehler von KriSUSFS und bleibt besser so: Die Apps öffnen diese Dateien selbst. Eine Zeile in kernel umount entfernt es in allen Apps mit „Umount modules“, aber dort fehlt dann das Theme, und Ressourcen können kaputtgehen.","r_ov_idle":"Ein Overlay des Moduls {x} ist für Apps sichtbar, und das ist kein Fehler von KriSUSFS. Eine Zeile in kernel umount hilft hier nicht: Das Aushängen durch den Kernel ist aus, oder es ist eine ganze Partition. Nur das Modul selbst kann es entfernen: über seine Einstellungen oder durch Abschalten."},
    "es": {"rec_title":"Recomendaciones","rec_report":"Informe","rec_none":"Nada que añadir: lo que encontró la comprobación ya lo oculta el módulo por sí solo, y las listas no tienen líneas de más.","rec_part":"Parte de la comprobación no se hizo, los detalles están en el informe.","rec_all":"Añadir todo","rec_add":"Añadir","rec_del":"Quitar","rec_move":"Mover","rec_go":"Abrir","rec_done":"Hecho","rec_toast":"Las listas han cambiado, pero no se han guardado. Pulsa «{x}»","rec_note":"Nada se guarda hasta que pulses «{x}». SUSFS oculta rutas y mapas solo a las apps para las que el gestor root desmonta los módulos.","rec_more":"Consejos más débiles que no se muestran:","r_sd":"Los detectores preguntan directamente por este nombre. Un gestor de archivos sin root también dejará de verlo.","r_sd_own":"Los detectores conocen este nombre, pero es corriente. Añádelo solo si lo dejó una herramienta root y no es tu carpeta.","r_rootbin":"El lugar clásico de su y busybox: casi todos los detectores de root lo miran. Ocultarlo no estorba a las herramientas.","r_tmp_dot":"De fábrica /data/local/tmp está vacía. La ocultación automática omite los nombres con punto, y este archivo lleva aquí más de un día.","r_map":"Un archivo del módulo {x} está mapeado en las apps: una ruta de /data/adb se ve en /proc/self/maps.","r_umount":"Montaje activo del módulo {x}: su línea se ve en mountinfo. Solo actúa en apps con «Umount modules» activado. Allí también desaparecen los archivos del módulo.","r_uid_run":"Esta herramienta root está en marcha y responde a getpriority, y la lista integrada no la conoce.","r_uid_inst":"Esta herramienta root está instalada y la lista integrada no la conoce: en marcha se delata con getpriority.","r_volatile":"add_sus_path actúa una vez al arrancar, con /sdcard aún bloqueada, y se pierde si el archivo se crea de nuevo. Aquí hace falta add_sus_path_loop.","r_sysfile":"Es un archivo propio del sistema: ocultarlo lo rompe para las apps y el hueco se nota. La línea del montaje no desaparece.","r_wide":"El patrón deja visible toda la carpeta: allí la ocultación automática está desactivada.","r_keep":"Por esta línea las apps ven {x}, y los detectores lo buscan por su nombre. Quítala si ya no necesitas la excepción.","r_uid_sys":"Es una app del sistema: en un teléfono normal responde a getpriority, y su silencio llama la atención.","r_auto":"El módulo ya lo oculta por sí mismo, la línea sobra.","r_dead":"Ahora no está en el teléfono, la línea no hace nada.","r_dead_loop":"Ahora no está en el teléfono. Quite la línea solo si el archivo no va a volver: si vuelve, la línea lo ocultará de nuevo.","r_nomount":"No es un punto de montaje, no hay nada que desmontar.","r_dup":"La línea está repetida.","r_noop":"En este campo una línea así no tiene efecto.","r_owner":"De este montaje se ocupa {x}, que decide a quién ocultarlo.","r_sw":"No hace falta una lista: hay un interruptor para esto y está apagado. Encontrado: {x}","rec_have":"Ya oculto:","rec_scope":"Las rutas y los mapas se ocultan solo a las apps con «Umount modules» activado en el gestor root. Actívelo en las que buscan root.","r_umount_ov":"Overlay del módulo {x} con id corriente: las apps lo ven y no es un fallo de KriSUSFS. Añádalo solo si molesta: en todas las apps con «Umount modules» desaparecen los archivos del módulo; las demás ven el montaje como antes.","r_ov_rro":"Un overlay del módulo {x} con un tema o recursos es visible para las apps. No es un fallo de KriSUSFS y es mejor dejarlo: las propias apps abren esos archivos. Una línea en kernel umount lo quita en todas las apps con «Umount modules», pero allí se pierde el tema y los recursos pueden fallar.","r_ov_idle":"Un overlay del módulo {x} es visible para las apps y no es un fallo de KriSUSFS. Una línea en kernel umount no ayuda aquí: el desmontaje por el núcleo está apagado o es una partición entera. Solo el propio módulo puede quitarlo: con sus ajustes o desactivándolo."},
    "fr": {"rec_title":"Recommandations","rec_report":"Rapport","rec_none":"Rien à ajouter : ce que l'examen a trouvé, le module le cache déjà lui-même, et les listes n'ont aucune ligne inutile.","rec_part":"Une partie de la vérification n'a pas été faite, voir le rapport.","rec_all":"Tout ajouter","rec_add":"Ajouter","rec_del":"Retirer","rec_move":"Déplacer","rec_go":"Ouvrir","rec_done":"Fait","rec_toast":"Listes modifiées, mais pas enregistrées. Appuyez sur « {x} »","rec_note":"Rien n'est enregistré avant d'appuyer sur « {x} ». SUSFS ne cache chemins et maps qu'aux apps pour lesquelles le gestionnaire root démonte les modules.","rec_more":"Conseils plus faibles, non affichés :","r_sd":"Les détecteurs demandent ce nom directement. Un gestionnaire de fichiers sans root ne le verra plus non plus.","r_sd_own":"Les détecteurs connaissent ce nom, mais il est courant. Ne l'ajoutez que s'il vient d'un outil root et non de vous.","r_rootbin":"L'endroit classique de su et busybox : presque tous les détecteurs de root le vérifient. Le cacher ne gêne pas les outils.","r_tmp_dot":"D'origine, /data/local/tmp est vide. Le masquage automatique ignore les noms avec un point, et ce fichier est là depuis plus d'un jour.","r_map":"Un fichier du module {x} est projeté dans les apps : un chemin de /data/adb se voit dans /proc/self/maps.","r_umount":"Montage actif du module {x} : sa ligne se voit dans mountinfo. N'agit que sur les apps où « Umount modules » est activé. Les fichiers du module y disparaissent aussi.","r_uid_run":"Cet outil root tourne en ce moment et répond à getpriority, et la liste intégrée ne le connaît pas.","r_uid_inst":"Cet outil root est installé et la liste intégrée ne le connaît pas : une fois lancé, il se trahit par getpriority.","r_volatile":"add_sus_path agit une fois au démarrage, quand /sdcard est encore verrouillé, et se perd si le fichier est recréé. Il faut ici add_sus_path_loop.","r_sysfile":"C'est un fichier système d'origine : le cacher le casse pour les apps et le vide se remarque. La ligne de montage ne disparaît pas.","r_wide":"Le motif laisse tout le dossier visible : le masquage automatique y est désactivé.","r_keep":"À cause de cette ligne les apps voient {x}, et les détecteurs le cherchent par son nom. Retirez-la si l'exception n'est plus utile.","r_uid_sys":"C'est une app système : sur un téléphone ordinaire elle répond à getpriority, son silence se remarque.","r_auto":"Le module le cache déjà lui-même, la ligne est inutile.","r_dead":"Ce n'est pas sur le téléphone en ce moment, la ligne ne fait rien.","r_dead_loop":"Absent du téléphone pour l'instant. Ne retirez la ligne que si le fichier ne doit pas revenir : s'il revient, elle le cachera de nouveau.","r_nomount":"Ce n'est pas un point de montage, il n'y a rien à démonter.","r_dup":"La ligne est en double.","r_noop":"Dans ce champ, une telle ligne n'a aucun effet.","r_owner":"{x} s'occupe de ce montage et décide lui-même à qui le cacher.","r_sw":"Pas besoin de liste : il y a un réglage pour cela, et il est désactivé. Trouvé : {x}","rec_have":"Déjà caché :","rec_scope":"Chemins et maps ne sont cachés qu'aux apps où « Umount modules » est activé dans le gestionnaire root. Activez-le pour celles qui cherchent le root.","r_umount_ov":"Overlay du module {x} avec un id ordinaire : les apps le voient, et ce n'est pas un défaut de KriSUSFS. Ne l'ajoutez que s'il gêne : dans toutes les apps avec « Umount modules », les fichiers du module disparaissent ; les autres voient le montage comme avant.","r_ov_rro":"Un overlay du module {x} avec un thème ou des ressources est visible des apps. Ce n'est pas un défaut de KriSUSFS, mieux vaut le laisser : les apps ouvrent elles-mêmes ces fichiers. Une ligne kernel umount le retire dans toutes les apps avec « Umount modules », mais le thème y est perdu et des ressources peuvent casser.","r_ov_idle":"Un overlay du module {x} est visible des apps, et ce n'est pas un défaut de KriSUSFS. Une ligne kernel umount n'aide pas ici : le démontage par le noyau est désactivé, ou c'est une partition entière. Seul le module peut le retirer : ses réglages ou sa désactivation."},
    "it": {"rec_title":"Consigli","rec_report":"Rapporto","rec_none":"Niente da aggiungere: ciò che la verifica ha trovato, il modulo lo nasconde già da solo, e gli elenchi non hanno righe superflue.","rec_part":"Parte della verifica non è stata eseguita, i dettagli sono nel rapporto.","rec_all":"Aggiungi tutto","rec_add":"Aggiungi","rec_del":"Rimuovi","rec_move":"Sposta","rec_go":"Apri","rec_done":"Fatto","rec_toast":"Liste modificate ma non salvate. Premi «{x}»","rec_note":"Nulla viene salvato finché non premi «{x}». SUSFS nasconde percorsi e mappe solo alle app per cui il gestore root smonta i moduli.","rec_more":"Consigli più deboli non mostrati:","r_sd":"I rilevatori chiedono direttamente questo nome. Anche un file manager senza root smetterà di vederlo.","r_sd_own":"I rilevatori conoscono questo nome, ma è comune. Aggiungilo solo se l'ha lasciato uno strumento root e non è una tua cartella.","r_rootbin":"Il posto classico di su e busybox: quasi tutti i rilevatori di root lo controllano. Nasconderlo non disturba gli strumenti.","r_tmp_dot":"Di fabbrica /data/local/tmp è vuota. L'occultamento automatico salta i nomi con il punto, e questo file è qui da oltre un giorno.","r_map":"Un file del modulo {x} è mappato nelle app: un percorso di /data/adb si vede in /proc/self/maps.","r_umount":"Mount attivo del modulo {x}: la sua riga si vede in mountinfo. Agisce solo sulle app con «Umount modules» attivo. Anche i file del modulo lì spariscono.","r_uid_run":"Questo strumento root è in esecuzione e risponde a getpriority, e la lista integrata non lo conosce.","r_uid_inst":"Questo strumento root è installato e la lista integrata non lo conosce: in esecuzione si tradisce con getpriority.","r_volatile":"add_sus_path agisce una volta all'avvio, con /sdcard ancora bloccata, e si perde se il file viene ricreato. Qui serve add_sus_path_loop.","r_sysfile":"È un file di sistema originale: nasconderlo lo rompe per le app e il vuoto si nota. La riga del mount non sparisce.","r_wide":"Il modello lascia visibile l'intera cartella: lì l'occultamento automatico è spento.","r_keep":"Per questa riga le app vedono {x}, e i rilevatori lo cercano per nome. Rimuovila se l'eccezione non serve più.","r_uid_sys":"È un'app di sistema: su un telefono normale risponde a getpriority, e il suo silenzio si nota.","r_auto":"Il modulo lo nasconde già da solo, la riga è superflua.","r_dead":"Ora non è sul telefono, la riga non fa nulla.","r_dead_loop":"Ora non c'è sul telefono. Togliete la riga solo se il file non tornerà: se torna, la riga lo nasconde di nuovo.","r_nomount":"Non è un punto di mount, non c'è nulla da smontare.","r_dup":"La riga è ripetuta.","r_noop":"In questo campo una riga così non ha effetto.","r_owner":"Di questo mount si occupa {x}, che decide a chi nasconderlo.","r_sw":"Non serve una lista: c'è un interruttore per questo ed è spento. Trovato: {x}","rec_have":"Già nascosto:","rec_scope":"Percorsi e mappe sono nascosti solo alle app con «Umount modules» attivo nel gestore root. Attivalo per le app che cercano il root.","r_umount_ov":"Overlay del modulo {x} con id normale: le app lo vedono e non è un difetto di KriSUSFS. Aggiungilo solo se dà fastidio: in tutte le app con «Umount modules» i file del modulo spariscono, le altre vedono il mount come prima.","r_ov_rro":"Un overlay del modulo {x} con un tema o risorse è visibile alle app. Non è un difetto di KriSUSFS ed è meglio lasciarlo: sono le app stesse ad aprire questi file. Una riga in kernel umount lo toglie in tutte le app con «Umount modules», ma lì il tema si perde e le risorse possono rompersi.","r_ov_idle":"Un overlay del modulo {x} è visibile alle app e non è un difetto di KriSUSFS. Una riga in kernel umount qui non aiuta: lo smontaggio dal kernel è spento o è un'intera partizione. Può toglierlo solo il modulo stesso: con le sue impostazioni o disattivandolo."},
    "pt": {"rec_title":"Recomendações","rec_report":"Relatório","rec_none":"Nada a adicionar: o que a verificação encontrou o módulo já oculta sozinho, e as listas não têm linhas a mais.","rec_part":"Parte da verificação não foi feita, veja o relatório.","rec_all":"Adicionar tudo","rec_add":"Adicionar","rec_del":"Remover","rec_move":"Mover","rec_go":"Abrir","rec_done":"Feito","rec_toast":"As listas mudaram, mas não foram salvas. Toque em “{x}”","rec_note":"Nada é salvo até você tocar em “{x}”. O SUSFS oculta caminhos e mapas só dos apps para os quais o gerenciador root desmonta os módulos.","rec_more":"Conselhos mais fracos não mostrados:","r_sd":"Os detectores perguntam direto por este nome. Um gerenciador de arquivos sem root também deixará de vê-lo.","r_sd_own":"Os detectores conhecem este nome, mas ele é comum. Adicione só se foi deixado por uma ferramenta root e não é sua pasta.","r_rootbin":"O lugar clássico do su e do busybox: quase todo detector de root o verifica. Ocultar não atrapalha as ferramentas.","r_tmp_dot":"De fábrica, /data/local/tmp é vazia. A ocultação automática pula nomes com ponto, e este arquivo está aqui há mais de um dia.","r_map":"Um arquivo do módulo {x} está mapeado nos apps: um caminho de /data/adb aparece em /proc/self/maps.","r_umount":"Montagem ativa do módulo {x}: sua linha aparece em mountinfo. Só age em apps com “Umount modules” ativado. Os arquivos do módulo também somem ali.","r_uid_run":"Esta ferramenta root está em execução e responde a getpriority, e a lista embutida não a conhece.","r_uid_inst":"Esta ferramenta root está instalada e a lista embutida não a conhece: em execução, ela se revela por getpriority.","r_volatile":"add_sus_path age uma vez na inicialização, com /sdcard ainda bloqueado, e se perde se o arquivo for recriado. Aqui é preciso add_sus_path_loop.","r_sysfile":"É um arquivo próprio do sistema: ocultá-lo o quebra para os apps, e a falta é notada. A linha da montagem não some.","r_wide":"O padrão deixa a pasta inteira visível: a ocultação automática está desligada nela.","r_keep":"Por causa desta linha os apps veem {x}, e os detectores o procuram pelo nome. Remova se a exceção não for mais necessária.","r_uid_sys":"É um app do sistema: num telefone comum ele responde a getpriority, e o silêncio chama a atenção.","r_auto":"O módulo já oculta isso sozinho, a linha é desnecessária.","r_dead":"Isto não está no telefone agora, a linha não faz nada.","r_dead_loop":"Não está no telefone agora. Remova a linha só se o arquivo não for voltar: se voltar, ela o oculta de novo.","r_nomount":"Não é um ponto de montagem, não há o que desmontar.","r_dup":"A linha está repetida.","r_noop":"Neste campo uma linha assim não tem efeito.","r_owner":"{x} cuida desta montagem e decide de quem ocultá-la.","r_sw":"Não precisa de lista: há um interruptor para isso, e está desligado. Encontrado: {x}","rec_have":"Já oculto:","rec_scope":"Caminhos e mapas ficam ocultos só dos apps com “Umount modules” ativado no gerenciador root. Ative-o nos que procuram root.","r_umount_ov":"Overlay do módulo {x} com id comum: os apps o veem, e não é falha do KriSUSFS. Adicione só se ele atrapalhar: em todos os apps com “Umount modules” os arquivos do módulo somem; os demais veem a montagem como antes.","r_ov_rro":"Um overlay do módulo {x} com tema ou recursos é visível aos apps. Não é falha do KriSUSFS e é melhor deixá-lo: os próprios apps abrem esses arquivos. Uma linha em kernel umount o remove em todos os apps com “Umount modules”, mas ali o tema se perde e recursos podem quebrar.","r_ov_idle":"Um overlay do módulo {x} é visível aos apps, e não é falha do KriSUSFS. Uma linha em kernel umount não ajuda aqui: a desmontagem pelo kernel está desligada ou é uma partição inteira. Só o próprio módulo pode removê-lo: nos ajustes dele ou desativando-o."},
    "tr": {"rec_title":"Öneriler","rec_report":"Rapor","rec_none":"Eklenecek bir şey yok: denetimin bulduklarını modül zaten kendisi gizliyor, listelerde fazladan satır yok.","rec_part":"Denetimin bir kısmı yapılamadı, ayrıntılar raporda.","rec_all":"Tümünü ekle","rec_add":"Ekle","rec_del":"Kaldır","rec_move":"Taşı","rec_go":"Aç","rec_done":"Tamam","rec_toast":"Listeler değişti ama kaydedilmedi. “{x}” düğmesine bas","rec_note":"“{x}” düğmesine basana kadar hiçbir şey kaydedilmez. SUSFS yolları ve haritaları yalnızca root yöneticisinin modülleri ayırdığı uygulamalardan gizler.","rec_more":"Burada gösterilmeyen daha zayıf öneriler:","r_sd":"Dedektörler bu adı doğrudan sorar. Root'suz dosya yöneticisi de artık göremez.","r_sd_own":"Dedektörler bu adı bilir ama sıradan bir addır. Yalnızca bir root aracından kaldıysa ve senin klasörün değilse ekle.","r_rootbin":"su ve busybox'ın klasik yeri: neredeyse her root dedektörü bakar. Gizlemek araçların çalışmasını bozmaz.","r_tmp_dot":"Stokta /data/local/tmp boştur. Otomatik gizleme noktayla başlayan adları atlar, bu dosya ise bir günden uzun süredir burada.","r_map":"{x} modülünün bir dosyası uygulamalara eşlenmiş: /data/adb yolu /proc/self/maps içinde görünüyor.","r_umount":"{x} modülünün canlı bağlaması: satırı mountinfo içinde görünüyor. Yalnızca “Umount modules” açık uygulamalarda etkilidir. Modülün dosyaları da orada kaybolur.","r_uid_run":"Bu root aracı şu an çalışıyor ve getpriority'ye yanıt veriyor, yerleşik liste onu tanımıyor.","r_uid_inst":"Bu root aracı kurulu, yerleşik liste onu tanımıyor: çalışınca getpriority ile kendini ele verir.","r_volatile":"add_sus_path açılışta, /sdcard henüz kilitliyken bir kez çalışır ve dosya yeniden oluşturulursa kaybolur. Burada add_sus_path_loop gerekir.","r_sysfile":"Bu, telefonun kendi sistem dosyası: gizlemek onu uygulamalar için bozar ve boşluk fark edilir. Bağlama satırını da silmez.","r_wide":"Kalıp tüm klasörü görünür bırakıyor: orada otomatik gizleme kapalı.","r_keep":"Bu satır yüzünden uygulamalar {x} öğesini görüyor, dedektörler de onu adıyla arıyor. İstisna artık gerekmiyorsa kaldır.","r_uid_sys":"Bu bir sistem uygulaması: sıradan bir telefonda getpriority'ye yanıt verir, sessizliği dikkat çeker.","r_auto":"Modül bunu zaten kendisi gizliyor, satır gereksiz.","r_dead":"Bu şu an telefonda yok, satır bir şey yapmıyor.","r_dead_loop":"Bu şu anda telefonda yok. Satırı yalnızca dosya geri gelmeyecekse silin: gelirse satır onu yeniden gizler.","r_nomount":"Bu bir bağlama noktası değil, ayrılacak bir şey yok.","r_dup":"Satır yineleniyor.","r_noop":"Bu alanda böyle bir satırın etkisi yok.","r_owner":"Bu bağlamayla {x} ilgilenir ve kimden gizleneceğine kendisi karar verir.","r_sw":"Liste gerekmez: bunun için bir anahtar var ve kapalı. Bulunan: {x}","rec_have":"Zaten gizli:","rec_scope":"Yollar ve haritalar yalnızca root yöneticisinde “Umount modules” açık olan uygulamalardan gizlenir. Root arayan uygulamalarda açın.","r_umount_ov":"{x} modülünün sıradan kimlikli overlay'i: uygulamalar onu görür, bu bir KriSUSFS hatası değildir. Yalnızca sorun çıkarıyorsa ekleyin: “Umount modules” açık tüm uygulamalarda modülün dosyaları kaybolur, diğerleri bağlamayı eskisi gibi görür.","r_ov_rro":"{x} modülünün tema veya kaynak içeren overlay'i uygulamalara görünür. Bu bir KriSUSFS hatası değildir, olduğu gibi bırakmak daha iyidir: bu dosyaları uygulamaların kendisi açar. kernel umount satırı onu “Umount modules” açık tüm uygulamalarda kaldırır, ama orada tema kaybolur ve kaynaklar bozulabilir.","r_ov_idle":"{x} modülünün overlay'i uygulamalara görünür, bu bir KriSUSFS hatası değildir. kernel umount satırı burada işe yaramaz: çekirdekle ayırma kapalı ya da bu bütün bir bölüm. Onu yalnızca modülün kendisi kaldırabilir: ayarlarıyla veya kapatılarak."},
    "id": {"rec_title":"Rekomendasi","rec_report":"Laporan","rec_none":"Tidak ada yang perlu ditambahkan: temuan pemeriksaan sudah disembunyikan sendiri oleh modul, dan daftar tidak punya baris berlebih.","rec_part":"Sebagian pemeriksaan tidak dilakukan, lihat laporan.","rec_all":"Tambahkan semua","rec_add":"Tambahkan","rec_del":"Hapus","rec_move":"Pindahkan","rec_go":"Buka","rec_done":"Selesai","rec_toast":"Daftar berubah tetapi belum disimpan. Tekan “{x}”","rec_note":"Tidak ada yang disimpan sebelum “{x}” ditekan. SUSFS menyembunyikan jalur dan peta hanya dari aplikasi yang modulnya dilepas oleh manajer root.","rec_more":"Saran lebih lemah yang tidak ditampilkan:","r_sd":"Detektor menanyakan nama ini secara langsung. Manajer berkas tanpa root juga tidak akan melihatnya lagi.","r_sd_own":"Detektor mengenal nama ini, tetapi ini nama biasa. Tambahkan hanya jika sisa alat root, bukan folder Anda.","r_rootbin":"Tempat klasik su dan busybox: hampir semua detektor root memeriksanya. Penyembunyian tidak mengganggu alatnya.","r_tmp_dot":"Bawaan pabrik, /data/local/tmp kosong. Penyembunyian otomatis melewati nama bertitik, dan berkas ini sudah di sini lebih dari sehari.","r_map":"Berkas modul {x} dipetakan ke aplikasi: jalur /data/adb terlihat di /proc/self/maps.","r_umount":"Mount aktif modul {x}: barisnya terlihat di mountinfo. Hanya berlaku untuk aplikasi dengan “Umount modules” aktif. File modul juga hilang di sana.","r_uid_run":"Alat root ini sedang berjalan dan menjawab getpriority, dan daftar bawaan tidak mengenalnya.","r_uid_inst":"Alat root ini terpasang dan daftar bawaan tidak mengenalnya: saat berjalan, ia ketahuan lewat getpriority.","r_volatile":"add_sus_path bekerja sekali saat boot, ketika /sdcard masih terkunci, dan hilang jika berkas dibuat ulang. Di sini perlu add_sus_path_loop.","r_sysfile":"Ini berkas sistem bawaan ponsel: menyembunyikannya merusaknya bagi aplikasi, dan hilangnya terlihat. Baris mount tidak ikut hilang.","r_wide":"Pola ini membuat seluruh folder terlihat: penyembunyian otomatis di sana mati.","r_keep":"Karena baris ini aplikasi melihat {x}, dan detektor mencarinya menurut nama. Hapus jika pengecualian tak lagi diperlukan.","r_uid_sys":"Ini aplikasi sistem: di ponsel biasa ia menjawab getpriority, jadi diamnya mencolok.","r_auto":"Modul sudah menyembunyikannya sendiri, baris ini berlebih.","r_dead":"Ini tidak ada di ponsel sekarang, baris ini tidak melakukan apa pun.","r_dead_loop":"Saat ini tidak ada di ponsel. Hapus baris ini hanya jika berkasnya tidak akan muncul lagi: jika muncul, baris ini menyembunyikannya kembali.","r_nomount":"Ini bukan titik mount, tidak ada yang dilepas.","r_dup":"Baris ini berulang.","r_noop":"Baris seperti ini tidak berpengaruh di kolom ini.","r_owner":"Mount ini diurus {x}, yang memutuskan sendiri dari siapa disembunyikan.","r_sw":"Daftar tidak diperlukan: ada sakelar untuk ini dan sedang mati. Ditemukan: {x}","rec_have":"Sudah tersembunyi:","rec_scope":"Jalur dan peta hanya tersembunyi dari aplikasi dengan “Umount modules” aktif di manajer root. Aktifkan untuk aplikasi yang mencari root.","r_umount_ov":"Overlay modul {x} dengan id biasa: aplikasi melihatnya, dan ini bukan kesalahan KriSUSFS. Tambahkan hanya jika mengganggu: di semua aplikasi dengan “Umount modules” file modul hilang, yang lain tetap melihat mount seperti sebelumnya.","r_ov_rro":"Overlay modul {x} berisi tema atau sumber daya terlihat oleh aplikasi. Ini bukan kesalahan KriSUSFS dan sebaiknya dibiarkan: aplikasi sendiri membuka file ini. Baris kernel umount menghapusnya di semua aplikasi dengan “Umount modules”, tetapi temanya hilang di sana dan sumber daya bisa rusak.","r_ov_idle":"Overlay modul {x} terlihat oleh aplikasi, dan ini bukan kesalahan KriSUSFS. Baris kernel umount tidak membantu di sini: unmount oleh kernel mati atau ini satu partisi utuh. Hanya modul itu sendiri yang bisa menghapusnya: lewat pengaturannya atau dengan menonaktifkannya."},
    "vi": {"rec_title":"Khuyến nghị","rec_report":"Báo cáo","rec_none":"Không cần thêm gì: những gì kiểm tra tìm thấy đã được mô-đun tự ẩn, và danh sách không có dòng thừa.","rec_part":"Một phần kiểm tra chưa thực hiện, xem báo cáo.","rec_all":"Thêm tất cả","rec_add":"Thêm","rec_del":"Xóa","rec_move":"Chuyển","rec_go":"Mở","rec_done":"Xong","rec_toast":"Danh sách đã đổi nhưng chưa lưu. Nhấn “{x}”","rec_note":"Chưa có gì được lưu cho đến khi nhấn “{x}”. SUSFS chỉ ẩn đường dẫn và map với ứng dụng được trình quản lý root gỡ mount mô-đun.","rec_more":"Gợi ý yếu hơn không hiển thị:","r_sd":"Trình phát hiện hỏi thẳng tên này. Trình quản lý tệp không có root cũng sẽ không thấy nữa.","r_sd_own":"Trình phát hiện biết tên này, nhưng đây là tên thông thường. Chỉ thêm nếu do công cụ root để lại, không phải thư mục của bạn.","r_rootbin":"Vị trí kinh điển của su và busybox: hầu như mọi trình phát hiện root đều kiểm tra. Ẩn đi không ảnh hưởng đến công cụ.","r_tmp_dot":"Máy nguyên bản có /data/local/tmp trống. Ẩn tự động bỏ qua tên bắt đầu bằng dấu chấm, và tệp này đã ở đây hơn một ngày.","r_map":"Tệp của mô-đun {x} được ánh xạ vào ứng dụng: đường dẫn /data/adb hiện trong /proc/self/maps.","r_umount":"Mount đang hoạt động của mô-đun {x}: dòng của nó hiện trong mountinfo. Chỉ có tác dụng với ứng dụng bật “Umount modules”. Tệp của mô-đun cũng biến mất ở đó.","r_uid_run":"Công cụ root này đang chạy và trả lời getpriority, còn danh sách có sẵn không biết nó.","r_uid_inst":"Công cụ root này đã cài, danh sách có sẵn không biết nó: khi chạy nó sẽ lộ qua getpriority.","r_volatile":"add_sus_path chỉ chạy một lần khi khởi động, lúc /sdcard còn khóa, và mất nếu tệp được tạo lại. Ở đây cần add_sus_path_loop.","r_sysfile":"Đây là tệp hệ thống gốc của máy: ẩn đi sẽ làm hỏng nó với ứng dụng và khoảng trống dễ bị phát hiện. Dòng mount cũng không mất.","r_wide":"Mẫu này để lộ cả thư mục: ẩn tự động ở đó bị tắt.","r_keep":"Vì dòng này ứng dụng thấy {x}, và trình phát hiện tìm nó theo tên. Hãy xóa nếu không còn cần ngoại lệ.","r_uid_sys":"Đây là ứng dụng hệ thống: trên máy thường nó trả lời getpriority, nên im lặng lại gây chú ý.","r_auto":"Mô-đun đã tự ẩn mục này, dòng này thừa.","r_dead":"Hiện mục này không có trên máy, dòng không làm gì.","r_dead_loop":"Hiện không có trên điện thoại. Chỉ xóa dòng này nếu tệp sẽ không xuất hiện lại: nếu có, dòng này sẽ lại ẩn nó.","r_nomount":"Đây không phải điểm mount, không có gì để gỡ.","r_dup":"Dòng bị lặp lại.","r_noop":"Dòng như vậy không có tác dụng trong ô này.","r_owner":"{x} lo mount này và tự quyết định ẩn với ai.","r_sw":"Không cần danh sách: đã có công tắc cho việc này và nó đang tắt. Tìm thấy: {x}","rec_have":"Đã ẩn:","rec_scope":"Đường dẫn và map chỉ ẩn với ứng dụng đã bật “Umount modules” trong trình quản lý root. Hãy bật cho những ứng dụng dò tìm root.","r_umount_ov":"Overlay của mô-đun {x} có id thường: ứng dụng nhìn thấy nó, và đây không phải lỗi của KriSUSFS. Chỉ thêm nếu nó gây phiền: trong mọi ứng dụng bật “Umount modules”, tệp của mô-đun sẽ biến mất, các ứng dụng khác vẫn thấy mount như trước.","r_ov_rro":"Overlay của mô-đun {x} chứa giao diện hoặc tài nguyên hiện ra với ứng dụng. Đây không phải lỗi của KriSUSFS và nên để nguyên: chính ứng dụng mở các tệp này. Một dòng kernel umount sẽ gỡ nó trong mọi ứng dụng bật “Umount modules”, nhưng ở đó giao diện sẽ mất và tài nguyên có thể hỏng.","r_ov_idle":"Overlay của mô-đun {x} hiện ra với ứng dụng, và đây không phải lỗi của KriSUSFS. Dòng kernel umount không giúp được ở đây: nhân đang tắt việc gỡ mount hoặc đây là cả một phân vùng. Chỉ chính mô-đun mới gỡ được: qua cài đặt của nó hoặc khi tắt nó."},
    "ja": {"rec_title":"おすすめ","rec_report":"レポート","rec_none":"追加するものはありません。検査で見つかったものはモジュールがすでに自動で隠しており、リストに余分な行もありません。","rec_part":"一部の検査を実行できませんでした。詳細はレポートをご覧ください。","rec_all":"すべて追加","rec_add":"追加","rec_del":"削除","rec_move":"移動","rec_go":"開く","rec_done":"完了","rec_toast":"リストを変更しましたが、まだ保存されていません。「{x}」を押してください","rec_note":"「{x}」を押すまで何も保存されません。SUSFS がパスとマップを隠すのは、root マネージャーがモジュールをアンマウントするアプリに対してだけです。","rec_more":"表示していない弱い提案：","r_sd":"検出アプリはこの名前を直接調べます。root のないファイルマネージャーからも見えなくなります。","r_sd_own":"検出アプリが知っている名前ですが、ありふれた名前でもあります。自分のフォルダーではなく root ツールの跡の場合だけ追加してください。","r_rootbin":"su と busybox の定番の場所で、ほとんどの root 検出が調べます。隠してもツールの動作には影響しません。","r_tmp_dot":"出荷状態の /data/local/tmp は空です。自動で隠す処理はドットで始まる名前を飛ばしますが、これは 1 日以上残っています。","r_map":"モジュール {x} のファイルがアプリに読み込まれ、/data/adb のパスが /proc/self/maps に見えています。","r_umount":"モジュール {x} の有効なマウントで、行が mountinfo に見えています。「Umount modules」が有効なアプリにだけ作用します。そこではモジュールのファイルも消えます。","r_uid_run":"この root ツールは実行中で getpriority に応答しますが、内蔵リストにありません。","r_uid_inst":"この root ツールはインストール済みですが内蔵リストにありません。実行すると getpriority で見つかります。","r_volatile":"add_sus_path は起動時、/sdcard がまだロック中に一度だけ働き、ファイルが作り直されると失われます。ここでは add_sus_path_loop が必要です。","r_sysfile":"端末本来のシステムファイルです。隠すとアプリから使えなくなり、欠けていること自体が目立ちます。マウントの行も消えません。","r_wide":"このパターンはフォルダー全体を見せたままにします。そこでは自動で隠す処理が働きません。","r_keep":"この行のためアプリから {x} が見え、検出アプリは名前で探します。例外が不要なら削除してください。","r_uid_sys":"これはシステムアプリです。通常の端末では getpriority に応答するため、無応答はかえって目立ちます。","r_auto":"モジュールがすでに隠しているため、この行は不要です。","r_dead":"現在この端末に存在せず、この行は何もしていません。","r_dead_loop":"現在この端末にはありません。ファイルが再び現れない場合だけ行を削除してください。現れたときは、この行が再び隠します。","r_nomount":"マウントポイントではないため、アンマウントするものがありません。","r_dup":"行が重複しています。","r_noop":"この欄ではこのような行は働きません。","r_owner":"このマウントは {x} が管理し、誰から隠すかも {x} が決めます。","r_sw":"リストは不要です。専用のスイッチがあり、オフになっています。検出：{x}","rec_have":"すでに秘匿済み：","rec_scope":"パスとマップが隠れるのは、root マネージャーで「Umount modules」がオンのアプリだけです。root を探すアプリでオンにしてください。","r_umount_ov":"モジュール {x} の通常 id のオーバーレイです。アプリから見えますが、KriSUSFS の不具合ではありません。支障がある場合だけ追加してください。「Umount modules」がオンの全アプリでモジュールのファイルが消え、他のアプリからは今までどおり見えます。","r_ov_rro":"モジュール {x} のテーマまたはリソースのオーバーレイがアプリから見えます。KriSUSFS の不具合ではなく、そのままが無難です。これらのファイルはアプリ自身が開きます。kernel umount の行は「Umount modules」がオンの全アプリから取り除きますが、そこではテーマが失われ、リソースが壊れることがあります。","r_ov_idle":"モジュール {x} のオーバーレイがアプリから見えますが、KriSUSFS の不具合ではありません。カーネルによるアンマウントがオフか、パーティション全体のため、kernel umount の行は役に立ちません。取り除けるのはモジュール自身の設定か無効化だけです。"},
    "ko": {"rec_title":"추천","rec_report":"보고서","rec_none":"추가할 것이 없습니다. 검사에서 찾은 것은 모듈이 이미 스스로 숨기고 있으며, 목록에 불필요한 줄도 없습니다.","rec_part":"검사 일부를 수행하지 못했습니다. 자세한 내용은 보고서에 있습니다.","rec_all":"모두 추가","rec_add":"추가","rec_del":"제거","rec_move":"이동","rec_go":"열기","rec_done":"완료","rec_toast":"목록이 바뀌었지만 저장되지 않았습니다. “{x}”을(를) 누르세요","rec_note":"“{x}”을(를) 누르기 전에는 아무것도 저장되지 않습니다. SUSFS는 root 관리자가 모듈을 마운트 해제하는 앱에만 경로와 맵을 숨깁니다.","rec_more":"여기에 표시되지 않은 약한 제안:","r_sd":"탐지기가 이 이름을 직접 확인합니다. root 없는 파일 관리자에서도 보이지 않게 됩니다.","r_sd_own":"탐지기가 아는 이름이지만 흔한 이름입니다. 본인 폴더가 아니라 root 도구의 흔적일 때만 추가하세요.","r_rootbin":"su와 busybox의 대표적인 위치로 거의 모든 root 탐지기가 확인합니다. 숨겨도 도구 동작에는 지장이 없습니다.","r_tmp_dot":"순정 상태의 /data/local/tmp는 비어 있습니다. 자동 숨김은 점으로 시작하는 이름을 건너뛰는데, 이 파일은 하루 넘게 남아 있습니다.","r_map":"모듈 {x}의 파일이 앱에 매핑되어 /data/adb 경로가 /proc/self/maps에 보입니다.","r_umount":"모듈 {x}의 활성 마운트로, 해당 줄이 mountinfo에 보입니다. “Umount modules”가 켜진 앱에만 적용됩니다. 그곳에서는 모듈 파일도 사라집니다.","r_uid_run":"이 root 도구는 지금 실행 중이며 getpriority에 응답하지만 내장 목록에 없습니다.","r_uid_inst":"이 root 도구는 설치되어 있지만 내장 목록에 없습니다. 실행되면 getpriority로 드러납니다.","r_volatile":"add_sus_path는 부팅 때 /sdcard가 아직 잠긴 상태에서 한 번만 작동하고, 파일이 다시 만들어지면 사라집니다. 여기에는 add_sus_path_loop가 필요합니다.","r_sysfile":"기기 고유의 시스템 파일입니다. 숨기면 앱에서 쓸 수 없게 되고 빈자리가 눈에 띕니다. 마운트 줄도 사라지지 않습니다.","r_wide":"이 패턴은 폴더 전체를 보이게 둡니다. 그곳의 자동 숨김이 꺼집니다.","r_keep":"이 줄 때문에 앱에 {x}이(가) 보이고, 탐지기는 이름으로 찾습니다. 예외가 더 필요 없으면 제거하세요.","r_uid_sys":"시스템 앱입니다. 일반 기기에서는 getpriority에 응답하므로 무응답이 오히려 눈에 띕니다.","r_auto":"모듈이 이미 스스로 숨기고 있어 불필요한 줄입니다.","r_dead":"지금 기기에 없는 항목이라 이 줄은 아무 일도 하지 않습니다.","r_dead_loop":"지금은 휴대폰에 없습니다. 파일이 다시 생기지 않을 때만 줄을 지우세요. 다시 생기면 이 줄이 또 숨깁니다.","r_nomount":"마운트 지점이 아니므로 해제할 것이 없습니다.","r_dup":"중복된 줄입니다.","r_noop":"이 칸에서는 이런 줄이 작동하지 않습니다.","r_owner":"이 마운트는 {x}이(가) 관리하며 누구에게 숨길지 스스로 정합니다.","r_sw":"목록이 필요 없습니다. 전용 스위치가 있으며 꺼져 있습니다. 발견: {x}","rec_have":"이미 숨김:","rec_scope":"경로와 맵은 root 관리자에서 “Umount modules”가 켜진 앱에게만 숨겨집니다. root를 찾는 앱에 켜세요.","r_umount_ov":"모듈 {x}의 일반 id 오버레이입니다. 앱이 볼 수 있지만 KriSUSFS의 결함은 아닙니다. 문제가 될 때만 추가하세요. “Umount modules”가 켜진 모든 앱에서 모듈 파일이 사라지고, 나머지 앱은 전처럼 마운트를 봅니다.","r_ov_rro":"모듈 {x}의 테마 또는 리소스 오버레이가 앱에 보입니다. KriSUSFS의 결함이 아니며 그대로 두는 것이 좋습니다. 이 파일은 앱이 직접 엽니다. kernel umount 줄은 “Umount modules”가 켜진 모든 앱에서 이를 제거하지만, 그곳에서는 테마가 사라지고 리소스가 깨질 수 있습니다.","r_ov_idle":"모듈 {x}의 오버레이가 앱에 보이지만 KriSUSFS의 결함은 아닙니다. 커널 언마운트가 꺼져 있거나 파티션 전체이므로 kernel umount 줄은 도움이 되지 않습니다. 모듈 자체의 설정이나 비활성화로만 없앨 수 있습니다."},
    "zh-Hans": {"rec_title":"建议","rec_report":"报告","rec_none":"无需添加：检查发现的内容模块已自行隐藏，列表中也没有多余的行。","rec_part":"部分检查未能完成，详见报告。","rec_all":"全部添加","rec_add":"添加","rec_del":"移除","rec_move":"移动","rec_go":"打开","rec_done":"完成","rec_toast":"列表已更改但尚未保存。请点按“{x}”","rec_note":"点按“{x}”之前不会写入任何内容。SUSFS 只对 root 管理器会为其卸载模块的应用隐藏路径和映射。","rec_more":"未在此显示的较弱建议：","r_sd":"检测器会直接查询这个名称。没有 root 的文件管理器也将看不到它。","r_sd_own":"检测器认识这个名称，但它很常见。仅当它是 root 工具的残留而不是您自己的文件夹时才添加。","r_rootbin":"su 和 busybox 的经典位置，几乎所有 root 检测器都会检查。隐藏不影响工具本身。","r_tmp_dot":"原厂的 /data/local/tmp 是空的。自动隐藏会跳过以点开头的名称，而这个文件已存在超过一天。","r_map":"模块 {x} 的文件被映射到应用中：/data/adb 路径出现在 /proc/self/maps。","r_umount":"模块 {x} 的活动挂载：其记录在 mountinfo 中可见。仅对开启了“卸载模块”的应用有效。模块的文件在那里也会消失。","r_uid_run":"该 root 工具正在运行并会响应 getpriority，而内置列表中没有它。","r_uid_inst":"该 root 工具已安装，但内置列表中没有它：运行时会通过 getpriority 暴露。","r_volatile":"add_sus_path 只在开机时生效一次，那时 /sdcard 尚未解锁；文件重新创建后也会失效。这里应使用 add_sus_path_loop。","r_sysfile":"这是手机自带的系统文件：隐藏会让应用无法使用它，缺失也会被检测器察觉，而且不会去掉挂载记录。","r_wide":"该模式让整个文件夹保持可见：那里的自动隐藏已失效。","r_keep":"因为这一行，应用能看到 {x}，而检测器会按名称查找它。如果不再需要这个例外，请移除。","r_uid_sys":"这是系统应用：在普通手机上它会响应 getpriority，不响应反而显眼。","r_auto":"模块已自动隐藏它，这一行是多余的。","r_dead":"手机上目前没有它，这一行不起作用。","r_dead_loop":"手机上目前没有它。只有在该文件不会再出现时才删除此行：若再出现，此行会再次隐藏它。","r_nomount":"这不是挂载点，没有可卸载的内容。","r_dup":"该行重复。","r_noop":"这样的行在此字段中无效。","r_owner":"此挂载由 {x} 管理，对谁隐藏由它自己决定。","r_sw":"不需要列表：有专门的开关，目前处于关闭状态。发现：{x}","rec_have":"已隐藏：","rec_scope":"路径和映射只对在 root 管理器中开启“卸载模块”的应用隐藏。请为会查找 root 的应用开启。","r_umount_ov":"模块 {x} 的普通 id 叠加层：应用可以看到它，这不是 KriSUSFS 的故障。仅在它造成困扰时添加：在所有开启“卸载模块”的应用中，模块的文件会消失，其他应用仍会看到该挂载。","r_ov_rro":"模块 {x} 的主题或资源叠加层对应用可见。这不是 KriSUSFS 的故障，最好保持原样：这些文件由应用自己打开。kernel umount 中的一行会在所有开启“卸载模块”的应用中移除它，但主题会在那里失效，资源也可能损坏。","r_ov_idle":"模块 {x} 的叠加层对应用可见，这不是 KriSUSFS 的故障。kernel umount 中的一行在此无效：内核卸载已关闭，或这是整个分区。只有模块自身的设置或停用模块才能移除它。"},
    "zh-Hant": {"rec_title":"建議","rec_report":"報告","rec_none":"無需新增：檢查發現的內容模組已自行隱藏，清單中也沒有多餘的行。","rec_part":"部分檢查未能完成，詳見報告。","rec_all":"全部新增","rec_add":"新增","rec_del":"移除","rec_move":"移動","rec_go":"開啟","rec_done":"完成","rec_toast":"清單已變更但尚未儲存。請點按「{x}」","rec_note":"點按「{x}」之前不會寫入任何內容。SUSFS 只對 root 管理器會為其卸載模組的應用程式隱藏路徑和映射。","rec_more":"未在此顯示的較弱建議：","r_sd":"偵測器會直接查詢這個名稱。沒有 root 的檔案管理員也將看不到它。","r_sd_own":"偵測器認得這個名稱，但它很常見。僅當它是 root 工具的殘留而不是您自己的資料夾時才新增。","r_rootbin":"su 和 busybox 的經典位置，幾乎所有 root 偵測器都會檢查。隱藏不影響工具本身。","r_tmp_dot":"原廠的 /data/local/tmp 是空的。自動隱藏會略過以點開頭的名稱，而這個檔案已存在超過一天。","r_map":"模組 {x} 的檔案被映射到應用程式中：/data/adb 路徑出現在 /proc/self/maps。","r_umount":"模組 {x} 的作用中掛載：其記錄在 mountinfo 中可見。僅對開啟了「卸載模組」的應用程式有效。模組的檔案在那裡也會消失。","r_uid_run":"此 root 工具正在執行並會回應 getpriority，而內建清單中沒有它。","r_uid_inst":"此 root 工具已安裝，但內建清單中沒有它：執行時會透過 getpriority 暴露。","r_volatile":"add_sus_path 只在開機時生效一次，那時 /sdcard 尚未解鎖；檔案重新建立後也會失效。這裡應使用 add_sus_path_loop。","r_sysfile":"這是手機內建的系統檔案：隱藏會讓應用程式無法使用它，缺失也會被偵測器察覺，而且不會去掉掛載記錄。","r_wide":"此模式讓整個資料夾保持可見：那裡的自動隱藏已失效。","r_keep":"因為這一行，應用程式能看到 {x}，而偵測器會按名稱尋找它。如果不再需要這個例外，請移除。","r_uid_sys":"這是系統應用程式：在一般手機上它會回應 getpriority，不回應反而顯眼。","r_auto":"模組已自動隱藏它，這一行是多餘的。","r_dead":"手機上目前沒有它，這一行不起作用。","r_dead_loop":"手機上目前沒有它。只有在該檔案不會再出現時才刪除此行：若再出現，此行會再次隱藏它。","r_nomount":"這不是掛載點，沒有可卸載的內容。","r_dup":"此行重複。","r_noop":"這樣的行在此欄位中無效。","r_owner":"此掛載由 {x} 管理，對誰隱藏由它自己決定。","r_sw":"不需要清單：有專門的開關，目前處於關閉狀態。發現：{x}","rec_have":"已隱藏：","rec_scope":"路徑與映射只對在 root 管理器中開啟「卸載模組」的應用程式隱藏。請為會尋找 root 的應用程式開啟。","r_umount_ov":"模組 {x} 的一般 id 疊加層：應用程式看得到它，這不是 KriSUSFS 的故障。僅在它造成困擾時新增：在所有開啟「卸載模組」的應用程式中，模組的檔案會消失，其他應用程式仍會看到該掛載。","r_ov_rro":"模組 {x} 的主題或資源疊加層對應用程式可見。這不是 KriSUSFS 的故障，最好保持原樣：這些檔案由應用程式自己開啟。kernel umount 中的一行會在所有開啟「卸載模組」的應用程式中移除它，但主題會在那裡失效，資源也可能損壞。","r_ov_idle":"模組 {x} 的疊加層對應用程式可見，這不是 KriSUSFS 的故障。kernel umount 中的一行在此無效：核心卸載已關閉，或這是整個分割區。只有模組自身的設定或停用模組才能移除它。"}
  };
  Object.keys(REC).forEach(function (l) { Object.keys(REC[l]).forEach(function (k) { I[l][k] = REC[l][k]; }); });
  var lang = localStorage.getItem("krisusfs_lang") || localStorage.getItem("krisufs_lang") || "ru"; // krisufs_*: the former name
  function t(k) { return (I[lang] && I[lang][k]) || (I.en[k]) || k; }
  function applyI18n() {
    document.documentElement.lang = lang;
    $$("[data-i18n]").forEach(function (el) { el.textContent = t(el.getAttribute("data-i18n")); });
    labelMarks(); paintPending(); paintUnsaved(); paintSum(); recRender(); fitBrand(); fitView();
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
        cfg[key] = next; recPaint(); sw.setAttribute("aria-checked", next === "1" ? "true" : "false");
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

  // What the files hold, per field. A field the user has changed keeps the changes when the files are
  // read again (reload button, another language): only "Save" and "Discard changes" end them.
  var LISTS = { loop: "custom_sus_path_loop", path: "custom_sus_path", map: "custom_sus_map",
    umount: "custom_kernel_umount", uid: "custom_uid_filter", keep: "custom_keep_visible" };
  var saved = {};
  function tidy(x) { return x.replace(/\r/g, "").replace(/^\n+|\s+$/g, ""); }
  function unsaved(id) { return tidy($(id).value) !== (saved[id] || ""); }
  function stored(id, text) {
    var keep = unsaved(id);
    saved[id] = text;
    if (!keep) $(id).value = text;
  }
  function paintUnsaved() {
    var n = 0;
    Object.keys(LISTS).map(function (k) { return "ta-" + k; }).concat("in-uname-r", "in-uname-v").forEach(function (id) {
      var on = unsaved(id); $(id).closest(".field").classList.toggle("unsaved", on);
      if (on && id.indexOf("ta-") === 0) n++;
    });
    $("lists-unsaved").hidden = !n; $("btn-lists-revert").hidden = !n;
    var tab = document.querySelector('.tabbar [data-tab="lists"]');
    tab.classList.toggle("unsaved", !!n);
    if (n) tab.setAttribute("aria-label", t("tab_lists") + ". " + t("unsaved")); else tab.removeAttribute("aria-label");
  }
  function listsChanged() { keepWarn(); paintUnsaved(); }
  function listsRevert() {
    Object.keys(LISTS).forEach(function (k) { $("ta-" + k).value = saved["ta-" + k] || ""; });
    listsChanged(); recPaint();
  }

  function loadState() {
    out("cat /proc/sys/kernel/random/boot_id 2>/dev/null; cat " + CFG + " 2>/dev/null").then(function (txt) {
      var id = /^[0-9a-f-]{36}(?=\n|$)/.exec(txt); loadBase(id ? id[0] : "");
      cfg = parseConfig(txt);
      paintSwitches(); paintPending(); recPaint();
      stored("in-uname-r", cfg.cfg_uname_release === "default" ? "" : cfg.cfg_uname_release || "");
      stored("in-uname-v", cfg.cfg_uname_version === "default" ? "" : cfg.cfg_uname_version || "");
      paintUnsaved();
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

    // All the lists in one root shell: each command costs a shell of its own. Comments come along:
    // what is not loaded here would be gone after saving.
    out(Object.keys(LISTS).map(function (k) {
      return "echo @@list:" + k + "; cat " + PERSIST + "/" + LISTS[k] + ".txt 2>/dev/null; echo";
    }).join("; ") + "; true").then(function (x) {
      x.split(/^@@list:/m).slice(1).forEach(function (part) {
        var at = part.indexOf("\n"), k = at < 0 ? part : part.slice(0, at);
        if (LISTS[k]) stored("ta-" + k, at < 0 ? "" : tidy(part.slice(at + 1)));
      });
      listsChanged(); recPaint();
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
    var r = $("in-uname-r").value.trim() || "default", v = $("in-uname-v").value.trim() || "default", r0 = $("in-uname-r").value, v0 = $("in-uname-v").value;
    Promise.all([setKey("cfg_uname_release", r), setKey("cfg_uname_version", v)]).then(function (a) {
      b.classList.remove("busy");
      if (a[0].code || a[1].code) { toast(t("err") + ": " + (a[0].stderr || a[1].stderr || a[0].code || a[1].code), true); return; }
      changed("cfg_uname_release", cfg.cfg_uname_release); changed("cfg_uname_version", cfg.cfg_uname_version);
      cfg.cfg_uname_release = r; cfg.cfg_uname_version = v;
      saved["in-uname-r"] = r === "default" ? "" : r; saved["in-uname-v"] = v === "default" ? "" : v;
      if ($("in-uname-r").value === r0) $("in-uname-r").value = saved["in-uname-r"];      // not typed in meanwhile
      if ($("in-uname-v").value === v0) $("in-uname-v").value = saved["in-uname-v"];
      paintPending(); paintUnsaved(); toast(t("reboot_apply"));
    });
  }
  // The text of a list file: the lines as they stand, comments too. A quote has no place in a path or a
  // package name; the mark that ends the text in the command below cannot be a line of it.
  function listText(x) {
    return tidy(tidy(x).split("\n").map(function (l) { return /^\s*#/.test(l) ? l : l.replace(/'/g, ""); })
      .filter(function (l) { return l.trim() !== "KRISUSFS_EOF"; }).join("\n"));
  }
  // A last path part made of wildcards only spares the whole folder.
  function keepWarn() { $("keep-warn").hidden = !/^(?!#)(?:.*\/)?[*?]*\*[*?]*\/?[ \t\r]*$/m.test($("ta-keep").value); }
  // Only the changed lists, and only when the files were read: a list the page never saw is not replaced.
  function saveLists() {
    var b = $("btn-lists-save"), ks = Object.keys(LISTS).filter(function (k) { return unsaved("ta-" + k); });
    if (!ks.length) { toast(t("saved")); return; }
    if (ks.some(function (k) { return saved["ta-" + k] === undefined; })) { toast(t("save_err"), true); return; }
    b.classList.add("busy");
    Promise.all(ks.map(function (k) {
      var x = listText($("ta-" + k).value);
      // through a file of its own: a full storage must not leave the old list cut short
      var f = PERSIST + "/" + LISTS[k] + ".txt";
      return sh("cat > " + f + ".new <<'KRISUSFS_EOF' && mv -f " + f + ".new " + f + " || { rm -f " + f + ".new; false; }\n" + x + (x ? "\n" : "") + "KRISUSFS_EOF").then(function (r) {
        if (r.code !== 0) return false;
        if (listText($("ta-" + k).value) === x) $("ta-" + k).value = x;      // not typed in meanwhile
        saved["ta-" + k] = x;
        return true;
      });
    })).then(function (ok) {
      var all = ok.every(Boolean);
      b.classList.remove("busy"); listsChanged(); recPaint(); toast(t(all ? "reboot_apply" : "save_err"), !all);
    });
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
    if (hit) { hit.classList.remove("hit"); hit = null; }
    if (name === "diag") recPaint();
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
  var vfsBusy = false, sumOf = null;
  // '!' needs a look, '?' is a mount of another module and up to the owner: the report counts the same lines.
  function paintSum() {
    var sum = $("vfs-sum"); sum.hidden = !sumOf;
    if (!sumOf) return;
    sum.textContent = sumOf.slow ? t("diag_slow") : [sumOf.warn ? t("diag_sum_warn") + " " + sumOf.warn : t("diag_sum_ok"),
      sumOf.own ? t("diag_sum_own") + " " + sumOf.own : "", sumOf.fine ? t("diag_sum_fine") + " " + sumOf.fine : ""].filter(Boolean).join(" · ");
    sum.classList.toggle("warn", sumOf.slow || sumOf.warn > 0);
  }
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
    var b = $("btn-vfs-run"), box = $("vfs-out");
    var dir = PERSIST + "/.vfs_" + Date.now() + "_" + Math.floor(Math.random() * 1e6), t0 = Date.now();
    // Percent at which each stage of the probe ends: the shown stage follows the shown percent.
    var ENDS = [12, 24, 52, 72, 80, 90, 101], real = 0, shown = 0, result = null, slow = false, timer;
    b.classList.add("busy"); b.disabled = true;
    box.hidden = true; sumOf = null; paintSum(); recs = null; recRender();
    $("btn-vfs-copy").hidden = true; $("btn-vfs-save").hidden = true;
    lodgeBuild(); lodgeShow(1, 0, 0, false); $("lodge").hidden = false;
    $("v-diag").classList.add("has-run"); $("v-diag").classList.remove("has-log"); fitView();

    function end(text, isReport) {
      clearTimeout(timer);
      vfsBusy = false; b.classList.remove("busy"); b.disabled = false;
      $("lodge").hidden = true;
      var cut = isReport ? recParse(text) : { text: text, recs: null };
      text = cut.text; recs = cut.recs; recRender();
      box.textContent = text; pane(recs ? "recs" : "vfs-out"); box.scrollTop = 0;
      $("v-diag").classList.add("has-log");
      if (!isReport) { fitView(); return; }
      lastVfs = text;
      sumOf = { slow: slow, warn: (text.match(/^ {2}! /gm) || []).length, own: (text.match(/^ {2}\? /gm) || []).length,
        fine: (text.match(/^ {2}(?:·|ok) /gm) || []).length };
      paintSum();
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
        " || exit 1; s=$(command -v setsid); $s sh -c 'KL_RECS=1 KL_PROGRESS=" + dir + "/p sh " + PROBE + " >" + dir +
        "/out 2>&1; echo $? >" + dir + "/rc' </dev/null >/dev/null 2>&1 & echo __STARTED__").then(function (r) {
        var o = r.stdout || "";
        if (r.code === 127) end(t("diag_nobridge"));
        else if (o.indexOf("__MISSING__") >= 0) end(t("diag_missing"));
        else if (o.indexOf("__STARTED__") < 0) end((r.stderr || "").trim() || t("diag_empty"));
        else poll();
      });
    }); });
  }

  // ---- Recommendations ------------------------------------------------------
  // The block @@KL-REC at the end of the report (format: diagnostics/list_advice.sh). Its values are
  // names of files on the phone, so they are checked here again and only ever shown as text.
  var recs = null, hit = null;
  var BAD = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/;
  // Never entered from here, whatever the report says: whole areas and the system's own folders.
  var WHOLE = /^(\/[^\/]*|\/data\/(adb|local|data|app|user|system|media)(\/.*)?|\/data\/local\/tmp|\/storage\/(emulated|self)(\/(0|primary))?|(\/sdcard|\/storage\/emulated\/0)\/Android(\/(data|media|obb)(\/.*)?)?|\/(system|system_ext|vendor|product|odm|apex|my_[a-z]+|proc|sys|dev)\/.*)$/;
  var PLACES = ["/data/adb", "/data/local/tmp", "/data", "/sdcard", "/proc/self/maps", "getpriority"];
  function recOk(r) {
    if (r.act === "have") return r.f === "-" && r.why === "have" && /^[1-9]\d{0,5}$/.test(r.d) && PLACES.indexOf(r.v) >= 0;
    if (!("r_" + r.why in I.en) || !r.v || r.v.length > 255 || BAD.test(r.v) || BAD.test(r.d)) return false;
    if (r.act === "info") return r.f === "-" && /^ov_(rro|idle)$/.test(r.why) && !!r.d && /^\/[^\/]/.test(r.v);
    if (r.act === "sw") return [].concat(TOGGLES.core, TOGGLES.props, TOGGLES.adv).indexOf(r.v) >= 0;
    if (["loop", "path", "map", "umount", "uid", "keep"].indexOf(r.f) < 0) return false;
    if (r.act === "del") return true;
    if (r.act === "move") { if (r.f !== "path") return false; } else if (r.act !== "add") return false;
    if (r.f === "uid") return /^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z0-9_]+)+$/.test(r.v);
    if (!/^\/[^\/]/.test(r.v) || /'|\s$|\/\.\.?(\/|$)|\/\/|\/$/.test(r.v)) return false;
    if (r.f === "map") return /^\/data\/adb\/.+\/.+/.test(r.v);
    if (r.f === "umount") return !/^(\/[^\/]*|\/data\/.*|\/(proc|sys|dev)\/.*)$/.test(r.v);
    return r.f !== "keep" && (!WHOLE.test(r.v) || /^\/data\/local\/((x?bin\/)?(su|busybox|magisk)|tmp\/.+)$/.test(r.v));
  }
  function recParse(text) {
    var at = text.lastIndexOf("\n@@KL-REC 1 "), m = at < 0 ? null :
      /^\n@@KL-REC 1 \d+ (\d+) ([01])\n([\s\S]*?)@@KL-REC end\s*$/.exec(text.slice(at));
    if (!m) return { text: text, recs: null };
    var list = m[3].split("\n").filter(Boolean).slice(0, 40).map(function (l) {
      var p = l.split("\t");
      return p.length === 5 ? { act: p[0], f: p[1], why: p[2], d: p[3] === "-" ? "" : p[3], v: p[4] } : { v: "" };
    }).filter(recOk);
    var all = list;
    list = all.filter(function (r) { return r.act !== "info" && r.act !== "have"; });
    list.info = all.filter(function (r) { return r.act === "info"; }); list.have = all.filter(function (r) { return r.act === "have"; });
    list.more = +m[1]; list.part = m[2] === "1";
    return { text: text.slice(0, at), recs: list };
  }
  function pane(id) {
    ["recs", "vfs-out"].forEach(function (p) { $(p).hidden = p !== id; });
    $$("#vfs-seg button").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-pane") === id)); });
  }
  function recKey(f, l) {
    l = l.trim(); if (f === "uid") return l.split(/\s/)[0];
    return l.replace(/^\/sdcard(?=\/|$)/, "/storage/emulated/0").replace(/(.)\/+$/, "$1");
  }
  function recHas(f, v) { var k = recKey(f, v); return $("ta-" + f).value.split("\n").some(function (l) { return recKey(f, l) === k; }); }
  function recCount(f, v) { return $("ta-" + f).value.split("\n").filter(function (l) { return l.trim() === v.trim(); }).length; }
  function recDone(r) {
    if (r.act === "sw") return cfg[r.v] === "1";
    if (r.act === "add") return recHas(r.f, r.v);
    if (r.act === "move") return !recCount("path", r.v) && recHas("loop", r.v);
    return recCount(r.f, r.v) <= (r.d === "same" ? 1 : 0);
  }
  function recPut(f, v) { var ta = $("ta-" + f), x = ta.value.replace(/\s+$/, ""); if (!recHas(f, v)) ta.value = x + (x ? "\n" : "") + v; }
  function recDo(r) {
    if (r.act === "sw" || recDone(r)) return false;
    if (r.act !== "add") {
      var left = r.d === "same" ? 1 : 0, ta = $("ta-" + r.f);
      ta.value = ta.value.split("\n").filter(function (l) { return l.trim() !== r.v.trim() || left-- > 0; }).join("\n");
    }
    if (r.act !== "del") recPut(r.act === "move" ? "loop" : r.f, r.v);
    listsChanged();
    return true;
  }
  function recOpen(r) {
    setTab(r.act === "sw" ? "settings" : "lists");
    var ta = r.act === "sw" ? null : $("ta-" + (r.act === "move" ? "loop" : r.f));
    hit = ta ? ta.closest(".field") : document.querySelector('.row[data-cfg="' + r.v + '"]');
    if (!hit) return;
    hit.classList.add("hit"); hit.scrollIntoView({ block: "center" });
    if (ta && r.act !== "del") ta.scrollTop = ta.scrollHeight;
  }
  function recSay() { toast(t("rec_toast").replace("{x}", t("b_save_lists"))); }
  function recAll() {
    var first = null;
    recBulk().forEach(function (r) { if (recDo(r) && !first) first = r; });
    if (!first) return;
    recPaint(); recOpen(first); recSay();
  }
  // "Add all" leaves out what needs a decision: everyday names, overlays with a price, and lines to remove.
  function recBulk() { return (recs || []).filter(function (r) { return r.act === "move" || r.act === "add" && r.why !== "sd_own" && r.why !== "umount_ov"; }); }
  function recPaint() {
    (recs || []).forEach(function (r) {
      var done = recDone(r), b = r.btn, txt = t(done ? "rec_done" : { add: "rec_add", del: "rec_del", move: "rec_move", sw: "rec_go" }[r.act]);
      if (!b || b.textContent === txt) return;
      b.textContent = txt; b.classList.toggle("done", done);
      b.setAttribute("aria-label", txt + ": " + (r.act === "sw" ? t(r.v.replace(/^cfg_/, "t_")) : r.v));
    });
    var all = $("rec-all"); if (all) all.disabled = recBulk().every(recDone);
  }
  function recRender() {
    var box = $("recs"); box.textContent = "";
    $("vfs-seg").hidden = !recs;
    if (!recs) { box.hidden = true; return; }
    function el(tag, cls, txt, to) { var e = document.createElement(tag); e.className = cls; if (txt) e.textContent = txt; (to || box).appendChild(e); return e; }
    $("rec-n").textContent = recs.length || "";
    if (recs.part) el("p", "note warn", t("rec_part"));
    // A mount to know about, with nothing to enter: no button, not counted.
    function infos() {
      if (!recs.info.length) return;
      var g = el("section", "rec-g"); el("h3", "", t("diag_sum_own").replace(/\s*[:：]$/, ""), g);
      recs.info.forEach(function (r) {
        var main = el("div", "rec-main", "", el("div", "rec", "", g));
        el("div", "rec-v", r.v, main); el("div", "rec-why", t("r_" + r.why).replace("{x}", function () { return r.d; }), main);
      });
    }
    if (!recs.length) {
      if (!recs.part) el("p", "note rec-none", t("rec_none"));
      if (recs.have.length) {
        var box2 = el("div", "rec-have"); el("span", "note", t("rec_have"), box2);
        recs.have.forEach(function (r) { var c = el("span", "feat-chip", r.v, box2); if (+r.d > 1) el("b", "", r.d, c); });
      }
      infos(); el("p", "note", t("rec_scope"));
      return;
    }
    if (recBulk().length > 1) {
      var all = el("button", "btn kui-button primary", t("rec_all")); all.id = "rec-all"; all.addEventListener("click", recAll);
    }
    var groups = {}, names = { loop: "add_sus_path_loop", path: "add_sus_path", map: "add_sus_map", umount: "kernel umount", uid: t("f_uid"), keep: t("f_keep"), sw: t("tab_settings") };
    recs.forEach(function (r) {
      var k = r.act === "sw" ? "sw" : r.f, g = groups[k];
      if (!g) { g = groups[k] = el("section", "rec-g"); el("h3", "", names[k], g); }
      var row = el("div", "rec", "", g), main = el("div", "rec-main", "", row);
      el("div", r.act === "sw" ? "rec-v sw" : "rec-v", r.act === "sw" ? t(r.v.replace(/^cfg_/, "t_")) : r.v, main);
      el("div", "rec-why", t("r_" + r.why).replace("{x}", function () { return r.d; }), main);
      r.btn = el("button", "btn kui-button ghost rec-btn", "", row);
      r.btn.addEventListener("click", function () { var did = recDo(r); recPaint(); recOpen(r); if (did) recSay(); });
    });
    infos();
    if (recs.more) el("p", "note", t("rec_more") + " " + recs.more);
    el("p", "note", t("rec_note").replace("{x}", t("b_save_lists")));
    recPaint();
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
    $("btn-reload").addEventListener("click", function () { loadState(); toast(t("reloaded")); });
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
    $("btn-lists-revert").addEventListener("click", listsRevert);
    $$("#v-lists .area").forEach(function (ta) { ta.addEventListener("input", listsChanged); });
    ["in-uname-r", "in-uname-v"].forEach(function (id) { $(id).addEventListener("input", paintUnsaved); });
    $("btn-log").addEventListener("click", function () {
      var box = $("logbox");
      if (!box.hidden) { box.hidden = true; return; }
      out("cat " + PERSIST + "/logs.txt 2>/dev/null; echo; cat " + PERSIST + "/log.txt 2>/dev/null").then(function (x) {
        box.textContent = x || t("log_empty"); box.hidden = false;
      });
    });
    $("btn-vfs-run").addEventListener("click", vfsRun);
    $("btn-vfs-copy").addEventListener("click", vfsCopy);
    $$("#vfs-seg button").forEach(function (b) { b.addEventListener("click", function () { pane(b.getAttribute("data-pane")); }); });
    $("btn-vfs-save").addEventListener("click", vfsSave);

    loadState();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
