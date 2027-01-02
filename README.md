<p align="center">
  <a href="README.md"><img src="https://img.shields.io/badge/🇬🇧%20English-16a34a?style=flat-square" alt="English"></a>
  <a href="README.ru.md"><img src="https://img.shields.io/badge/🇷🇺%20Русский-1f2937?style=flat-square" alt="Русский"></a>
</p>

<p align="center">
  <img src="docs/assets/readme-cover.svg" alt="KriSUSFS — SUSFS root hiding for KernelSU, the all-seeing ward. One system with KRILIKD Kernel, KriZygisk, KRINTEGRITY and AutoSystemBoost" width="100%" align="top"><br><a href="https://github.com/krilikd-factory/KRILIKD-KERNEL"><img src="docs/assets/readme-stack-1.svg" alt="KRILIKD Kernel" width="20%" align="top"></a><a href="https://github.com/krilikd-factory/KriSUSFS"><img src="docs/assets/readme-stack-2.svg" alt="KriSUSFS" width="20%" align="top"></a><a href="https://github.com/krilikd-factory/KriZygisk"><img src="docs/assets/readme-stack-3.svg" alt="KriZygisk" width="20%" align="top"></a><a href="https://github.com/krilikd-factory/KRINTEGRITY"><img src="docs/assets/readme-stack-4.svg" alt="KRINTEGRITY" width="20%" align="top"></a><a href="https://github.com/krilikd-factory/AutoSystemBoost"><img src="docs/assets/readme-stack-5.svg" alt="AutoSystemBoost" width="20%" align="top"></a>
</p>

<p align="center"><strong>👁 KriSUSFS — the warded eye.</strong></p>
<p align="center">Lean SUSFS root-hiding for KernelSU — the essentials only, driven by a masonic WebUI. Part of the KRILIKD stack.</p>

<p align="center">
  <img src="https://img.shields.io/badge/BASE-SUSFS_·_KernelSU-16a34a?style=for-the-badge" alt="Built on SUSFS + KernelSU">
  <img src="https://img.shields.io/badge/POSTURE-SURGICAL_SUSFS-0f766e?style=for-the-badge" alt="Lightest hiding posture">
  <img src="https://img.shields.io/badge/WEBUI-15_LANGUAGES_·_AMOLED_%2F_GLASS-f59e0b?style=for-the-badge" alt="WebUI">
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
- 🪶 **Light on the system.** No polling, no busy loops — event‑driven inotify and one‑shot setup. Hiding is surgical, through SUSFS; whom it covers is set per app in the root manager, see [which apps need "Umount modules"](#umount-modules).
- 🧩 **Part of the KRILIKD stack.** Complements the KRILIKD kernels, KriZygisk, KRINTEGRITY and AutoSystemBoost. Disables competing SUSFS modules on install.

## 🎛️ WebUI

<p align="center"><img src="docs/assets/webui-en.jpg" alt="KriSUSFS WebUI: Status, Ward, Fine tuning and Lists, sample data" width="100%"></p>

The all‑seeing eye, in the house visual language (emerald + AMOLED): a dark and a light theme, each with a Liquid Glass variant, 15 languages, a live SUSFS status view and grouped toggles, with the real module icon in the top‑left (parity with the rest of the stack). A **Diagnostics** tab (`Проверка`) runs the read‑only VFS probe on‑device and lets you copy the report or save it to `Download`. Besides the standard partitions, it indexes ColorOS/OxygenOS OEM partitions (`my_product` and others), so a warning is attributed to the module that owns the finding rather than automatically to KriSUSFS. It also lists the live mounts made by root with their owner (AutoSystemBoost, a module, KriSUSFS), which catches a bind whose file lives outside any module folder; many mounts of one owner are one line with a count. An overlay of another module that apps can see is marked `?`, your choice, not a fault of KriSUSFS, and the advice names the price of taking it away; files replaced without a mount are not in that list. The check ends with **recommendations for this phone**: which line to enter on the Lists page, in which field and why, or which switch is off instead; also needless lines in the lists (repeated, gone from the phone, in the wrong field). A button puts the line into its field, and nothing is written until you press "Save lists". When there is nothing to add, it says so and shows what is hidden already. Comments (`#`) in the lists stay, and unsaved lines survive a reload of the page data or another language. Every setting carries a mark that says when it takes effect: at once or after a reboot. You never *need* it — defaults are set to work on install.

## 🛡️ What it does (defaults)

| Area | Covered |
|------|---------|
| Mounts | kernel umount of module mounts · hide sus mounts from the mount lists of every process outside root · `add_sus_mount` line‑suppression of the stack's own binds (capability‑aware) |
| Paths | sus‑path / sus‑path‑loop hiding · `/data/adb` · `/data/local/tmp` (at boot, then new entries via inotify), with the owner, mode and inode of a stock folder · non‑standard `/sdcard/Android` · adb socket |
| Maps | auto `sus_map` for the stack's zygisk `.so` so `/proc/self/maps` scanners don't see them · optional `sus_map` of genuine framework‑RRO idmaps (`cfg_hide_overlay_idmap`, on) so Native Detector's "Found Injection" clears · optional `sus_map` of the stack's own dex/oat/vdex/art payloads (`cfg_hide_dex_maps`, off; defensive, needs `add_sus_map`) |
| Kernel | `su_compat` · `selinux_hide` · AVC‑log spoof (native `avc_spoof` + susfs fallback) · uname spoof (KMI‑consistent, cached) |
| Boot parameters | `/proc/bootconfig` (GKI) or `/proc/cmdline` served without the unlock tells: `verifiedbootstate` → green, `vbmeta.device_state` → locked, `warranty_bit`, `flash.locked`, `verifiedbooterror` dropped. Every other byte stays; nothing is set on a locked phone (`cfg_spoof_cmdline`) |
| Leftovers | other root tools under `/data` (Stryker, NoActive, Freezer, MIO…) · custom‑recovery folders on `/sdcard` (TWRP, OrangeFox, PBRP: hidden, never deleted) · `/system/addon.d` and lineage/crdroid init scripts · `/proc/fs/{ext4,jbd2,f2fs}/loopN` of the modules image (APEX loops stay) |
| Processes | a running root manager or root tool does not answer `getpriority()` asked by another app for its UID, so an app that cannot see the package does not find its live UID either (`cfg_hide_tool_uids`, on; a built‑in list of root managers and tools, plus the apps HMA‑OSS itself found to be root tools, plus `custom_uid_filter.txt`). Launcher and media keep answering as on a stock phone. The filter of every app (`cfg_uid_filter`) stays off: when turned on it replaces this one |
| Hygiene | remove `..5.u.S` + KSU‑manager dirs from `/sdcard` (kept clean via inotify) |
| Properties | verified‑boot / security‑patch spoof — *delegated to KRINTEGRITY when present* |

Custom `add_sus_path` / `add_sus_map` / `kernel umount` lists live in `/data/adb/krisusfs` and are editable from the WebUI. The kernel umount list acts only on apps that have "Umount modules" on in the root manager, and on isolated processes. Two more lists there: `custom_uid_filter.txt` (extra packages for the `getpriority()` filter) and `custom_keep_visible.txt` (exceptions from the automatic hiding in `/data/local/tmp` and on `/sdcard`: full paths, `*` and `?` allowed, empty by default; what is listed there is visible to detectors too, and the WebUI warns about a pattern that ends in `/*`).

<a id="umount-modules"></a>
### Which apps need "Umount modules"

The switch is in the profile of an app in the root manager. SUSFS does most of its hiding only in processes the kernel has marked for it: apps with this switch on (not the manager, not an app that was granted root) and isolated processes started by the main Zygote. The mark does not depend on the kernel umount switch. Read in the sources of SUSFS 2.x and KernelSU:

| What | Acts on |
|------|---------|
| `add_sus_path`, `add_sus_path_loop`, `add_sus_map`, the default mode of `open_redirect` | marked apps only |
| sus mounts (`hide_sus_mnts_for_non_su_procs`) | the lines in `/proc/…/mounts`, `mountinfo`, `mountstats`: every process outside root. The files under such a mount, `statfs` and the id in `fdinfo`: marked processes only, an unmarked app still opens the file of the module |
| `add_sus_kstat`, the `getpriority()` filter, `selinux_hide` | every app |
| uname, bootconfig / cmdline | every process |
| kernel umount (the feature and the list) | apps with the switch on and isolated processes, children of the main Zygote; the list is one for all of them |

- **On** for apps that look for root: banks, payments, protected games, detectors. With it off, hidden paths and maps are visible to them.
- **Off** for apps that need the files of a module: the launcher and System UI, apps a module changes, apps that should show a theme, a font or a sound mod.
- **The price:** at the start of such an app the module mounts are taken away from it, so files the modules put there are replaced by the stock ones. Every other app keeps them.
- A mount made by another module can have an ordinary id. Hiding sus mounts does not cover it: every app sees the line, and only a kernel umount entry removes it, with the price above.

## 🔁 Install and forget

Everything above is on from the first boot and needs no list, no button and no reboot after an update of another module:

- **Found, not configured.** Zygisk libraries, module mounts and loops, recovery and ROM leftovers are found on the device each boot; what is not there costs nothing.
- **Kept clean by events.** Once `/sdcard` is mounted it is watched with inotify, so the marker and manager folders go the moment they appear. Until the first unlock the module sleeps on the system's unlock property (`resetprop -w sys.user.0.ce_available`) instead of checking on a timer; only where the root manager's `resetprop` has no `-w` does it fall back to a check every 2 s. This wait starts after `/data/adb` and the rest are already hidden.
- **Stable identity.** The spoofed `uname` matches the kernel's KMI and is cached, so it does not change from boot to boot.
- **Never fights the stack.** Properties (including `ro.oem_unlock_supported`) go to KRINTEGRITY, and bootconfig follows its boot‑state switch; the kernel umount switch to the module that declares it, the phantom‑process limit to AutoSystemBoost.
- **Nothing destructive.** User data on `/sdcard` (recovery backups, app folders) is hidden, not deleted; only the SUSFS self‑test marker and KernelSU‑manager folders are removed. The bundled SUSFS CLI is never replaced by a download.

### Compared with other SUSFS modules

Read from their sources on 2026‑12‑29: [susfs4ksu‑module](https://github.com/sidex15/susfs4ksu-module) v1.5.2‑R28 and [BRENE](https://github.com/rrr333nnn333/BRENE) v0.0.79. Both are capable projects; the table shows only where the defaults differ.

| | KriSUSFS | susfs4ksu‑module | BRENE |
|:--|:--|:--|:--|
| Hiding on out of the box | yes, all of the above | mostly opt‑in (cmdline, uname, ROM, loops off) | yes |
| bootconfig / cmdline cleaning | on, only the unlock tells | off | off |
| `uname` across reboots | stable, KMI‑matched | manual strings | new random part every boot |
| Waits during boot | unlock property event (2 s check only without `resetprop -w`), then inotify | several `sleep` waits per stage, a fixed `sleep 15` | `/sdcard` check, then inotify |
| Leaves properties to the attestation module | yes (KRINTEGRITY) | no, always rewrites | no, always rewrites |
| SUSFS CLI | bundled, never downgraded | downloaded at install when online | bundled |

## 📋 Checked on

Only runs that were recorded; nothing is claimed that was not observed.

| Device | Firmware | Root | SUSFS | Date | Result |
| :--- | :--- | :--- | :--- | :---: | :--- |
| OnePlus (ColorOS) | Android 17, GKI android16‑6.12 | KernelSU‑Next 3.4.2 | v2.4.0 (GKI) | 2026‑12‑26 | sus‑path / sus‑map / uname / AVC hiding verified; tested with KernelSU "Umount modules" OFF, modules stayed functional (a record of that run, not a recommendation). Full mount‑**line** hiding needs the device's susfs CLI to expose `add_sus_mount` — on a CLI without it, `cfg_hide_module_mounts` is a safe no‑op and the module mount line stays visible (clearing it is a kernel‑CLI matter, see [CHANGELOG](CHANGELOG.md)). |

A report from another phone is welcome in [Issues](https://github.com/krilikd-factory/KriSUSFS/issues/new/choose).

## 🚀 Install

1. Flash **KriSUSFS‑V3.zip** (or newer) in KernelSU (or a fork), reboot.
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
