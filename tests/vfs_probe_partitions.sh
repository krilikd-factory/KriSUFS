#!/bin/sh
# VFS probe must attribute ColorOS OEM-partition findings to their actual module.
set -eu
ROOT=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
P="$ROOT/diagnostics/vfs_probe.sh"
fail() { echo "FAIL: $*" >&2; exit 1; }

[ -f "$P" ] || fail "missing vfs_probe.sh"
grep -F 'my_product my_stock my_region my_carrier my_company my_engineering' "$P" >/dev/null \
  || fail "primary ColorOS partition row is missing"
grep -F 'my_heytap my_manifest' "$P" >/dev/null \
  || fail "secondary ColorOS partition row is missing"
grep -F 'Honeypot findings under /my_product cannot be attributed' "$P" >/dev/null \
  || fail "the OEM-index regression note is missing"
grep -F "не является автоматически ошибкой KriSUSFS" "$P" >/dev/null \
  || fail "third-party warning attribution is unclear"

# This change is diagnostic-only: it must not start mounting, unmounting or kstat writes.
if sed 's/^[[:space:]]*#.*//' "$P" | grep -E '(^|[[:space:]])(umount|add_sus_mount|add_sus_kstat|update_sus_kstat)([[:space:]]|$)' >/dev/null; then
  fail "vfs probe acquired a mount/kstat write operation"
fi

echo "vfs_probe_partitions: OK"
