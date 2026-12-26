# KriSUSFS — Credits & Attribution

KriSUSFS is a **lean packaging** of SUSFS userspace control for KernelSU, in the
KRILIKD house style. It authors no kernel or attestation logic of its own.

| Component | What it is | Author | Source |
|-----------|-----------|--------|--------|
| **SUSFS** | The kernel feature + userspace CLI (`susfs` / `ksu_susfs`) that does the actual hiding. KriSUSFS bundles the CLI and drives it. | **simonpunk** | https://gitlab.com/simonpunk/susfs4ksu |
| **KernelSU** | Root solution; `ksud` provides the `feature` and `kernel umount` subsystems KriSUSFS toggles. | **tiann** & forks | https://github.com/tiann/KernelSU |

### SUSFS CLI binary
`tools/susfs` is the SUSFS userspace CLI from the SUSFS project (GPL-2.0),
redistributed unmodified. It is the kernel interface and must match the
device's SUSFS kernel version (the KRILIKD kernel ships that version). KriSUSFS
only calls it; it does not patch it.

### Place in the KRILIKD stack
KriSUSFS is one module of a coordinated stack and stays in its lane:
- **KriSUSFS** — kernel-level hiding (sus paths/mounts, kernel umount, uname,
  SELinux/AVC masking, /sdcard & /data/local/tmp hygiene).
- **KRINTEGRITY** — attestation (keystore/TEE, Play Integrity, property &
  security-patch spoofing). When KRINTEGRITY is installed, KriSUSFS **defers all
  property spoofing to it** so the two never fight over the same `resetprop`.
- **KriZygisk** — the zygisk engine.
- **AutoSystemBoost (ASB)** — performance; KriSUSFS is kept light to not fight it.
- **KRILIKD kernels** — provide SUSFS + KernelSU themselves.

Packaged by **krilikd**. Packaging, WebUI and branding only; no claim of
authorship over SUSFS or KernelSU.
