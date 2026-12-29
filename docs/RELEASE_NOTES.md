<p align="center"><img src="https://raw.githubusercontent.com/krilikd-factory/KriSUSFS/main/docs/assets/social-preview.png" alt="KriSUSFS — SUSFS root hiding for KernelSU" width="100%"></p>

<h2 align="center">👁 KriSUSFS V1</h2>
<p align="center"><b>Скрытие root на уровне ядра через SUSFS: поставил и забыл.<br>
Kernel-level root hiding through SUSFS: install and forget.</b></p>
<p align="center"><a href="#-english">🇬🇧 English</a> · <a href="#-русский">🇷🇺 Русский</a></p>

---

# 🇬🇧 English

> [!IMPORTANT]
> ### 🕯️ Install
> Flash **`KriSUSFS-V1.zip`** in KernelSU (or a fork) and reboot. Requires an arm64 kernel with SUSFS (the KRILIKD kernels ship one). With KRINTEGRITY, install KriSUSFS first.

## 🛡️ On from the first boot

- **Paths:** `/data/adb`, `/data/local/tmp` (new entries via inotify), non-standard `/sdcard/Android/*`, the adb socket, custom-recovery folders, custom-ROM leftovers.
- **Maps:** the stack's Zygisk libraries and genuine framework-RRO idmaps are dropped from `/proc/self/maps`; module-image loops are hidden from `/proc/fs`.
- **Boot parameters:** `/proc/bootconfig` / `/proc/cmdline` without the unlock tells; every other byte stays, nothing is set on a locked phone.
- **Kernel:** `su_compat`, SELinux and AVC-log hiding, a stable KMI-matched `uname`.

## 🤝 One stack

Properties and `ro.oem_unlock_supported` belong to KRINTEGRITY, bootconfig follows its boot-state switch, the kernel umount belongs to the module that declares it. Nothing on `/sdcard` is deleted, only hidden.

## ✨ New in V1

- Until the first unlock the module sleeps on the system's unlock property (`resetprop -w`) instead of a timer; the 2 s check stays only as a fallback.
- The log shows how many Zygisk libraries were hidden and any module with a `zygisk/` dir but no library.

---

# 🇷🇺 Русский

> [!IMPORTANT]
> ### 🕯️ Установка
> Прошей **`KriSUSFS-V1.zip`** в KernelSU (или форке) и перезагрузись. Нужно arm64-ядро с SUSFS (ядра KRILIKD его содержат). Вместе с KRINTEGRITY ставь KriSUSFS первым.

## 🛡️ Работает с первой загрузки

- **Пути:** `/data/adb`, `/data/local/tmp` (новые записи по inotify), нестандартные `/sdcard/Android/*`, сокет adb, папки рекавери, следы кастомной ROM.
- **Карты памяти:** Zygisk-библиотеки стека и idmap'ы framework-RRO убираются из `/proc/self/maps`; loop-устройства образа модулей скрыты в `/proc/fs`.
- **Параметры загрузки:** `/proc/bootconfig` / `/proc/cmdline` без признаков разблокировки; остальные байты не меняются, на заблокированном телефоне ничего не ставится.
- **Ядро:** `su_compat`, скрытие SELinux и AVC-логов, стабильный `uname`, согласованный с KMI.

## 🤝 Один стек

Свойства и `ro.oem_unlock_supported` — у KRINTEGRITY, bootconfig следует его переключателю boot-state, kernel umount — у модуля, который его объявил. С `/sdcard` ничего не удаляется, только скрывается.

## ✨ Новое в V1

- До первой разблокировки модуль спит на системном свойстве разблокировки (`resetprop -w`) вместо таймера; проверка раз в 2 с осталась только запасным путём.
- В логе видно, сколько Zygisk-библиотек скрыто, и модули с каталогом `zygisk/` без библиотеки.

---

### 🧩 Works with · Работает вместе с

| | Latest · Последний |
|:---|:---|
| ⚛️ **KRILIKD Kernel** | [releases/latest](https://github.com/krilikd-factory/KRILIKD-KERNEL/releases/latest) |
| 🔑 **KRINTEGRITY** | [releases/latest](https://github.com/krilikd-factory/KRINTEGRITY/releases/latest) |
| 🧬 **KriZygisk** | [releases/latest](https://github.com/krilikd-factory/KriZygisk/releases/latest) |
| 🚀 **AutoSystemBoost** | [releases/latest](https://github.com/krilikd-factory/AutoSystemBoost/releases/latest) |
