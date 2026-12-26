# 🔒 Security policy · Безопасность

[🇬🇧 English](#-english) · [🇷🇺 Русский](#-русский)

## 🇬🇧 English

KriSUSFS runs as root on the phone and drives the SUSFS kernel feature that hides mounts, paths
and kernel traces. A flaw that lets an app, a file, a module or a setting reach root or another
app's data through KriSUSFS (its data directory `/data/adb/krisusfs`, its WebUI, the bundled SUSFS
CLI), that makes a hidden path or mount reappear to an untrusted app in a way KriSUSFS caused, or
that leaks private data from the phone, is a vulnerability.

**How to report.** Privately, on this repository's **Security** tab → **Report a vulnerability**
([direct link](https://github.com/krilikd-factory/KriSUSFS/security/advisories/new)). Only the
maintainer sees the report. Describe what can be done, on which KriSUSFS version, kernel / SUSFS
version, root manager and phone, and the steps to reproduce it.

- Do not open a public issue and do not post details in the Telegram group.
- Do not attach logs or reports to the advisory unless they are needed; if they are, send them to
  [@KRILIKD_AI](https://t.me/KRILIKD_AI) privately and give the log number in the report.
- If the **Report a vulnerability** button is missing, open a public issue titled
  "Security contact request" **without any details**; the maintainer will answer with a private
  way to talk.

**Note on scope.** The SUSFS kernel feature and the bundled SUSFS CLI are upstream
([susfs4ksu](https://gitlab.com/simonpunk/susfs4ksu)); a flaw inside the CLI or the kernel feature
itself is best reported upstream too, but tell us so we can coordinate and ship a mitigation.

**Supported versions.** The latest release and the current test build. Older releases are not
patched.

The other KRILIKD projects have their own Security tabs:
[KRILIKD Kernel](https://github.com/krilikd-factory/KRILIKD-KERNEL/security) ·
[KriZygisk](https://github.com/krilikd-factory/KriZygisk/security) ·
[KRINTEGRITY](https://github.com/krilikd-factory/KRINTEGRITY/security) ·
[AutoSystemBoost](https://github.com/krilikd-factory/AutoSystemBoost/security).

## 🇷🇺 Русский

KriSUSFS работает на телефоне с правами root и ведёт функцию ядра SUSFS, которая прячет mount'ы,
пути и следы ядра. Уязвимость — это ошибка, через которую приложение, файл, модуль или настройка
получает root или доступ к чужим данным через KriSUSFS (его папку `/data/adb/krisusfs`, WebUI,
встроенный CLI SUSFS), через которую скрытый путь или mount снова становится виден недоверенному
приложению по вине KriSUSFS, или через которую утекают личные данные с телефона.

**Как сообщить.** Приватно: вкладка **Security** этого репозитория → **Report a vulnerability**
([прямая ссылка](https://github.com/krilikd-factory/KriSUSFS/security/advisories/new)). Отчёт видит
только разработчик. Опишите, что можно сделать, на какой версии KriSUSFS, ядра / SUSFS,
root-менеджере и телефоне, и шаги для повторения.

- Не открывайте публичную задачу и не пишите подробности в группе Telegram.
- Логи и отчёты прикладывайте, только если без них никак; тогда отправьте их боту
  [@KRILIKD_AI](https://t.me/KRILIKD_AI) в личку и укажите в отчёте номер лога.
- Если кнопки **Report a vulnerability** нет, откройте публичную задачу с заголовком
  «Security contact request» **без подробностей** — разработчик ответит и предложит приватный канал.

**О границах.** Сама функция ядра SUSFS и встроенный CLI — upstream
([susfs4ksu](https://gitlab.com/simonpunk/susfs4ksu)); ошибку внутри CLI или функции ядра лучше
сообщать и туда, но напишите и нам, чтобы скоординировать и выпустить смягчение.

**Поддерживаемые версии.** Последний релиз и текущая тестовая сборка; старые релизы не правятся.
