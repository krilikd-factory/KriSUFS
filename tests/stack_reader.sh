#!/bin/sh
# krilikd_stack.sh (the shared reader, KRILIKD-KERNEL docs/stack/STACK.md) is what the WebUI card
# shows. Its owners must be the ones utils.sh really yields to, for every mix of neighbours.
#   sh tests/stack_reader.sh
set -eu
ROOT="$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)"
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
fail() { echo "FAIL stack reader: $*" >&2; exit 1; }
M="$T/modules"
. "$ROOT/utils.sh"
MODULES_DIR="$M"

n=0
for ki in absent on off; do for kz in absent on off; do for asb in absent on off; do
  rm -rf "$M"; mkdir -p "$M/krisusfs"; echo id=krisusfs > "$M/krisusfs/module.prop"
  for m in "krintegrity $ki" "krizygisk $kz" "AutoSystemBoost $asb"; do
    id=${m% *}; [ "${m#* }" = absent ] && continue
    mkdir -p "$M/$id"; printf 'id=%s\n' "$id" > "$M/$id/module.prop"
    [ "$id" = krizygisk ] && echo managedFeatures=kernel_umount >> "$M/$id/module.prop"
    [ "${m#* }" = off ] && : > "$M/$id/disable"
  done
  props=krisusfs; if stack_props_owned; then props=krintegrity; fi
  um=$(feature_owner kernel_umount) || um=krisusfs
  ph=krisusfs; if asb_enabled; then ph=asb; fi
  got=$(KS_ADB="$T" KS_SYS="$T/sys" sh "$ROOT/krilikd_stack.sh")
  for want in "owner.props=$props" "owner.unmount=$um" "owner.phantom_limit=$ph" krisusfs.state=enabled; do
    printf '%s\n' "$got" | grep -qxF "$want" || fail "krintegrity $ki, krizygisk $kz, asb $asb: no $want in
$got"
  done
  n=$((n + 1))
done; done; done
echo "PASS stack reader: owners match the boot scripts in $n mixes of neighbours"
