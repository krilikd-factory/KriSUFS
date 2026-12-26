#!/usr/bin/env python3
"""Puts the KriSUFS mark into the banner: the artwork of webroot/icon.svg, as drawn, without the
icon's dark square tile, between the "mark:begin" and "mark:end" comments of
docs/assets/readme-banner.svg. Run it after the icon changes, then render.sh.

The mark is not redrawn here. Only three things differ from the icon file: the square background
and its two faint lines are left out, every id gets the prefix "mk-" (the banner has its own
#gold and #soft), and the iris is wrapped in <g class="iris">, the banner's glancing eye.

usage: python3 docs/banner/embed_mark.py        (from anywhere; needs only the standard library)
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
ICON = ROOT / "webroot" / "icon.svg"
BANNER = ROOT / "docs" / "assets" / "readme-banner.svg"
PREFIX = "mk-"
INDENT = "      "


def sub_once(pattern, repl, text, what):
    text, n = re.subn(pattern, repl, text, count=1, flags=re.S)
    if n != 1:
        sys.exit(f"embed_mark: {what} not found in {ICON}")
    return text


def mark():
    src = ICON.read_text(encoding="utf-8")
    body = src[src.index("<defs>"):src.rindex("</svg>")]
    body = sub_once(r'\s*<rect width="256" height="256" fill="url\(#bg\)"/>', "", body, "the square background")
    body = sub_once(r'\s*<radialGradient id="bg".*?</radialGradient>', "", body, "the background gradient")
    body = sub_once(r'\s*<g stroke="#1fe6ab" stroke-opacity=".14"[^>]*>.*?</g>', "", body, "the background lines")
    # the iris, the pupil and the glint: the last three circles of the eye group
    body = sub_once(r'(\n[ \t]*)((?:<circle [^>]*/>\s*){3})(</g>)',
                    lambda m: f'{m.group(1)}<g class="iris">{m.group(1)}  '
                              + re.sub(r"\n[ \t]*(?=<circle)", m.group(1) + "  ", m.group(2).rstrip())
                              + f'{m.group(1)}</g>{m.group(1)[:-2]}{m.group(3)}',
                    body, "the eye")
    body = re.sub(r'id="([^"]+)"', lambda m: f'id="{PREFIX}{m.group(1)}"', body)
    body = re.sub(r"url\(#([^)]+)\)", lambda m: f"url(#{PREFIX}{m.group(1)})", body)
    lines = [ln.rstrip() for ln in body.strip().splitlines()]
    return "\n".join((INDENT + ln[2:] if ln.startswith("  ") else INDENT + ln) if ln else "" for ln in lines)


def main():
    banner = BANNER.read_text(encoding="utf-8")
    m = re.search(r"(<!-- mark:begin[^>]*-->\n)(.*?)([ \t]*<!-- mark:end -->)", banner, re.S)
    if not m:
        sys.exit(f"embed_mark: no mark:begin / mark:end comments in {BANNER}")
    new = banner[:m.start(2)] + mark() + "\n" + banner[m.start(3):]
    if new != banner:
        BANNER.write_text(new, encoding="utf-8")
    print(("updated " if new != banner else "unchanged ") + str(BANNER.relative_to(ROOT)))


if __name__ == "__main__":
    main()
