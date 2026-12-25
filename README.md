<p align="center">
  <img src="docs/assets/readme-banner.svg" alt="KriSUFS — susfs · root-hide · the all-seeing ward" width="100%">
</p>

<p align="center"><strong>👁 KriSUFS — the warded eye</strong></p>
<p align="center">Lean SUSFS root-hiding for KernelSU. The essentials only, driven by a masonic WebUI. Part of the KRILIKD stack.</p>

---

## ⚡ What is KriSUFS?

A **minimal, clean** SUSFS control module. Same job as larger SUSFS managers,
but trimmed to the toggles that actually move the needle — and built around
three principles:

- 🧼 **Maximum hygiene.** Scrubs the `..5.u.S` marker and KernelSU-manager dirs
  off `/sdcard`, hides `/data/local/tmp` and stray `/sdcard/Android` folders,
  hides the adb socket. Idempotent scripts, fresh logs each boot, clean uninstall.
- 🪶 **Light on the system.** No polling, no busy loops — event-driven inotify
  and one-shot setup. Install and forget.
- 🧩 **Part of the KRILIKD stack.** Complements **KRILIKD kernels**, **KriZygisk**,
  **AutoSystemBoost** and **KRINTEGRITY**. Stays in its lane: KriSUFS does
  kernel-level hiding, KRINTEGRITY does attestation — so when KRINTEGRITY is
  installed, KriSUFS **defers property spoofing to it** and never double-sets a prop.

## 🛡️ What it does (defaults)

| Area | Covered |
|------|---------|
| Mounts | kernel umount of module mounts · hide sus mounts from non-root procs |
| Paths | sus-path hiding · `/data/local/tmp` · non-standard `/sdcard/Android` · adb socket |
| Kernel | `su_compat` · `selinux_hide` · AVC-log spoof · uname spoof (auto/custom) |
| Hygiene | remove `..5.u.S` + KSU-manager dirs from `/sdcard` (kept clean via inotify) |
| Properties | verified-boot / security-patch spoof — *delegated to KRINTEGRITY when present* |

Custom `add_sus_path` / `add_sus_map` / `kernel umount` lists live in
`/data/adb/krisufs` and are editable from the WebUI.

## 🎛️ WebUI

The all-seeing eye, in the house visual language (emerald + AMOLED): three
themes (dark / light / glass), RU + EN, a live SUSFS status view and grouped
toggles. You never *need* it — defaults are set to work on install.

## 🚀 Install

1. Flash **KriSUFS-vX.Y.Z.zip** in KernelSU (or a fork), reboot.
2. Open the KriSUFS WebUI to check status or tweak. That's it.

Requires **arm64 KernelSU + a SUSFS-enabled kernel** (the KRILIKD kernels ship one).

## 🙏 Credits

Built on **SUSFS** (simonpunk) and **KernelSU** (tiann); boot logic informed by
**BRENE** (rrr333nnn333, KOWX712, simonpunk). Packaged by **krilikd** — see
[CREDITS.md](CREDITS.md).
