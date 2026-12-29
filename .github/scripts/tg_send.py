#!/usr/bin/env python3
"""Post the KriSUSFS flashable zip to Telegram (a group, a forum topic, or a
private chat). Runs on the GitHub Actions runner, where the network is open — this
is how KriSUSFS publishes to Telegram, since the cloud build sandbox cannot.

With TG_BANNER the post is a picture with the words and the button, and the zip follows it; if the
picture is not accepted, the words go with the zip, so a release is never lost over its picture.
A Telegram error warns but never fails the workflow. Nothing is sent without a token.

usage: tg_send.py <zip> <version>
env:
  TG_TOKEN     bot token (required; from secrets.TELEGRAM_BOT_TOKEN)
  TG_CHAT      @group or numeric chat id (required)
  TG_TOPIC     forum topic id (optional; ignored by private chats)
  TG_BANNER    picture over the post (optional)
  RELEASE_URL  GitHub release page (optional; shown as a button)
  TG_POST      post text, Telegram HTML (optional; default docs/TELEGRAM_POST.html, "{ver}" = version).
               A missing file or one past Telegram's 1024-character caption limit falls back to
               the short built-in caption, so a release is never lost over its text.
"""
import html
import json
import os
import re
import subprocess
import sys
import time


def call(token, method, args):
    """(delivered, why not). Transient failures (empty/garbled body, 5xx, 429, network blip) are retried
    with backoff; a clear client error (4xx other than 429) is final."""
    cmd = ["curl", "-sS", "--max-time", "300", *args, "https://api.telegram.org/bot" + token + "/" + method]
    desc = "error"
    for attempt in range(1, 5):
        resp = {}
        try:
            out = subprocess.run(cmd, capture_output=True, text=True, timeout=360)
            resp = json.loads(out.stdout or "{}")
        except ValueError:
            desc = "unreadable response: " + (out.stdout or out.stderr or "").strip()[:160]
        except Exception as e:  # noqa: BLE001 - network/timeout etc.; never fail the build
            desc = "request error: " + type(e).__name__  # the text of the error holds the command, and the token in it
        else:
            if resp.get("ok"):
                return True, ""
            desc = resp.get("description") or "error"
            code = resp.get("error_code")
            if isinstance(code, int) and 400 <= code < 500 and code != 429:
                break  # permanent (bad chat / forbidden / bad request): do not retry
        if attempt < 4:
            wait = attempt * 3  # 3s, 6s, 9s
            try:
                wait = max(wait, int(resp.get("parameters", {}).get("retry_after", 0)))
            except Exception:  # noqa: BLE001
                pass
            print("TG: attempt %d failed (%s); retry in %ds" % (attempt, desc, wait))
            time.sleep(wait)
    return False, desc


def main():
    if len(sys.argv) < 3:
        print("usage: tg_send.py <zip> <version>")
        return 0
    zippath, ver = sys.argv[1], sys.argv[2]
    token = os.environ.get("TG_TOKEN", "").strip()
    chat = os.environ.get("TG_CHAT", "").strip()
    topic = os.environ.get("TG_TOPIC", "").strip()
    banner = os.environ.get("TG_BANNER", "").strip()
    release_url = os.environ.get("RELEASE_URL", "").strip()

    if not token or not chat:
        print("TG: token or chat missing - nothing sent")
        return 0
    if not os.path.isfile(zippath):
        print("TG: zip not found:", zippath)
        return 0

    caption = (
        "👁 <b>KriSUSFS " + html.escape(ver) + "</b>\n"
        "Управление SUSFS для KernelSU: скрытие root на уровне ядра.\n\n"
        "Прошить в KernelSU → перезагрузить. Нужно ядро с SUSFS."
    )
    post = os.environ.get("TG_POST", "").strip() or "docs/TELEGRAM_POST.html"
    try:
        with open(post, encoding="utf-8") as f:
            text = f.read().strip().replace("{ver}", html.escape(ver))
        visible = html.unescape(re.sub(r"<[^>]+>", "", text))
        if text and len(visible.encode("utf-16-le")) // 2 <= 1024:
            caption = text
        else:
            print("TG: post text empty or over 1024 characters - short caption")
    except OSError:
        print("TG: no post text at", post, "- short caption")
    where = ["--form-string", "chat_id=" + chat]
    if topic:
        where += ["--form-string", "message_thread_id=" + topic]
    words = ["--form-string", "parse_mode=HTML", "--form-string", "caption=" + caption]
    if release_url:
        words += ["--form-string", "reply_markup=" + json.dumps(
            {"inline_keyboard": [[{"text": "🚀 Релиз на GitHub", "url": release_url}]]}, ensure_ascii=False, separators=(",", ":"))]

    if banner and os.path.isfile(banner):
        ok, desc = call(token, "sendPhoto", where + words + ["-F", "photo=@" + banner])
        if ok:
            words = []  # said already, over the zip
        else:
            print("TG: no picture -", desc)

    ok, desc = call(token, "sendDocument", where + words + ["-F", "document=@" + zippath])
    if ok:
        print("TG: delivered to", chat + (" (topic " + topic + ")" if topic else ""))
    else:
        print("TG: not sent -", desc)
    return 0


if __name__ == "__main__":
    sys.exit(main())
