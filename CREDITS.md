# KriSUFS — Credits & Attribution

KriSUFS is a **lean packaging** of SUSFS userspace control for KernelSU, in the
KRILIKD house style. It authors no kernel or attestation logic of its own.

| Component | What it is | Author | Source |
|-----------|-----------|--------|--------|
| **SUSFS** | The kernel feature + userspace CLI (`susfs` / `ksu_susfs`) that does the actual hiding. KriSUFS bundles the CLI and drives it. | **simonpunk** | https://gitlab.com/simonpunk/susfs4ksu |
| **KernelSU** | Root solution; `ksud` provides the `feature` and `kernel umount` subsystems KriSUFS toggles. | **tiann** & forks | https://github.com/tiann/KernelSU |
| **BRENE** | Reference SUSFS module whose proven boot-stage logic informed KriSUFS's trimmed scripts. | **rrr333nnn333**, **simonpunk**, **KOWX712** | https://github.com/rrr333nnn333/BRENE |

### SUSFS CLI binary
`tools/susfs` is the SUSFS userspace CLI from the SUSFS project (GPL-2.0),
redistributed unmodified. It is the kernel interface and must match the
device's SUSFS kernel version (the KRILIKD kernel ships that version). KriSUFS
only calls it; it does not patch it.

### Place in the KRILIKD stack
KriSUFS is one module of a coordinated stack and stays in its lane:
- **KriSUFS** — kernel-level hiding (sus paths/mounts, kernel umount, uname,
  SELinux/AVC masking, /sdcard & /data/local/tmp hygiene).
- **KRINTEGRITY** — attestation (keystore/TEE, Play Integrity, property &
  security-patch spoofing). When KRINTEGRITY is installed, KriSUFS **defers all
  property spoofing to it** so the two never fight over the same `resetprop`.
- **KriZygisk** — the zygisk engine.
- **AutoSystemBoost (ASB)** — performance; KriSUFS is kept light to not fight it.
- **KRILIKD kernels** — provide SUSFS + KernelSU themselves.

Packaged by **krilikd**. Packaging, WebUI and branding only; no claim of
authorship over SUSFS or KernelSU.
