#!/usr/bin/env bash
# Build a flashable KriSUSFS zip from the repo root (the root IS the module).
# Usage: scripts/build-zip.sh [output.zip]
set -eu
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
VER="$(sed -n 's/^version=//p' module.prop | head -1)"
OUT="${1:-KriSUSFS-${VER}.zip}"
OUT="$(cd "$(dirname "$OUT")" 2>/dev/null && pwd)/$(basename "$OUT")" || OUT="$ROOT/$OUT"

[ -f META-INF/com/google/android/update-binary ] || { echo "! missing update-binary" >&2; exit 1; }
[ -f module.prop ] || { echo "! missing module.prop" >&2; exit 1; }
[ -f tools/susfs ] || { echo "! missing tools/susfs" >&2; exit 1; }

rm -f "$OUT"
zip -r9 -X "$OUT" . \
  -x '.git/*' '.github/*' 'scripts/*' 'docs/*' 'tests/*' 'diagnostics/krilikd_ab.sh' '*.zip' 'update.json' \
     'README.md' 'README.ru.md' 'CHANGELOG.md' 'AGENTS.md' '.gitignore' '.gitattributes' 'banner.png' >/dev/null

echo "Built: $OUT"
echo "Size:  $(du -h "$OUT" | cut -f1)"
unzip -l "$OUT" | awk 'NR<=3 || /module.prop|update-binary|customize.sh|tools\/susfs|webroot\/index.html/'
