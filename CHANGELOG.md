# KriSUFS — Changelog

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
