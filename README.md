<p align="center">
  <a href="README.md"><img src="https://img.shields.io/badge/🇬🇧%20English-16a34a?style=flat-square" alt="English"></a>
  <a href="https://github.com/krilikd-factory/KriSUFS"><img src="https://img.shields.io/badge/🇷🇺%20Русский%20·%20скоро-1f2937?style=flat-square" alt="Русский (soon)"></a>
</p>

<p align="center">
  <img src="banner.png" alt="KriSUFS — SUSFS root-hiding · the all-seeing ward" width="100%">
</p>

<p align="center">
<a href="https://github.com/krilikd-factory/KRILIKD-KERNEL"><img src="docs/assets/readme-stack-1.svg" alt="KRILIKD Kernel" width="20%" align="top"></a><a href="https://github.com/krilikd-factory/KriSUFS"><img src="docs/assets/readme-stack-2.svg" alt="KriSUFS" width="20%" align="top"></a><a href="https://github.com/krilikd-factory/KriZygisk"><img src="docs/assets/readme-stack-3.svg" alt="KriZygisk" width="20%" align="top"></a><a href="https://github.com/krilikd-factory/KRINTEGRITY"><img src="docs/assets/readme-stack-4.svg" alt="KRINTEGRITY" width="20%" align="top"></a><a href="https://github.com/krilikd-factory/AutoSystemBoost"><img src="docs/assets/readme-stack-5.svg" alt="AutoSystemBoost" width="20%" align="top"></a>
</p>

<p align="center"><strong>👁 KriSUFS — the warded eye.</strong></p>
<p align="center">Lean SUSFS root-hiding for KernelSU — the essentials only, driven by a masonic WebUI. Part of the KRILIKD stack.</p>

<p align="center">
  <img src="https://img.shields.io/badge/BASE-SUSFS_·_KernelSU-16a34a?style=for-the-badge" alt="Built on SUSFS + KernelSU">
  <img src="https://img.shields.io/badge/POSTURE-UMOUNT_OFF_·_SURGICAL-0f766e?style=for-the-badge" alt="Lightest hiding posture">
  <img src="https://img.shields.io/badge/WEBUI-RU_%2F_EN_·_AMOLED_%2F_GLASS-f59e0b?style=for-the-badge" alt="WebUI">
  <img src="https://img.shields.io/badge/LICENSE-GPL--3.0-334155?style=for-the-badge" alt="GPL-3.0">
</p>

<p align="center">
  <a href="https://github.com/krilikd-factory/KriSUFS/releases/latest"><img src="https://img.shields.io/github/v/release/krilikd-factory/KriSUFS?style=for-the-badge&logo=github&label=Release&color=16a34a" alt="Latest release"></a>
  <a href="https://github.com/krilikd-factory/KriSUFS/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/krilikd-factory/KriSUFS/ci.yml?branch=main&style=for-the-badge&logo=github&label=CI" alt="CI"></a>
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/📝_Changelog-334155?style=for-the-badge" alt="Changelog"></a>
  <a href="https://t.me/KRILIKD"><img src="https://img.shields.io/badge/Telegram-229ED9?style=for-the-badge&logo=telegram&logoColor=white" alt="Telegram"></a>
</p>

---

## 🧩 One stack, one ecosystem

<p align="center">
<a href="https://github.com/krilikd-factory"><img src="https://raw.githubusercontent.com/krilikd-factory/AutoSystemBoost/main/docs/assets/brand/links/stack5_top.svg" alt="One system: the full stack" width="100%" align="top"></a>
<a href="https://github.com/krilikd-factory/AutoSystemBoost"><img src="https://raw.githubusercontent.com/krilikd-factory/AutoSystemBoost/main/docs/assets/brand/links/stack5_asb.svg" alt="AutoSystemBoost" width="100%" align="top"></a>
<a href="https://github.com/krilikd-factory/KRINTEGRITY"><img src="https://raw.githubusercontent.com/krilikd-factory/AutoSystemBoost/main/docs/assets/brand/links/stack5_krintegrity.svg" alt="KRINTEGRITY" width="100%" align="top"></a>
<a href="https://github.com/krilikd-factory/KriZygisk"><img src="https://raw.githubusercontent.com/krilikd-factory/AutoSystemBoost/main/docs/assets/brand/links/stack5_kz.svg" alt="KriZygisk" width="100%" align="top"></a>
<a href="https://github.com/krilikd-factory/KriSUFS"><img src="https://raw.githubusercontent.com/krilikd-factory/AutoSystemBoost/main/docs/assets/brand/links/stack5_krisufs.svg" alt="KriSUFS" width="100%" align="top"></a>
<a href="https://github.com/krilikd-factory/KRILIKD-KERNEL"><img src="https://raw.githubusercontent.com/krilikd-factory/AutoSystemBoost/main/docs/assets/brand/links/stack5_kernel.svg" alt="KRILIKD Kernel" width="100%" align="top"></a>
</p>

KriSUFS is the **mount/trace-hiding** companion of the KRILIKD stack. The five projects are built as one system — one owner per surface, no two modules writing the same property, mount or node:

| Project | Role in the stack |
|:---|:---|
| [⚛️ KRILIKD‑KERNEL](https://github.com/krilikd-factory/KRILIKD-KERNEL) | GKI kernel: KernelSU‑Next + SUSFS + NoMount, exec gate, caps telemetry. **Ships the SUSFS kernel + CLI KriSUFS drives.** |
| **👁 KriSUFS** *(this repo)* | **Owns `uname` and global SUSFS mount/path/trace hiding.** |
| [🧬 KriZygisk](https://github.com/krilikd-factory/KriZygisk) | The single Zygisk engine; per‑app OEM‑bind detach. |
| [🔑 KRINTEGRITY](https://github.com/krilikd-factory/KRINTEGRITY) | Attestation: Play Integrity, keystore/TEE, **owns the properties**. |
| [🛸 AutoSystemBoost](https://github.com/krilikd-factory/AutoSystemBoost) | Performance / power / network policy layer. |

> **Stays in its lane.** KriSUFS does kernel‑level hiding; KRINTEGRITY does attestation. When KRINTEGRITY (or an upstream property owner) is present, KriSUFS **defers all property spoofing to it** and never double‑sets a prop — see `utils.sh` `stack_props_owned()`. The same goes for the kernel umount switch: a module that declares it in `managedFeatures` (KriZygisk does) keeps it, and AutoSystemBoost keeps the logcat size it sets and the phantom‑process limit. The WebUI says so.

## ⚡ What is KriSUFS?

A **minimal, clean** SUSFS control module. The same job as larger SUSFS managers, trimmed to the toggles that actually move the needle, around three principles:

- 🧼 **Maximum hygiene.** Scrubs the `..5.u.S` marker and KernelSU‑manager dirs off `/sdcard`, hides `/data/local/tmp` and stray `/sdcard/Android` folders, hides the adb socket. Idempotent scripts, fresh logs each boot, clean uninstall.
- 🪶 **Light on the system.** No polling, no busy loops — event‑driven inotify and one‑shot setup. Tuned for KernelSU **"Umount modules" OFF** (no per‑app umount storm; modules stay functional) + surgical SUSFS hiding.
- 🧩 **Part of the KRILIKD stack.** Complements the KRILIKD kernels, KriZygisk, KRINTEGRITY and AutoSystemBoost. Disables competing SUSFS modules on install.

## 🛡️ What it does (defaults)

| Area | Covered |
|------|---------|
| Mounts | kernel umount of module mounts · hide sus mounts from non‑root procs · `add_sus_mount` line‑suppression of the stack's own binds (capability‑aware) |
| Paths | sus‑path / sus‑path‑loop hiding · `/data/adb` · `/data/local/tmp` · non‑standard `/sdcard/Android` · adb socket |
| Maps | auto `sus_map` for the stack's zygisk `.so` so `/proc/self/maps` scanners don't see them |
| Kernel | `su_compat` · `selinux_hide` · AVC‑log spoof (native `avc_spoof` + susfs fallback) · uname spoof (KMI‑consistent, cached) |
| Hygiene | remove `..5.u.S` + KSU‑manager dirs from `/sdcard` (kept clean via inotify) |
| Properties | verified‑boot / security‑patch spoof — *delegated to KRINTEGRITY when present* |

Custom `add_sus_path` / `add_sus_map` / `kernel umount` lists live in `/data/adb/krisufs` and are editable from the WebUI.

## 📋 Checked on

Only runs that were recorded; nothing is claimed that was not observed.

| Device | Firmware | Root | SUSFS | Date | Result |
| :--- | :--- | :--- | :--- | :---: | :--- |
| OnePlus (ColorOS) | Android 17, GKI android16‑6.12 | KernelSU‑Next 3.4.2 | v2.4.0 (GKI) | 2026‑12‑26 | sus‑path / sus‑map / uname / AVC hiding verified; KernelSU "Umount modules" OFF, modules stayed functional. Full mount‑**line** hiding needs the device's susfs CLI to expose `add_sus_mount` — on a CLI without it, `cfg_hide_module_mounts` is a safe no‑op and the module mount line stays visible (clearing it is a kernel‑CLI matter, see [CHANGELOG](CHANGELOG.md)). |

A report from another phone is welcome in [Issues](https://github.com/krilikd-factory/KriSUFS/issues/new/choose).

## 🎛️ WebUI

The all‑seeing eye, in the house visual language (emerald + AMOLED): three themes (dark / light / glass), RU + EN, a live SUSFS status view and grouped toggles. You never *need* it — defaults are set to work on install.

## 🚀 Install

1. Flash **KriSUFS‑vX.Y.Z.zip** in KernelSU (or a fork), reboot.
2. Open the KriSUFS WebUI to check status or tweak. That's it.

Requires **arm64 KernelSU + a SUSFS‑enabled kernel** (the KRILIKD kernels ship one). For the full stack, install KriSUFS **before** KRINTEGRITY so the property owner settles last — see the [ecosystem plan](https://github.com/krilikd-factory/KRILIKD-KERNEL).

## 🙏 Credits

Built on **SUSFS** (simonpunk) and **KernelSU** (tiann). Packaged by **krilikd** — packaging, WebUI and branding only, no claim of authorship over SUSFS or KernelSU. Full details in [CREDITS.md](CREDITS.md), [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and [NOTICE](NOTICE).

## 📜 License

KriSUFS's own code (scripts, WebUI, packaging) is **GPL‑3.0** ([LICENSE](LICENSE)). The bundled SUSFS userspace CLI (`tools/susfs`) is redistributed unmodified under **GPL‑2.0** and stays under its own license. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

<p align="center"><sub>KRILIKD FACTORY · one stack: Kernel · KriSUFS · KriZygisk · KRINTEGRITY · ASB</sub></p>
