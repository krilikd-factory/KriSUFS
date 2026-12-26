# Third-Party Notices — KriSUSFS

KriSUSFS's own code (boot scripts, WebUI, installer, packaging) is free software under the GNU General Public License v3.0 — the full text is in [LICENSE](LICENSE). KriSUSFS authors no kernel or attestation logic of its own; it drives the SUSFS kernel feature through the SUSFS userspace CLI.

> [!NOTE]
> KriSUSFS **bundles** the SUSFS userspace CLI binary inside the release ZIP so the module can drive SUSFS without a separate download. That binary keeps its own original license and is redistributed unmodified. Redistribution must keep this file, [NOTICE](NOTICE) and [CREDITS.md](CREDITS.md) with the package.

## Components

| Component | What it is in KriSUSFS | Upstream | Author | License |
|-----------|-----------------------|----------|--------|---------|
| SUSFS (kernel feature + CLI) | The feature that does the actual hiding; KriSUSFS bundles the CLI (`tools/susfs`) and drives it | [simonpunk/susfs4ksu](https://gitlab.com/simonpunk/susfs4ksu) | simonpunk | GPL-2.0 (CLI) / GPL-3.0-or-later (project) |
| KernelSU | Root solution; `ksud` provides the `feature` and `kernel umount` subsystems KriSUSFS toggles | [tiann/KernelSU](https://github.com/tiann/KernelSU) and forks | tiann & forks | GPL-3.0 |

## About the bundled SUSFS CLI

`tools/susfs` is the SUSFS userspace CLI from the SUSFS project (GPL-2.0), redistributed **unmodified**. It is the kernel interface and must match the device's SUSFS kernel version (the KRILIKD kernels ship a matching version). KriSUSFS only calls it; it does not patch it. On install, KriSUSFS restores the CLI **only when missing**, and upgrades it in place only to gain `add_sus_mount` — it never downgrades a richer manager-provided CLI.

KriSUSFS's own GPL-3.0 scripts invoke this GPL-2.0 executable at runtime as a separate program; the two are an aggregate, each under its own license.

> [!IMPORTANT]
> If we have used your code and not credited you correctly, or have listed the wrong license, please tell us — open an issue or reach out through [SUPPORT.md](.github/SUPPORT.md) and we will fix it promptly. No omission is intentional; we want to credit everyone properly.
