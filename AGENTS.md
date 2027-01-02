# KriSUSFS — инструкции для ассистента

KriSUSFS — слой **скрытия mount'ов и следов** стека KRILIKD: аккуратный userspace-модуль
управления SUSFS для KernelSU. Он не пишет своей логики ядра или аттестации — он ведёт
SUSFS через её userspace-CLI. Отвечай владельцу по-русски.

Релизная ветка — `main`; перед работой сверься с `git log origin/main`. Рабочая ветка для
правок — указанная в задании; PR не создавать, пока владелец не попросит.

## Карта репозитория
- `config.sh` — все переключатели (`cfg_*`), с комментариями про посыл «лёгкость↔скрытие».
- `customize.sh` — установщик: восстанавливает/version-gate'ит SUSFS CLI, гасит конкурентов.
- `post-fs-data.sh`, `post-boot.sh`, `boot-completed.sh` — стадии загрузки.
- `utils.sh` — общие функции, в т.ч. `stack_props_owned()` (отдача свойств KRINTEGRITY).
- `diagnostics/` — проверка только на чтение: `vfs_probe.sh` и её последний раздел `list_advice.sh`
  (рекомендации для «Списков»; причины переводятся ключами `r_*` в `webroot/app.js`).
- `tools/susfs` — **чужой** CLI SUSFS (GPL-2.0), встроен без изменений; только вызываем.
- `webroot/` — масонский WebUI «глаз» (15 языков; тёмная и светлая тема, Liquid Glass поверх любой).
- `CREDITS.md`, `NOTICE`, `THIRD_PARTY_NOTICES.md`, `LICENSE` — атрибуция.

## Проверки перед пушем
- Контракт стека: `sh tests/stack_reader.sh`; `krilikd_stack.sh`, `webroot/krilikd_stack.js`,
  `webroot/krilikd_ui.css` и `webroot/krilikd_ui.js` — копии
  эталона из KRILIKD-KERNEL `docs/stack`: правь сначала эталон, потом копии (CI `krilikd-stack.yml`).
- Шелл: `for f in $(git ls-files '*.sh'); do sh -n "$f" || echo "FAIL $f"; done`.
- Кто чем владеет в стеке: `sh tests/stack_owners.sh`.
- WebUI (если есть JS): `node --check webroot/*.js 2>/dev/null`.
- При смене версии: `module.prop` (`version`+`versionCode`), `update.json` и `CHANGELOG.md`
  идут вместе.

## Принципы кода
- **Один владелец на поверхность.** KriSUSFS владеет `uname` и глобальным скрытием
  mount/path/trace; **свойства отдаёт KRINTEGRITY** (`stack_props_owned` — специально
  включает `specter`/`playintegrityfork`, но НЕ `tricky_store`). Никогда не ставь свойство,
  которое ставит владелец.
- **Не ломать то, что скрываешь.** Для mount'ов использовать `add_sus_mount`
  (line-suppression), **никогда** `sus_path` по файлу OEM — это ломает файл и не убирает
  строку. Capability-aware: если CLI не умеет `add_sus_mount` — безопасный no-op.
- **CLI SUSFS не патчить и не понижать.** Восстанавливать только при отсутствии, обновлять
  на месте только ради `add_sus_mount`, не затирая более богатый CLI от менеджера/ядра.
- **uname KMI-консистентен** с `/proc/version`; susfs не может спуфить сам `/proc/version`
  (это дело `CONFIG_LOCALVERSION` ядра) — не выдавать это за возможность модуля.
- **Лёгкость:** event-driven inotify, без polling; идемпотентные boot-скрипты.
- При правке функции обновляй спутников: README (EN/RU), тексты WebUI (RU/EN), CHANGELOG.
- Никогда не добавляй в репозиторий серийники, IMEI, данные аккаунтов, идентификаторы сети
  или логи устройства.

## Авторство: один контрибьютор — krilikd
- Каждый коммит — от `krilikd <240499721+krilikd@users.noreply.github.com>`, и автор, и
  коммиттер: `git -c user.name=krilikd -c user.email=240499721+krilikd@users.noreply.github.com commit …`.
- Никаких строк `Co-Authored-By`, `Claude-Session`, `Signed-off-by` от других; никаких
  упоминаний ассистента и идентификаторов моделей в коммитах, коде, PR и документации.
- PR ботов (dependabot и др.) не сливать кнопкой — переносить изменение своим коммитом krilikd.
- Force-push — только по отдельной просьбе владельца.
