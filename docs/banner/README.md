# Cover, link row and Social preview

## The animated cover, the link row and `banner.png`

`docs/assets/readme-cover.svg` (1672x941, animated) is the picture on top of the README, in the look of
the AutoSystemBoost, KriZygisk and KRILIKD Kernel covers. The eye looks at
four traces of root one after another and each one fades into an empty outline.
`docs/assets/readme-stack-1.svg` to `readme-stack-5.svg` join it from below: the five projects in the
order of the layers, KriSUSFS lit, each tile a link. `/banner.png` is the card cover the root manager loads through `banner=` in `module.prop`
(raw GitHub, `main`): KernelSU Next draws it behind the whole card, so the name stands between the author
line and the switch and the emblem under the switch (`card-zones.txt` holds their boxes). On the owner's
card (405 dp wide, developer lines on) both are clear of the text; without the developer lines, or on a
narrower card with a larger font, they can touch the description or the switch. None of them is part of the module ZIP.

All of it is built by one script of the shared kit in
[AutoSystemBoost](https://github.com/krilikd-factory/AutoSystemBoost/tree/main/docs/assets/brand):

```sh
cd <AutoSystemBoost>/docs/assets/brand
python3 build_marks.py <KriSUSFS> <KRINTEGRITY>          # only after the mark changed: writes webroot/icon.svg of both
python3 build_module_covers.py krisusfs <KriSUSFS>
```

`node <KriZygisk>/docs/banner/preview.js banner.png <dir> docs/banner/card-zones.txt
docs/banner/card-text.json` (one line) draws the card in every shape it takes and lists any overlap;
`card-text.json` holds the words the manager shows on it.

The emblem is `webroot/icon.svg` without its dark tile, copied, never redrawn. The words on the pills
repeat this README: when a feature changes, change it in `COVERS` of the script and build again.
Needs Python with Pillow and fontTools, Node with Playwright (Chromium) and the fonts Inter Display,
DejaVu Sans Mono and Noto Color Emoji.

The stack diagram is shown only on the [organization page](https://github.com/krilikd-factory).

## Social preview

`docs/assets/social-preview.png` (1280x640, under 1 MB) is the picture GitHub shows when a link to
this repository is shared. It is built by the same shared kit:

```sh
cd <AutoSystemBoost>/docs/assets/brand
python3 build_github_social.py krisusfs
cp social/github/krisusfs.png <KriSUSFS checkout>/docs/assets/social-preview.png
```

The words on it repeat this repository's README: change them in `build_github_social.py` when the
README changes. GitHub does not read the file from the repository: upload it by hand in
**Settings → General → Social preview → Edit → Upload an image**.

## Telegram, 4PDA and XDA

`docs/assets/banner-telegram.png` (1600x900) stands over the post of a release in the group's topic
(`TG_BANNER` in `.github/workflows/release.yml`). It and the pictures for the head of a forum post,
1600x640, Russian for 4PDA and English for XDA, are built by `build_social.py` of the same kit:
[`social/krisusfs-4pda.png`](https://github.com/krilikd-factory/AutoSystemBoost/blob/main/docs/assets/brand/social/krisusfs-4pda.png),
[`social/krisusfs-xda.png`](https://github.com/krilikd-factory/AutoSystemBoost/blob/main/docs/assets/brand/social/krisusfs-xda.png).
