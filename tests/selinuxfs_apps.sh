#!/bin/sh
# Stock Android gives an app only getattr on /sys/fs/selinux/*. A rule of ours that let apps open it
# without the map permission made Netflix crash on start, so none may come back, and the probe has to
# name a module that ships one.
set -eu
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
T="$(mktemp -d)"
trap 'rm -rf "$T"' EXIT
fail() { echo "FAIL selinuxfs apps: $*"; exit 1; }

grep -v '^#' "$ROOT/sepolicy.rule" | grep -q selinuxfs && fail "sepolicy.rule touches selinuxfs"

mkdir -p "$T/bin" "$T/m/bad" "$T/m/off" "$T/m/krisusfs"
printf '#!/bin/sh\necho 0\n' > "$T/bin/id"; chmod +x "$T/bin/id"      # the probe asks for root
echo 'allow untrusted_app selinuxfs file { read open getattr }' > "$T/m/bad/sepolicy.rule"
cp "$T/m/bad/sepolicy.rule" "$T/m/off/"; : > "$T/m/off/disable"
cp "$ROOT/sepolicy.rule" "$T/m/krisusfs/"
for s in dash bash mksh; do
	command -v "$s" >/dev/null 2>&1 || continue
	PATH="$T/bin:$PATH" KL_MODULES="$T/m" KL_PROGRESS="$T/p" "$s" "$ROOT/diagnostics/vfs_probe.sh" > "$T/out" 2>/dev/null ||
		fail "$s: the probe failed"
	grep -q '! \[bad\]' "$T/out" || fail "$s: the probe missed the rule"
	grep -q '\[off\]\|\[krisusfs\]' "$T/out" && fail "$s: a clean or disabled module is named"
	[ "$(cat "$T/p")" = "7 100" ] || fail "$s: progress ended at $(cat "$T/p")"
done
echo "PASS selinuxfs apps"
