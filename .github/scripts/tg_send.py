#!/usr/bin/env python3
"""Post the KriSUSFS flashable zip to Telegram (a group, a forum topic, or a
private chat). Runs on the GitHub Actions runner, where the network is open — this
is how KriSUSFS publishes to Telegram, since the cloud build sandbox cannot.

A Telegram error warns but never fails the workflow. Nothing is sent without a token.

usage: tg_send.py <zip> <version>
env:
  TG_TOKEN     bot token (required; from secrets.TELEGRAM_BOT_TOKEN)
  TG_CHAT      @group or numeric chat id (required)
  TG_TOPIC     forum topic id (optional; ignored by private chats)
  RELEASE_URL  GitHub release page (optional; shown as a button)
"""
import html
import json
import os
import subprocess
import sys

CAP_LIMIT = 1024  # Telegram caption limit (visible characters)


def main():
    if len(sys.argv) < 3:
        print("usage: tg_send.py <zip> <version>")
        return 0
    zippath, ver = sys.argv[1], sys.argv[2]
    token = os.environ.get("TG_TOKEN", "").strip()
    chat = os.environ.get("TG_CHAT", "").strip()
    topic = os.environ.get("TG_TOPIC", "").strip()
    release_url = os.environ.get("RELEASE_URL", "").strip()

    if not token or not chat:
        print("TG: token or chat missing - nothing sent")
        return 0
    if not os.path.isfile(zippath):
        print("TG: zip not found:", zippath)
        return 0

    v = html.escape(ver)
    caption = (
        "👁 <b>KriSUSFS " + v + "</b>\n"
        "Управление SUSFS для KernelSU: скрытие root на уровне ядра.\n\n"
        "Прошить в KernelSU → перезагрузить. Нужно ядро с SUSFS."
    )
    if len(caption) > CAP_LIMIT:
        caption = caption[:CAP_LIMIT - 1] + "\u2026"

    cmd = [
        "curl", "-sS", "--max-time", "300",
        "--form-string", "chat_id=" + chat,
        "--form-string", "parse_mode=HTML",
        "--form-string", "caption=" + caption,
        "-F", "document=@" + zippath,
    ]
    if topic:
        cmd += ["--form-string", "message_thread_id=" + topic]
    if release_url:
        kb = json.dumps(
            {"inline_keyboard": [[{"text": "\U0001F680 \u0420\u0435\u043b\u0438\u0437 \u043d\u0430 GitHub", "url": release_url}]]},
            ensure_ascii=False, separators=(",", ":"),
        )
        cmd += ["--form-string", "reply_markup=" + kb]
    cmd += ["https://api.telegram.org/bot" + token + "/sendDocument"]

    try:
        out = subprocess.run(cmd, capture_output=True, text=True, timeout=360)
    except Exception as e:  # noqa: BLE001 - never fail the build on delivery
        print("TG: request error:", e)
        return 0
    try:
        resp = json.loads(out.stdout or "{}")
    except ValueError:
        print("TG: unreadable response:", (out.stdout or out.stderr or "")[:200])
        return 0
    if resp.get("ok"):
        where = chat + (" (topic " + topic + ")" if topic else "")
        print("TG: delivered to", where)
    else:
        print("TG: not sent -", resp.get("description", "error"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
