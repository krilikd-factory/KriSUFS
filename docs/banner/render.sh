#!/bin/sh
# Rebuilds /banner.png (the module card cover, 1024x400) from docs/assets/readme-banner.svg:
# the mark is taken again from webroot/icon.svg, then a Chromium still, then a 192-colour palette
# without metadata (PIL). The mark's gradients band in a palette picked from the whole picture
# (it is mostly dark background), so the mark is counted six more times when the palette is picked.
# usage: sh docs/banner/render.sh
set -eu
HERE=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd); ROOT="$HERE/../.."; OUT="$ROOT/banner.png"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
python3 "$HERE/embed_mark.py"
node "$HERE/render.js" "$ROOT/docs/assets/readme-banner.svg" "$T/rgb.png"
python3 -I - "$T/rgb.png" "$OUT" <<'PY'
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert("RGB")
assert im.size == (1024, 400), im.size
mark = im.crop((125, 120, 285, 280))            # the mark in its ring: centre 205,200
sheet = Image.new("RGB", (1024, 560))
sheet.paste(im, (0, 0))
for i in range(6):
    sheet.paste(mark, (i * 160, 400))
q = sheet.quantize(colors=192, method=Image.Quantize.MEDIANCUT, kmeans=2).crop((0, 0, 1024, 400))
q.save(sys.argv[2], optimize=True)
PY
ls -l "$OUT"
