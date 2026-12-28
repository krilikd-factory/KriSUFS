<p align="center">
  <a href="README.md"><img src="https://img.shields.io/badge/🇬🇧%20English-16a34a?style=flat-square" alt="English"></a>
  <a href="https://github.com/krilikd-factory/KriSUSFS"><img src="https://img.shields.io/badge/🇷🇺%20Русский%20·%20скоро-1f2937?style=flat-square" alt="Русский (soon)"></a>
</p>

<p align="center">
  <img src="docs/assets/readme-cover.svg" alt="KriSUSFS — SUSFS root hiding for KernelSU, the all-seeing ward. One system with KRILIKD Kernel, KriZygisk, KRINTEGRITY and AutoSystemBoost" width="100%" align="top"><br><a href="https://github.com/krilikd-factory/KRILIKD-KERNEL"><img src="docs/assets/readme-stack-1.svg" alt="KRILIKD Kernel" width="20%" align="top"></a><a href="https://github.com/krilikd-factory/KriSUSFS"><img src="docs/assets/readme-stack-2.svg" alt="KriSUSFS" width="20%" align="top"></a><a href="https://github.com/krilikd-factory/KriZygisk"><img src="docs/assets/readme-stack-3.svg" alt="KriZygisk" width="20%" align="top"></a><a href="https://github.com/krilikd-factory/KRINTEGRITY"><img src="docs/assets/readme-stack-4.svg" alt="KRINTEGRITY" width="20%" align="top"></a><a href="https://github.com/krilikd-factory/AutoSystemBoost"><img src="docs/assets/readme-stack-5.svg" alt="AutoSystemBoost" width="20%" align="top"></a>
</p>

<p align="center"><strong>👁 KriSUSFS — the warded eye.</strong></p>
<p align="center">Lean SUSFS root-hiding for KernelSU — the essentials only, driven by a masonic WebUI. Part of the KRILIKD stack.</p>

<p align="center">
  <img src="https://img.shields.io/badge/BASE-SUSFS_·_KernelSU-16a34a?style=for-the-badge" alt="Built on SUSFS + KernelSU">
  <img src="https://img.shields.io/badge/POSTURE-UMOUNT_OFF_·_SURGICAL-0f766e?style=for-the-badge" alt="Lightest hiding posture">
  <img src="https://img.shields.io/badge/WEBUI-RU_%2F_EN_·_AMOLED_%2F_GLASS-f59e0b?style=for-the-badge" alt="WebUI">
  <img src="https://img.shields.io/badge/LICENSE-GPL--3.0-334155?style=for-the-badge" alt="GPL-3.0">
</p>

<p align="center">
  <a href="https://github.com/krilikd-factory/KriSUSFS/releases/latest"><img src="https://img.shields.io/github/v/release/krilikd-factory/KriSUSFS?style=for-the-badge&logo=github&label=Release&color=16a34a" alt="Latest release"></a>
  <a href="https://github.com/krilikd-factory/KriSUSFS/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/krilikd-factory/KriSUSFS/ci.yml?branch=main&style=for-the-badge&logo=github&label=CI" alt="CI"></a>
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/📝_Changelog-334155?style=for-the-badge" alt="Changelog"></a>
  <a href="https://t.me/KRILIKD"><img src="https://img.shields.io/badge/Telegram-229ED9?style=for-the-badge&logo=telegram&logoColor=white" alt="Telegram"></a>
  <a href="#-support-the-project"><img src="https://img.shields.io/badge/Support%20KriSUSFS-DB2777?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Support KriSUSFS development"></a>
</p>

---

## 🧩 One stack, one ecosystem

KriSUSFS is the **mount/trace-hiding** companion of the KRILIKD stack. The five projects are built as one system — one owner per surface, no two modules writing the same property, mount or node:

| Project | Role in the stack |
|:---|:---|
| [⚛️ KRILIKD‑KERNEL](https://github.com/krilikd-factory/KRILIKD-KERNEL) | GKI kernel: KernelSU‑Next + SUSFS + NoMount, exec gate, caps telemetry. **Ships the SUSFS kernel + CLI KriSUSFS drives.** |
| **👁 KriSUSFS** *(this repo)* | **Owns `uname` and global SUSFS mount/path/trace hiding.** |
| [🧬 KriZygisk](https://github.com/krilikd-factory/KriZygisk) | The single Zygisk engine; per‑app OEM‑bind detach. |
| [🔑 KRINTEGRITY](https://github.com/krilikd-factory/KRINTEGRITY) | Attestation: Play Integrity, keystore/TEE, **owns the properties**. |
| [🛸 AutoSystemBoost](https://github.com/krilikd-factory/AutoSystemBoost) | Performance / power / network policy layer. |

> **Stays in its lane.** KriSUSFS does kernel‑level hiding; KRINTEGRITY does attestation. When KRINTEGRITY (or an upstream property owner) is present, KriSUSFS **defers all property spoofing to it** and never double‑sets a prop — see `utils.sh` `stack_props_owned()`. The same goes for the kernel umount switch: a module that declares it in `managedFeatures` (KriZygisk does) keeps it, and AutoSystemBoost keeps the phantom‑process limit. The WebUI says so.

## ⚡ What is KriSUSFS?

A **minimal, clean** SUSFS control module. The same job as larger SUSFS managers, trimmed to the toggles that actually move the needle, around three principles:

- 🧼 **Maximum hygiene.** Scrubs the `..5.u.S` marker and KernelSU‑manager dirs off `/sdcard`, hides `/data/local/tmp` and stray `/sdcard/Android` folders, hides the adb socket. Idempotent scripts, fresh logs each boot, clean uninstall.
- 🪶 **Light on the system.** No polling, no busy loops — event‑driven inotify and one‑shot setup. Tuned for KernelSU **"Umount modules" OFF** (no per‑app umount storm; modules stay functional) + surgical SUSFS hiding.
- 🧩 **Part of the KRILIKD stack.** Complements the KRILIKD kernels, KriZygisk, KRINTEGRITY and AutoSystemBoost. Disables competing SUSFS modules on install.

## 🛡️ What it does (defaults)

| Area | Covered |
|------|---------|
| Mounts | kernel umount of module mounts · hide sus mounts from non‑root procs · `add_sus_mount` line‑suppression of the stack's own binds (capability‑aware) |
| Paths | sus‑path / sus‑path‑loop hiding · `/data/adb` · `/data/local/tmp` · non‑standard `/sdcard/Android` · adb socket |
| Maps | auto `sus_map` for the stack's zygisk `.so` so `/proc/self/maps` scanners don't see them · optional `sus_map` of genuine framework‑RRO idmaps (`cfg_hide_overlay_idmap`, on) so Native Detector's "Found Injection" clears · optional `sus_map` of the stack's own dex/oat/vdex/art payloads (`cfg_hide_dex_maps`, off; defensive, needs `add_sus_map`) |
| Kernel | `su_compat` · `selinux_hide` · AVC‑log spoof (native `avc_spoof` + susfs fallback) · uname spoof (KMI‑consistent, cached) |
| Hygiene | remove `..5.u.S` + KSU‑manager dirs from `/sdcard` (kept clean via inotify) |
| Properties | verified‑boot / security‑patch spoof — *delegated to KRINTEGRITY when present* |

Custom `add_sus_path` / `add_sus_map` / `kernel umount` lists live in `/data/adb/krisusfs` and are editable from the WebUI.

## 📋 Checked on

Only runs that were recorded; nothing is claimed that was not observed.

| Device | Firmware | Root | SUSFS | Date | Result |
| :--- | :--- | :--- | :--- | :---: | :--- |
| OnePlus (ColorOS) | Android 17, GKI android16‑6.12 | KernelSU‑Next 3.4.2 | v2.4.0 (GKI) | 2026‑12‑26 | sus‑path / sus‑map / uname / AVC hiding verified; KernelSU "Umount modules" OFF, modules stayed functional. Full mount‑**line** hiding needs the device's susfs CLI to expose `add_sus_mount` — on a CLI without it, `cfg_hide_module_mounts` is a safe no‑op and the module mount line stays visible (clearing it is a kernel‑CLI matter, see [CHANGELOG](CHANGELOG.md)). |

A report from another phone is welcome in [Issues](https://github.com/krilikd-factory/KriSUSFS/issues/new/choose).

## 🎛️ WebUI

The all‑seeing eye, in the house visual language (emerald + AMOLED): three themes (dark / light / glass), RU + EN, a live SUSFS status view and grouped toggles, with the real module icon in the top‑left (parity with the rest of the stack). A **Diagnostics** tab (`Проверка`) runs the read‑only Tier‑4 VFS probe on‑device and lets you copy the report or save it to `Download`. You never *need* it — defaults are set to work on install.

## 🚀 Install

1. Flash **KriSUSFS‑vX.Y.Z.zip** in KernelSU (or a fork), reboot.
2. Open the KriSUSFS WebUI to check status or tweak. That's it.

Coming from **KriSUFS** (the name up to v0.1.3)? Install KriSUSFS over it and reboot: your settings and lists are taken over and the old module is removed.

Requires **arm64 KernelSU + a SUSFS‑enabled kernel** (the KRILIKD kernels ship one). For the full stack, install KriSUSFS **before** KRINTEGRITY so the property owner settles last — see the [ecosystem plan](https://github.com/krilikd-factory/KRILIKD-KERNEL).

## 🙏 Credits

Built on **SUSFS** (simonpunk) and **KernelSU** (tiann). Packaged by **krilikd** — packaging, WebUI and branding only, no claim of authorship over SUSFS or KernelSU. Full details in [CREDITS.md](CREDITS.md), [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and [NOTICE](NOTICE).

## ⭐ Support the project

**If KriSUSFS keeps root hidden on your device, consider supporting its development.** Voluntary contributions help sustain development time, device testing, debugging, documentation and release maintenance. Every contribution is appreciated, regardless of size.

KriSUSFS remains free and open source. Donations do not unlock features or guarantee priority support. If you cannot donate, testing, constructive feedback and sharing the project are equally welcome.

Choose a one-time contribution via PayPal or Revolut below; cryptocurrency options are available in the expandable section.

- 💬 [Telegram](https://t.me/KRILIKD)
- 🐛 [Report an issue on GitHub](https://github.com/krilikd-factory/KriSUSFS/issues)
- ⭐ Star the repository

<p align="center">
  <a href="https://paypal.me/lugaru46"><img src="https://img.shields.io/badge/PayPal-Support-00457C?style=for-the-badge&logo=paypal&logoColor=white" alt="PayPal"></a>
  <a href="https://revolut.me/dmytroa6f7"><img src="https://img.shields.io/badge/Revolut-Support-191C1F?style=for-the-badge&logo=revolut&logoColor=white" alt="Revolut"></a>
</p>

<details>
<summary><b>🪙 Crypto</b> — BTC · ETH · USDT · USDC · SOL · GRAM</summary>

| Asset | Network | Address |
|:--|:--|:--|
| <img src="https://img.shields.io/badge/BTC-F7931A?style=flat-square&logo=bitcoin&logoColor=white" alt="BTC"> | Bitcoin | `3FFogzCGvtJJN4dpxE9QVh1LXJmfFW76ij` |
| <img src="https://img.shields.io/badge/ETH-627EEA?style=flat-square&logo=ethereum&logoColor=white" alt="ETH"> | Ethereum | `0x7ecB66B9F29919D05f602Ba849AB7fAacbe8787e` |
| <img src="https://img.shields.io/badge/USDT-26A17B?style=flat-square&logo=tether&logoColor=white" alt="USDT"> | TRON · TRC-20 | `TWfAxWvU5MRjm87Qsy8uXep7Z3AFAiATuo` |
| <img src="https://img.shields.io/badge/USDC-2775CA?style=flat-square&logo=circle&logoColor=white" alt="USDC"> | Solana | `Epvu3PZR3AVqKYpJeHzQm1WUnn22uM2bEkgmqePMX6tN` |
| <img src="https://img.shields.io/badge/SOL-9945FF?style=flat-square&logo=solana&logoColor=white" alt="SOL"> | Solana | `Epvu3PZR3AVqKYpJeHzQm1WUnn22uM2bEkgmqePMX6tN` |
| <img src="https://img.shields.io/badge/GRAM-0098EA?style=flat-square&logo=ton&logoColor=white" alt="GRAM"> | TON | `UQBj9WmZLqZA7kVU3prBM9gxrbr8d569RrrFD7qLe6FblONc` |

<sub>Send only the listed asset on the listed network — a transfer on another network will not arrive.</sub>
</details>

## 📜 License

KriSUSFS's own code (scripts, WebUI, packaging) is **GPL‑3.0** ([LICENSE](LICENSE)). The bundled SUSFS userspace CLI (`tools/susfs`) is redistributed unmodified under **GPL‑2.0** and stays under its own license. See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

<p align="center"><sub>KRILIKD FACTORY · one stack: Kernel · KriSUSFS · KriZygisk · KRINTEGRITY · ASB</sub></p>
