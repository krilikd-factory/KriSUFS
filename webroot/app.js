"use strict";
/* KriSUSFS WebUI — lean SUSFS control plane in the KRILIKD house style. */
(function () {
  var exec = window.__ksu_exec;
  var CFG = "/data/adb/krisusfs/config.sh";
  var SUSFS = "/data/adb/ksu/bin/susfs";
  var PERSIST = "/data/adb/krisusfs";
  var $ = function (id) { return document.getElementById(id); };
  var $$ = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  function sh(cmd) { return exec(cmd).then(function (r) { return r || { code: 1, stdout: "", stderr: "" }; }); }
  function out(cmd) { return sh(cmd).then(function (r) { return (r.stdout || "").trim(); }); }

  // ---------------- i18n ----------------
  var LANGS = { ru: "Русский", en: "English" };
  var I = {
    ru: {
      brand_sub: "Всевидящий страж", motto: "Око Великого Архитектора бдит — KriSUSFS наблюдает", loading: "Чтение состояния…",
      v_active: "ЗАЩИТА АКТИВНА", v_partial: "ЧАСТИЧНО", v_off: "НЕ РАБОТАЕТ",
      d_active: "SUSFS подключён, ядро скрыто", d_partial: "SUSFS отвечает, но не все фичи включены",
      d_off: "Ядро без поддержки SUSFS или модуль не активен",
      c_state: "Состояние", k_susfs: "SUSFS", k_variant: "Вариант", k_features: "Фичи ядра",
      k_kernel: "Ядро", k_uname: "uname", k_boot: "Verified boot", k_marker: "Маркер ..5.u.S",
      c_core: "Основное скрытие", c_props: "Загрузчик и свойства", c_adv: "Расширенное",
      c_lists: "Свои пути", c_about: "О модуле",
      f_uname_r: "uname kernel release", f_uname_v: "uname kernel version",
      b_save_uname: "Сохранить uname", b_save_lists: "Сохранить списки", b_log: "Показать лог",
      reboot_note: "Большинство изменений SUSFS применяются после перезагрузки.",
      lists_note: "По одному пути в строке. Строки с # игнорируются.",
      tab_status: "Статус", tab_settings: "Защита", tab_lists: "Списки",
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
      t_hide_sdcard: "Скрыть /sdcard/Android", s_hide_sdcard: "нестандартные папки",
      t_hide_data_adb: "Скрыть /data/adb", s_hide_data_adb: "главный след рута для приложений",
      t_hide_zygisk_maps: "Скрыть zygisk-карты", s_hide_zygisk_maps: ".so модулей в /proc/self/maps",
      t_hide_module_mounts: "Скрыть маунты модулей", s_hide_module_mounts: "sus_mount, без размонтирования (нужен add_sus_mount)",
      t_hide_oplusex_overlays: "Скрыть oplusex-оверлеи", s_hide_oplusex_overlays: "косметика Native Detector (нужен add_sus_mount)",
      t_spoof_props: "Спуф свойств", s_spoof_props: "verified boot, ro.debuggable и др.",
      t_spoof_patch_os: "Патч системы", s_spoof_patch_os: "ro.build.version.security_patch",
      t_spoof_patch_vendor: "Патч вендора", s_spoof_patch_vendor: "ro.vendor.build.security_patch",
      t_custom_uname: "Свой uname", s_custom_uname: "использовать значения ниже",
      t_uid_filter: "UID-фильтр", s_uid_filter: "приоритетный фильтр для всех приложений",
      t_disable_child_restrict: "Снять лимит процессов", s_disable_child_restrict: "phantom process monitor",
      t_hide_oem_unlock: "Скрыть OEM-unlock", s_hide_oem_unlock: "состояние разблокировки",
      t_shrink_log: "Сжать logcat", s_shrink_log: "буфер 256K",
      t_debug_log: "Отладочный лог", s_debug_log: "susfs enable_log + logs.txt"
    },
    en: {
      brand_sub: "All-Seeing Ward", motto: "The Great Architect's Eye is vigilant — KriSUSFS watches", loading: "Reading state…",
      v_active: "WARD ACTIVE", v_partial: "PARTIAL", v_off: "NOT WORKING",
      d_active: "SUSFS attached, kernel hidden", d_partial: "SUSFS responds but not all features are on",
      d_off: "Kernel lacks SUSFS or the module is inactive",
      c_state: "State", k_susfs: "SUSFS", k_variant: "Variant", k_features: "Kernel features",
      k_kernel: "Kernel", k_uname: "uname", k_boot: "Verified boot", k_marker: "..5.u.S marker",
      c_core: "Core hiding", c_props: "Bootloader & properties", c_adv: "Advanced",
      c_lists: "Custom paths", c_about: "About",
      f_uname_r: "uname kernel release", f_uname_v: "uname kernel version",
      b_save_uname: "Save uname", b_save_lists: "Save lists", b_log: "Show log",
      reboot_note: "Most SUSFS changes take effect after a reboot.",
      lists_note: "One path per line. Lines starting with # are ignored.",
      tab_status: "Status", tab_settings: "Ward", tab_lists: "Lists",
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
      t_hide_sdcard: "Hide /sdcard/Android", s_hide_sdcard: "non-standard folders",
      t_hide_data_adb: "Hide /data/adb", s_hide_data_adb: "the #1 app-visible root tell",
      t_hide_zygisk_maps: "Hide zygisk maps", s_hide_zygisk_maps: "module .so in /proc/self/maps",
      t_hide_module_mounts: "Hide module mounts", s_hide_module_mounts: "sus_mount, no unmounting (needs add_sus_mount)",
      t_hide_oplusex_overlays: "Hide oplusex overlays", s_hide_oplusex_overlays: "Native Detector cosmetic (needs add_sus_mount)",
      t_spoof_props: "Spoof properties", s_spoof_props: "verified boot, ro.debuggable…",
      t_spoof_patch_os: "System patch", s_spoof_patch_os: "ro.build.version.security_patch",
      t_spoof_patch_vendor: "Vendor patch", s_spoof_patch_vendor: "ro.vendor.build.security_patch",
      t_custom_uname: "Custom uname", s_custom_uname: "use the values below",
      t_uid_filter: "UID filter", s_uid_filter: "priority filter for all apps",
      t_disable_child_restrict: "Lift process limit", s_disable_child_restrict: "phantom process monitor",
      t_hide_oem_unlock: "Hide OEM unlock", s_hide_oem_unlock: "unlock toggle state",
      t_shrink_log: "Shrink logcat", s_shrink_log: "256K buffer",
      t_debug_log: "Debug log", s_debug_log: "susfs enable_log + logs.txt"
    }
  };
  var lang = localStorage.getItem("krisusfs_lang") || localStorage.getItem("krisufs_lang") || "ru"; // krisufs_*: the former name
  function t(k) { return (I[lang] && I[lang][k]) || (I.en[k]) || k; }
  function applyI18n() {
    document.documentElement.lang = lang;
    $$("[data-i18n]").forEach(function (el) { el.textContent = t(el.getAttribute("data-i18n")); });
  }

  // ---------------- toggle metadata ----------------
  var TOGGLES = {
    core: ["cfg_su_compat", "cfg_kernel_umount", "cfg_selinux_hide", "cfg_hide_sus_mounts",
      "cfg_avc_log_spoof", "cfg_spoof_uname", "cfg_hide_data_adb", "cfg_hide_ksu_dirs",
      "cfg_hide_adb_socket", "cfg_hide_tmp", "cfg_hide_sdcard",
      "cfg_hide_zygisk_maps", "cfg_hide_module_mounts"],
    props: ["cfg_spoof_props", "cfg_spoof_patch_os", "cfg_spoof_patch_vendor"],
    adv: ["cfg_custom_uname", "cfg_uid_filter", "cfg_hide_oplusex_overlays",
      "cfg_disable_child_restrict", "cfg_hide_oem_unlock", "cfg_shrink_log", "cfg_debug_log"]
  };
  var cfg = {}; // key -> "0"/"1"/string

  function rowHTML(key) {
    var name = key.replace(/^cfg_/, "");
    return '<div class="row" data-cfg="' + key + '">' +
      '<div class="row-main"><div class="row-title" data-i18n="t_' + name + '">' + t("t_" + name) + '</div>' +
      '<div class="row-sub" data-i18n="s_' + name + '">' + t("s_" + name) + '</div></div>' +
      '<button class="switch" role="switch" aria-checked="false" data-key="' + key + '"></button></div>';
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
      sw.removeAttribute("aria-busy");
      if (r.code === 0) { cfg[key] = next; sw.setAttribute("aria-checked", next === "1" ? "true" : "false"); toast(t("reboot_apply")); }
      else { toast(t("err") + ": " + (r.stderr || r.code), true); }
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
    out("cat " + CFG + " 2>/dev/null").then(function (txt) {
      cfg = parseConfig(txt);
      paintSwitches();
      $("in-uname-r").value = cfg.cfg_uname_release && cfg.cfg_uname_release !== "default" ? cfg.cfg_uname_release : "";
      $("in-uname-v").value = cfg.cfg_uname_version && cfg.cfg_uname_version !== "default" ? cfg.cfg_uname_version : "";
    });

    // one combined probe, cheap
    var probe =
      "echo \"@ver=$(" + SUSFS + " show version 2>/dev/null)\"; " +
      "echo \"@var=$(" + SUSFS + " show variant 2>/dev/null)\"; " +
      "echo \"@feat=$(" + SUSFS + " show enabled_features 2>/dev/null | wc -l)\"; " +
      "echo \"@kver=$(awk '{print $3}' /proc/version 2>/dev/null)\"; " +
      "echo \"@uname=$(uname -r 2>/dev/null)\"; " +
      "echo \"@vbs=$(getprop ro.boot.verifiedbootstate 2>/dev/null)\"; " +
      "echo \"@lock=$(getprop ro.boot.flash.locked 2>/dev/null)\"; " +
      "echo \"@marker=$([ -e /storage/emulated/0/..5.u.S ] && echo leak || echo clean)\"; " +
      "echo \"@krint=$([ -d /data/adb/modules/krintegrity ] && [ ! -f /data/adb/modules/krintegrity/disable ] && echo 1 || echo 0)\"; " +
      "(. /data/adb/modules/krisusfs/utils.sh; echo \"@umown=$(feature_owner kernel_umount)\"; " +
      "asb_enabled && echo @asb=AutoSystemBoost) 2>/dev/null";
    out(probe).then(function (txt) { renderState(parseAt(txt)); });

    out("grep -v '^#' " + PERSIST + "/custom_sus_path_loop.txt 2>/dev/null").then(function (x) { $("ta-loop").value = x; });
    out("grep -v '^#' " + PERSIST + "/custom_sus_path.txt 2>/dev/null").then(function (x) { $("ta-path").value = x; });
    out("grep -v '^#' " + PERSIST + "/custom_sus_map.txt 2>/dev/null").then(function (x) { $("ta-map").value = x; });
    out("grep -v '^#' " + PERSIST + "/custom_kernel_umount.txt 2>/dev/null").then(function (x) { $("ta-umount").value = x; });
    out("grep -m1 '^version=' /data/adb/modules/krisusfs/module.prop 2>/dev/null | cut -d= -f2").then(function (v) {
      $("ab-ver").textContent = v || "—"; $("brand-ver").textContent = t("brand_sub");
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
    setKV("st-kernel", s.kver);
    setKV("st-uname", s.uname);
    setKV("st-boot", (s.vbs || "?") + " / locked=" + (s.lock || "?"), s.vbs === "green" ? "good" : "warn");
    setKV("st-marker", s.marker === "clean" ? t("marker_clean") + " ✅" : t("marker_leak") + " ⚠", s.marker === "clean" ? "good" : "bad");

    // stack coordination hint
    if (s.krint === "1") {
      ["cfg_spoof_props", "cfg_spoof_patch_os", "cfg_spoof_patch_vendor"].forEach(function (k) {
        var row = document.querySelector('.row[data-cfg="' + k + '"] .row-sub');
        if (row) row.textContent = t("defer");
      });
    }
    ownedBy("cfg_kernel_umount", s.umown);
    ownedBy("cfg_disable_child_restrict", s.asb);
  }
  // The boot scripts leave a setting to the module that owns it, so its switch only says where
  // the setting is made.
  function ownedBy(key, id) {
    var row = document.querySelector('.row[data-cfg="' + key + '"]');
    if (!row) return;
    var name = { krizygisk: "KriZygisk" }[id] || id;
    row.querySelector(".row-sub").textContent = id ? t("owned") + " " + name : t(key.replace(/^cfg_/, "s_"));
    row.querySelector(".switch").disabled = !!id;
  }
  function chip(id, on) { var el = $(id); if (el) { el.classList.remove("on", "off"); el.classList.add(on ? "on" : "off"); } }

  // ---------------- saves ----------------
  function saveUname() {
    var b = $("btn-uname-save"); b.classList.add("busy");
    var r = $("in-uname-r").value.trim() || "default", v = $("in-uname-v").value.trim() || "default";
    Promise.all([setKey("cfg_uname_release", r), setKey("cfg_uname_version", v)]).then(function () {
      b.classList.remove("busy"); toast(t("reboot_apply"));
    });
  }
  function writeList(file, textareaId) {
    var lines = $(textareaId).value.replace(/\r/g, "").replace(/'/g, "");
    var cmd = "cat > " + PERSIST + "/" + file + " <<'KRISUSFS_EOF'\n" + lines + "\nKRISUSFS_EOF";
    return sh(cmd);
  }
  function saveLists() {
    var b = $("btn-lists-save"); b.classList.add("busy");
    Promise.all([
      writeList("custom_sus_path_loop.txt", "ta-loop"),
      writeList("custom_sus_path.txt", "ta-path"),
      writeList("custom_sus_map.txt", "ta-map"),
      writeList("custom_kernel_umount.txt", "ta-umount")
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
  function moveInd() {
    var bar = document.querySelector(".tabbar"); if (!bar) return;
    var on = bar.querySelector("button.is-active"), ind = bar.querySelector(".tab-ind");
    if (!on || !ind) return;
    ind.style.setProperty("--ind-w", on.offsetWidth + "px");
    ind.style.setProperty("--ind-x", on.offsetLeft + "px");
  }
  function setTab(name) {
    ["status", "settings", "lists"].forEach(function (n) { $("v-" + n).hidden = n !== name; });
    $$(".tabbar button").forEach(function (b) {
      var on = b.getAttribute("data-tab") === name;
      b.classList.toggle("is-active", on);
      if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    moveInd();
  }
  var THEMES = ["dark", "light", "glass"], THEME_ICO = { dark: "#i-moon", light: "#i-sun", glass: "#i-glass" };
  var BAR = { dark: "#000000", light: "#eef3f0", glass: "#03100c" };
  function applyTheme(th) {
    document.documentElement.setAttribute("data-theme", th);
    $("theme-ico").setAttribute("href", THEME_ICO[th]);
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute("content", BAR[th] || "#000000");
    localStorage.setItem("krisusfs_theme", th);
  }
  function buildLangMenu() {
    var m = $("lang-menu"); m.innerHTML = "";
    Object.keys(LANGS).forEach(function (code) {
      var b = document.createElement("button");
      b.textContent = LANGS[code]; b.setAttribute("role", "menuitem");
      if (code === lang) b.setAttribute("aria-current", "true");
      b.addEventListener("click", function () {
        lang = code; localStorage.setItem("krisusfs_lang", code);
        m.classList.remove("open"); applyI18n(); buildToggles(); paintSwitches(); loadState();
      });
      m.appendChild(b);
    });
  }

  function init() {
    applyTheme(localStorage.getItem("krisusfs_theme") || localStorage.getItem("krisufs_theme") || "dark");
    applyI18n(); buildLangMenu(); buildToggles();

    $("btn-theme").addEventListener("click", function () {
      var cur = document.documentElement.getAttribute("data-theme");
      applyTheme(THEMES[(THEMES.indexOf(cur) + 1) % THEMES.length]);
    });
    $("btn-lang").addEventListener("click", function (e) { e.stopPropagation(); $("lang-menu").classList.toggle("open"); });
    document.addEventListener("click", function () { $("lang-menu").classList.remove("open"); });
    $("btn-reload").addEventListener("click", function () { loadState(); toast(t("saved")); });
    $$(".tabbar button").forEach(function (b) { b.addEventListener("click", function () { setTab(b.getAttribute("data-tab")); }); });
    moveInd();
    requestAnimationFrame(function () { var bar = document.querySelector(".tabbar"); if (bar) bar.classList.add("ind-anim"); });
    window.addEventListener("resize", moveInd);
    $("btn-uname-save").addEventListener("click", saveUname);
    $("btn-lists-save").addEventListener("click", saveLists);
    $("btn-log").addEventListener("click", function () {
      var box = $("logbox");
      if (!box.hidden) { box.hidden = true; return; }
      out("cat " + PERSIST + "/logs.txt 2>/dev/null; echo; cat " + PERSIST + "/log.txt 2>/dev/null").then(function (x) {
        box.textContent = x || "(empty — enable the debug log toggle)"; box.hidden = false;
      });
    });

    loadState();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
