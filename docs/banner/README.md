# Banner, link row and Social preview

## Module banner

`banner.png` (1024x400) is the card cover the root manager loads through `banner=` in
`module.prop` (raw GitHub, `main`), and the picture on top of the README. It is a still of
`docs/assets/readme-banner.svg`, the animated source.

```sh
sh docs/banner/render.sh
```

| File | What it does |
|:---|:---|
| `embed_mark.py` | puts the artwork of `webroot/icon.svg`, without its square background, into the middle of the ring; the mark is never redrawn by hand |
| `render.js` | takes the still with Chromium (Node with `playwright`) |
| `render.sh` | runs both, then writes `banner.png` with a 192-colour palette (Python with Pillow) |

Run it after `webroot/icon.svg` or the banner SVG changes. `docs/` and `banner.png` are not part
of the module ZIP.

## Link row in the README

`docs/assets/readme-stack-1.svg` to `readme-stack-5.svg` are the five projects in the order of
the layers, KriSUFS lit. The shared generator lives in
[AutoSystemBoost](https://github.com/krilikd-factory/AutoSystemBoost/tree/main/docs/assets/brand);
in a checkout of that repository:

```sh
cd docs/assets/brand
python3 build_covers.py --row krisufs <KriSUFS checkout>/docs/assets
```

The stack diagram is shown only on the [organization page](https://github.com/krilikd-factory).

## Social preview

`docs/assets/social-preview.png` (1280x640, under 1 MB) is the picture GitHub shows when a link to
this repository is shared. It is built by the same shared kit:

```sh
cd docs/assets/brand
python3 build_github_social.py krisufs
cp social/github/krisufs.png <KriSUFS checkout>/docs/assets/social-preview.png
```

The words on it repeat this repository's README: change them in `build_github_social.py` when the
README changes. GitHub does not read the file from the repository: upload it by hand in
**Settings → General → Social preview → Edit → Upload an image**.
