# KriSUSFS — Changelog

## Unreleased

### Added (experimental)
- Stock-semantic `selinuxfs` read allows in `sepolicy.rule` for `untrusted_app`,
  `isolated_app` and `ephemeral_app`. On stock AOSP an app can read
  `/sys/fs/selinux/enforce` - that is how an unrooted device answers
  "Enforcing", and a node that exists but cannot be read is what detectors
  report as the "SELinux paradox". The rules restore the stock policy
  semantics, so they only clear the finding when the denial is policy-borne.
  If the block is synthesised by `ksud selinux_hide` (`cfg_selinux_hide`, on by
  default) or by a kernel hook, the levers are that toggle or a KRILIKD-KERNEL
  fix - the rules then apply as harmless stock duplicates.

## v0.1.5

### Changed
- The masonic devise now sits below the first card (the hero) instead of between the header and the
  hero, so the header meets the hero directly and the faint seam under the top bar is gone (parity
  with KRINTEGRITY's layout).

## v0.1.4

The rename takeover, now released, plus a solid language menu and fourteen more languages.

### Changed
- **KriSUFS is now KriSUSFS**, after the kernel feature it drives. The module id is `krisusfs` and the
  data directory `/data/adb/krisusfs`. Installing it over KriSUFS takes your settings, lists, language
  and theme over, and the old module is removed at the reboot. The repository moved to
  `krilikd-factory/KriSUSFS`; old links lead there. If the settings cannot be copied, nothing old is
  deleted and the next install tries again. KriSUFS flashed next to KriSUSFS is switched off at boot.
- The language menu is a solid, opaque two-column grid (KriZygisk style). It no longer lets the hero
  and brand bleed through on the glass theme, where the WebView drops `backdrop-filter`, and taps lose
  their delay (`touch-action: manipulation`).

### Added
- The module's icon in KsuWebUI, WebUI X and similar apps.
- Fourteen more interface languages (the KriZygisk set): the WebUI now speaks Russian, English,
  Ukrainian, German, Spanish, French, Italian, Portuguese, Turkish, Indonesian, Vietnamese, Japanese,
  Korean, Simplified and Traditional Chinese.

### Fixed
- The name in the WebUI header fits on narrow screens.

## v0.1.3

WebUI redesign in the KRILIKD house style, plus a system status-bar fix.

### Added
- Masonic creed on the status page — an all-seeing eye in a radiant triangle beside the motto
  «Око Великого Архитектора бдит — KriSUSFS наблюдает» (RU/EN), with a live animated eye.

### Changed
- Bottom navigation reworked in the AutoSystemBoost style: a sliding pill indicator and
  duotone icons that fill on the active tab, keeping KriSUSFS's blur/translucency.
- Header brand mark redrawn as a finished eye seal (gradient iris, gold rim, masonic rays).
- `module.prop` in the house style (bold name with a leading dash, Dima_Krylov author,
  terse live-status description).

### Fixed
- The header no longer collides with the system status bar. Edge-to-edge is requested (so the
  bar takes the app background instead of a grey strip), and the top inset is floored
  (`max(env(safe-area-inset-top), 36px)`) so managers that report a zero inset still clear the
  status bar, while notch/punch-hole devices keep their real inset.

## v0.1.2

Boot-stage robustness pass. The late stage no longer couples the storage-independent
root-tell hiding to primary storage, and the `/sdcard` marker sweep now survives a
first unlock that lands later than the old 60 s window.

### Changed
- The kernel umount switch is left to the enabled module that declares it (KriZygisk), and the
  phantom-process limit to AutoSystemBoost; the WebUI names the owner.

### Fixed
- The late stage hides `/data/adb` and the other storage-independent traces **immediately** instead
  of behind the `/sdcard` wait: it is now split into part one (runs at once) and part two (the
  `/sdcard` sweep + watches). Before, a slow first unlock delayed `/data/adb` hiding by up to a minute.
- `/sdcard` cleaning survives a late unlock: on an FBE device primary storage mounts only after the
  first unlock, so the old 60 s wait gave up and the marker sweep + inotify watches never ran until
  the next reboot. Part two now waits generously for storage before that pass.
- The WebUI names the real size of the logcat switch: 256K, not 64K.
- `/sdcard` is kept clean after boot too: `remove_markers.sh` was installed without the execute bit, so the
  inotify watches could not run it and only the sweep at boot worked.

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
  kernel `CONFIG_LOCALVERSION` matter, not KriSUSFS's.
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
  `custom_sus_map.txt`, `custom_kernel_umount.txt` in `/data/adb/krisusfs`.

### Design
- **Install and forget:** sensible defaults; the WebUI is for tweaking only.
- **Light:** minimal background work (event-driven inotify, no polling).
- **Clean:** idempotent boot scripts, fresh logs each boot, tidy uninstall.
- **Part of the stack:** complements KRILIKD kernels, KriZygisk, ASB and
  KRINTEGRITY; disables competing SUSFS modules on install.

> 64-bit (arm64) KernelSU + a SUSFS-enabled kernel required.
