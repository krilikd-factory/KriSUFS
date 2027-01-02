#!/bin/sh
# What the WebUI marks "at once" is really applied at once: every key of LIVE in app.js goes through
# apply_live in both directions, every other switch is refused (it waits for a reboot), and the
# kernel umount of another module is never touched.
#   sh tests/apply_live.sh
set -eu
ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
fail() { echo "FAIL apply live: $*" >&2; exit 1; }
printf '#!/bin/sh\necho "susfs $*" >>"%s/calls"\nexit "${RC:-0}"\n' "$T" >"$T/susfs"
printf '#!/bin/sh\necho "ksud $*" >>"%s/calls"\nexit "${RC:-0}"\n' "$T" >"$T/ksud"
chmod +x "$T/susfs" "$T/ksud"
. "$ROOT/utils.sh"
SUSFS="$T/susfs"; KSUD="$T/ksud"; MODULES_DIR="$T/modules"; mkdir -p "$MODULES_DIR/krizygisk"

live=$(sed -n 's/^  var LIVE = \[\(.*\)\];$/\1/p' "$ROOT/webroot/app.js" | tr -d '",')
[ -n "$live" ] || fail "no LIVE list in app.js"
n=0
for k in $live; do for v in 1 0; do
	: >"$T/calls"; apply_live "$k" "$v" || fail "$k $v is marked live and was refused"
	grep -qE " $v\$" "$T/calls" || fail "$k $v: $(cat "$T/calls")"
	RC=1; export RC; if apply_live "$k" "$v"; then fail "$k $v: a refusal of the kernel reads as applied"; fi; unset RC
	n=$((n + 1))
done; done
: >"$T/calls"
for k in $(sed -n 's/^\(cfg_[a-z_]*\)=.*/\1/p' "$ROOT/config.sh"); do
	case " $live " in *" $k "*) continue ;; esac
	if apply_live "$k" 1; then fail "$k is marked as waiting for a reboot and was applied"; fi
done
[ ! -s "$T/calls" ] || fail "a refused key reached the kernel: $(cat "$T/calls")"

echo managedFeatures=kernel_umount >"$MODULES_DIR/krizygisk/module.prop"
if apply_live cfg_kernel_umount 0; then fail "kernel_umount of KriZygisk was changed"; fi
[ ! -s "$T/calls" ] || fail "kernel_umount of KriZygisk: $(cat "$T/calls")"
echo "PASS apply live: $n changes applied, the rest waits for a reboot"
