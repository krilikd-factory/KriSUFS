# KriSUFS — Changelog

## v0.1.2

### Fixed
- **WebUI status bar no longer grey.** The system status and navigation bars now
  match the active theme instead of the root manager's default grey strip, for
  parity with AutoSystemBoost and KriZygisk. A new `webroot/config.json` declares
  `statusBarColor` / `navigationBarColor` + `fullscreen` (read by KernelSU), and a
  dynamic `theme-color` meta — set before first paint and resynced in `applyTheme`
  — keeps MMRL / WebUI-X correct across the dark / light / glass themes. The
  header and tab bar already pad for `env(safe-area-inset-*)`.

## v0.1.1

Tuning pass driven by a real OnePlus / ColorOS (Android 17, GKI android16-6.12,
KernelSU-Next 3.4.2, SUSFS v2.4.0) device probe. Tuned for the lightest
hiding posture: KernelSU **"Umount modules" OFF** + surgical SUSFS hiding
(no per-app umount storm; modules stay functional).

### Added
- **`cfg_hide_data_adb` (on):** hides `/data/adb` — the single most reliable
  app-visible root tell — via `add_sus_path_loop`. Costs nothing until probed.
- **`cfg_hide_zygisk_maps` (on):** auto `sus_map` for the stack's zygisk `.so`
  (KriZygisk et al.) so `/proc/self/maps` scanners don't see them.
- **`cfg_hide_module_mounts` (on, capability-aware):** `add_sus_mount` for the
  stack's own `/adb/…`-rooted bind mounts (incl. ASB binds on OEM `my_*`
  partitions) — pure `/proc/self/mountinfo` line-suppression, the mount stays
  live. Safe no-op if the installed susfs CLI lacks `add_sus_mount` (we never
  `sus_path` an OEM file — that breaks it and doesn't clear the line).
- **`cfg_hide_oplusex_overlays` (off):** optional cosmetic suppression of the
  ColorOS `oplusex` overlays that Native Detector lists as "inconsistent mount".
  They are a genuine **stock false positive**; off by default, and it too uses
  `add_sus_mount` (never a file-breaking `sus_path`).

### Changed
- **AVC spoof now drives the native KernelSU `avc_spoof` feature** (the lever
  that actually works on this kernel); the susfs `enable_avc_log_spoofing` call
  stays as a fallback for kernels that compile that feature instead.
- **uname spoof is now stable and KMI-consistent:** the spoofed `uname()` release
  keeps the real `android<rel>-<sublevel>` from `/proc/version` (a mismatched
  sublevel is itself a detector trigger) and is cached so it no longer drifts
  every boot — and no longer regenerates each boot on kernels whose
  `/proc/version` carries no `android<N>-<N>` token. Note: susfs `set_uname`
  patches only the `uname()` syscall, **not** `/proc/version` itself, so the
  kernel's localversion (e.g. `-KRILIKD`) stays there; it shares the full
  version + KMI, so KMI-level cross-checks pass, but clearing that last tell is a
  kernel `CONFIG_LOCALVERSION` matter, not KriSUFS's.
- **Stack prop-deferral broadened:** props are deferred when KRINTEGRITY **or**
  its upstream property owners (`specter`, `playintegrityfork`) are present —
  but **not** `tricky_store` (keystore/TEE, not system properties).
- **Non-destructive susfs-CLI restore:** the CLI is restored only when missing,
  and upgraded in place only to gain `add_sus_mount` — never downgrading a
  richer manager-provided CLI.

## v0.1.0

First release — lean SUSFS root-hiding for KernelSU, in the KRILIKD house style.

### Added
- **Core SUSFS hiding, on by default:** sus-path / sus-path-loop / sus-map
  hiding, kernel umount of module mounts, `su_compat` / `selinux_hide` KernelSU
  features, uname spoofing (auto or custom), AVC-log spoofing, hiding sus mounts
  from non-root processes.
- **Hygiene, automatic:** removes the `..5.u.S` marker and KernelSU-manager
  package dirs from `/sdcard` and keeps them gone (inotify), hides
  `/data/local/tmp` and non-standard `/sdcard/Android` entries, hides the adb
  control socket, shrinks the logcat buffer.
- **Bootloader / property spoofing** (verified boot, `ro.debuggable`, tags/keys,
  security patch) — **deferred to KRINTEGRITY when it is installed**, so the
  stack never double-sets a property.
- **Masonic WebUI** (the all-seeing eye) in the AutoSystemBoost / KriZygisk /
  KRINTEGRITY visual language: three themes (dark / light / glass), RU + EN,
  a live status view, grouped toggles, and editors for custom sus-path /
  sus-map / kernel-umount lists.
- **Custom lists:** `custom_sus_path.txt`, `custom_sus_path_loop.txt`,
  `custom_sus_map.txt`, `custom_kernel_umount.txt` in `/data/adb/krisufs`.

### Design
- **Install and forget:** sensible defaults; the WebUI is for tweaking only.
- **Light:** minimal background work (event-driven inotify, no polling).
- **Clean:** idempotent boot scripts, fresh logs each boot, tidy uninstall.
- **Part of the stack:** complements KRILIKD kernels, KriZygisk, ASB and
  KRINTEGRITY; disables competing SUSFS modules on install.

> 64-bit (arm64) KernelSU + a SUSFS-enabled kernel required.
