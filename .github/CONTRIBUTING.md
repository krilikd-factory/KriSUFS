# 🛠️ Contributing · Как прислать правку

[🇬🇧 English](#-english) · [🇷🇺 Русский](#-русский)

## 🇬🇧 English

**Before you start.** For anything larger than a typo, open an
[issue](https://github.com/krilikd-factory/KriSUSFS/issues/new/choose) or write in the
[Offers topic](https://t.me/KRILIKD/51) first. Bugs follow [SUPPORT.md](SUPPORT.md).

**A pull request.**

- One topic per pull request; target `main`.
- Describe what changes for the user and how you checked it on a phone (model, firmware, root
  manager, kernel / SUSFS version), or say that it was not run on a phone.
- KriSUSFS changes only what it can prove: check that a command/feature exists before using it,
  fall back or no-op when it does not (e.g. `add_sus_mount` is capability-gated), and never
  `sus_path` an OEM file to hide a mount — that breaks the file and leaves the line. Report
  *unknown* instead of guessing.
- Keep one owner per surface: KriSUSFS owns `uname` and global mount/path/trace hiding, and
  **defers all property spoofing to KRINTEGRITY** when a property owner is present. Do not add a
  second writer of a property.
- Do not patch or downgrade the bundled SUSFS CLI; restore it only when missing, upgrade in place
  only to gain `add_sus_mount`.
- When you change a feature, update its counterparts: the English and Russian READMEs, the WebUI
  texts (RU, EN) and `CHANGELOG.md`. A version bump touches `module.prop`, `update.json` and
  `CHANGELOG.md` together.
- Never add serial numbers, IMEI, account data, network identifiers or device logs to the repository.
- Attribution: every commit is authored **and** committed as `krilikd`; no `Co-Authored-By`,
  `Signed-off-by` or tool/model names anywhere. Bot pull requests are not merged with the button.

**Checks.** `for f in $(git ls-files '*.sh'); do sh -n "$f" || echo "FAIL $f"; done`

**Language.** Code, comments and commit messages in English; user texts in English and Russian.

**License.** Contributions are accepted under the project's license, GPL-3.0 ([LICENSE](../LICENSE)).
The bundled SUSFS CLI keeps its own GPL-2.0 license — see [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md).

## 🇷🇺 Русский

**Прежде чем начать.** Для всего, что больше опечатки, сначала откройте
[задачу](https://github.com/krilikd-factory/KriSUSFS/issues/new/choose) или напишите в тему
[Offers/Предложения](https://t.me/KRILIKD/51). Ошибки — по [SUPPORT.md](SUPPORT.md).

**Pull request.**

- Одна тема на один pull request, в ветку `main`.
- Опишите, что меняется для пользователя и как проверено на телефоне (модель, прошивка,
  root-менеджер, версия ядра / SUSFS), или что на телефоне не запускалось.
- KriSUSFS меняет только то, что может доказать: проверяйте наличие команды/функции перед
  использованием, падайте в no-op, когда её нет (`add_sus_mount` — capability-gated), и никогда
  не прячьте mount через `sus_path` по файлу OEM — это ломает файл и оставляет строку.
- Один владелец на поверхность: KriSUSFS владеет `uname` и глобальным скрытием mount/path/trace и
  **отдаёт все свойства KRINTEGRITY**, когда владелец свойств присутствует.
- CLI SUSFS не патчить и не понижать: восстанавливать только при отсутствии, обновлять на месте
  только ради `add_sus_mount`.
- Меняя функцию, обновляйте спутников: README (EN/RU), тексты WebUI (RU/EN), `CHANGELOG.md`.
  Смена версии трогает `module.prop`, `update.json` и `CHANGELOG.md` вместе.
- Никогда не добавляйте серийники, IMEI, данные аккаунтов, идентификаторы сети или логи.
- Авторство: каждый коммит — и автор, и коммиттер `krilikd`; без `Co-Authored-By`,
  `Signed-off-by` и имён инструментов/моделей. PR ботов не сливаются кнопкой.

**Лицензия.** Вклад принимается под GPL-3.0 ([LICENSE](../LICENSE)).
