<p align="center">
  <a href="README.md"><img src="https://img.shields.io/badge/🇬🇧%20English-1f2937?style=flat-square" alt="English"></a>
  <a href="README.ru.md"><img src="https://img.shields.io/badge/🇷🇺%20Русский-16a34a?style=flat-square" alt="Русский"></a>
</p>

<p align="center">
  <img src="docs/assets/readme-cover.svg" alt="KriSUSFS — SUSFS root hiding for KernelSU, the all-seeing ward. One system with KRILIKD Kernel, KriZygisk, KRINTEGRITY and AutoSystemBoost" width="100%" align="top"><br><a href="https://github.com/krilikd-factory/KRILIKD-KERNEL"><img src="docs/assets/readme-stack-1.svg" alt="KRILIKD Kernel" width="20%" align="top"></a><a href="https://github.com/krilikd-factory/KriSUSFS"><img src="docs/assets/readme-stack-2.svg" alt="KriSUSFS" width="20%" align="top"></a><a href="https://github.com/krilikd-factory/KriZygisk"><img src="docs/assets/readme-stack-3.svg" alt="KriZygisk" width="20%" align="top"></a><a href="https://github.com/krilikd-factory/KRINTEGRITY"><img src="docs/assets/readme-stack-4.svg" alt="KRINTEGRITY" width="20%" align="top"></a><a href="https://github.com/krilikd-factory/AutoSystemBoost"><img src="docs/assets/readme-stack-5.svg" alt="AutoSystemBoost" width="20%" align="top"></a>
</p>

<p align="center"><strong>👁 KriSUSFS — Всевидящий страж.</strong></p>
<p align="center">Лёгкое скрытие root через SUSFS для KernelSU: только то, что действительно работает, под масонским WebUI. Часть стека KRILIKD.</p>

<p align="center">
  <img src="https://img.shields.io/badge/BASE-SUSFS_·_KernelSU-16a34a?style=for-the-badge" alt="Built on SUSFS + KernelSU">
  <img src="https://img.shields.io/badge/POSTURE-SURGICAL_SUSFS-0f766e?style=for-the-badge" alt="Lightest hiding posture">
  <img src="https://img.shields.io/badge/WEBUI-15_LANGUAGES_·_AMOLED_%2F_GLASS-f59e0b?style=for-the-badge" alt="WebUI">
  <img src="https://img.shields.io/badge/LICENSE-GPL--3.0-334155?style=for-the-badge" alt="GPL-3.0">
</p>

<p align="center">
  <a href="https://github.com/krilikd-factory/KriSUSFS/releases/latest"><img src="https://img.shields.io/github/v/release/krilikd-factory/KriSUSFS?style=for-the-badge&logo=github&label=Release&color=16a34a" alt="Latest release"></a>
  <a href="https://github.com/krilikd-factory/KriSUSFS/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/krilikd-factory/KriSUSFS/ci.yml?branch=main&style=for-the-badge&logo=github&label=CI" alt="CI"></a>
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/📝_Changelog-334155?style=for-the-badge" alt="Changelog"></a>
  <a href="https://t.me/KRILIKD"><img src="https://img.shields.io/badge/Telegram-229ED9?style=for-the-badge&logo=telegram&logoColor=white" alt="Telegram"></a>
  <a href="#-поддержать-проект"><img src="https://img.shields.io/badge/Support%20KriSUSFS-DB2777?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Support KriSUSFS development"></a>
</p>

---

## 🧩 Один стек, одна экосистема

KriSUSFS отвечает в стеке KRILIKD за **скрытие монтирований и следов**. Пять проектов собраны как одна система: у каждой поверхности один владелец, и два модуля никогда не пишут одно и то же свойство, монтирование или узел.

| Проект | Роль в стеке |
|:---|:---|
| [⚛️ KRILIKD‑KERNEL](https://github.com/krilikd-factory/KRILIKD-KERNEL) | Ядро GKI: KernelSU‑Next + SUSFS + NoMount, exec gate, телеметрия capabilities. **Содержит ядро SUSFS и CLI, которыми управляет KriSUSFS.** |
| **👁 KriSUSFS** *(этот репозиторий)* | **Владеет `uname` и глобальным скрытием монтирований, путей и следов SUSFS.** |
| [🧬 KriZygisk](https://github.com/krilikd-factory/KriZygisk) | Единственный движок Zygisk; отсоединение OEM‑bind для отдельных приложений. |
| [🔑 KRINTEGRITY](https://github.com/krilikd-factory/KRINTEGRITY) | Аттестация: Play Integrity, keystore/TEE, **владеет свойствами**. |
| [🛸 AutoSystemBoost](https://github.com/krilikd-factory/AutoSystemBoost) | Политика производительности, питания и сети. |

> **Каждый в своей полосе.** KriSUSFS скрывает на уровне ядра, KRINTEGRITY занимается аттестацией. Если KRINTEGRITY (или другой владелец свойств) установлен, KriSUSFS **отдаёт ему весь спуф свойств** и никогда не ставит свойство повторно, см. `stack_props_owned()` в `utils.sh`. Так же с переключателем kernel umount: он остаётся у модуля, который объявил его в `managedFeatures` (так делает KriZygisk), а лимит фантомных процессов остаётся у AutoSystemBoost. WebUI об этом сообщает.

## ⚡ Что такое KriSUSFS?

**Минимальный и чистый** модуль управления SUSFS. Та же работа, что у больших менеджеров SUSFS, но только с теми переключателями, которые реально влияют на результат. Три принципа:

- 🧼 **Максимальная гигиена.** Убирает маркер `..5.u.S` и папки менеджеров KernelSU с `/sdcard`, скрывает `/data/local/tmp`, лишние папки в `/sdcard/Android` и сокет adb. Скрипты идемпотентны, логи свежие на каждой загрузке, удаление чистое.
- 🪶 **Лёгкость для системы.** Без циклов опроса: inotify по событиям и разовая настройка. Скрытие точечное, через SUSFS; на какие приложения оно действует, задаётся для каждого в root-менеджере: [кому нужно «Размонтировать модули»](#umount-modules).
- 🧩 **Часть стека KRILIKD.** Дополняет ядра KRILIKD, KriZygisk, KRINTEGRITY и AutoSystemBoost. При установке отключает конкурирующие модули SUSFS.

## 🎛️ WebUI

<p align="center"><img src="docs/assets/webui-ru.jpg" alt="WebUI KriSUSFS: Статус, Защита, Тонкая настройка и Списки, демонстрационные данные" width="100%"></p>

Всевидящее око в фирменном стиле (изумруд + AMOLED): тёмная и светлая темы, каждая и в варианте Liquid Glass, 15 языков, живой статус SUSFS и сгруппированные переключатели, настоящая иконка модуля слева сверху. Вкладка **«Проверка»** запускает на устройстве проверку VFS только на чтение и позволяет скопировать отчёт или сохранить его в `Download`. Помимо стандартных разделов проверяются OEM-разделы ColorOS/OxygenOS (`my_product` и другие); предупреждение привязывается к модулю-владельцу находки, а не автоматически к KriSUSFS. Ещё она перечисляет живые маунты, сделанные root, с владельцем (AutoSystemBoost, модуль, KriSUSFS): так виден бинд, файл которого лежит вне папок модулей; много маунтов одного владельца — одна строка со счётом. Оверлей другого модуля, который видят приложения, помечен `?`: решать вам, это не сбой KriSUSFS, и совет называет цену. Файлы, подменённые без маунта, в этот список не попадают. Заканчивается проверка **рекомендациями для этого телефона**: какую строку внести на «Списки», в какое поле и почему, или какой переключатель выключен; отдельно названы лишние строки в списках (повторы, пропавшие пути, не то поле). Кнопка ставит строку в её поле, но записывается она только по «Сохранить списки». Если вносить нечего, так и сказано, и видно, что уже скрыто. Комментарии (`#`) в списках сохраняются, а несохранённые строки переживают обновление данных и смену языка. Возле каждой настройки стоит метка: сработает сразу или после перезагрузки. Открывать WebUI *не обязательно*: настройки по умолчанию работают сразу после установки.

## 🛡️ Что он делает (по умолчанию)

| Область | Что покрыто |
|------|---------|
| Монтирования | kernel umount монтирований модулей · скрытие sus‑монтирований из списков маунтов у всех процессов без root · подавление строк собственных bind‑монтирований стека через `add_sus_mount` (если CLI это умеет) |
| Пути | sus‑path / sus‑path‑loop · `/data/adb` · `/data/local/tmp` (при загрузке, затем новые записи через inotify), владелец, права и inode как у стоковой папки · нестандартные папки `/sdcard/Android` · сокет adb |
| Карты памяти | автоматический `sus_map` для zygisk `.so` стека, чтобы их не видели сканеры `/proc/self/maps` · `sus_map` настоящих idmap фреймворковых RRO (`cfg_hide_overlay_idmap`, вкл.), чтобы Native Detector не писал «Found Injection» · `sus_map` собственных dex/oat/vdex/art стека (`cfg_hide_dex_maps`, выкл.; защитная мера, нужен `add_sus_map`) |
| Ядро | `su_compat` · `selinux_hide` · спуф AVC‑лога (родной `avc_spoof` + запасной вариант susfs) · спуф uname (согласован с KMI, кешируется) |
| Параметры загрузки | `/proc/bootconfig` (GKI) или `/proc/cmdline` без признаков разблокировки: `verifiedbootstate` → green, `vbmeta.device_state` → locked, `warranty_bit`, `flash.locked`, строки `verifiedbooterror` убраны. Остальные байты не меняются; на заблокированном телефоне ничего не ставится (`cfg_spoof_cmdline`) |
| Остатки | другие root‑утилиты в `/data` (Stryker, NoActive, Freezer, MIO…) · папки кастомного рекавери на `/sdcard` (TWRP, OrangeFox, PBRP: скрыты, не удаляются) · `/system/addon.d` и init‑скрипты lineage/crdroid · `/proc/fs/{ext4,jbd2,f2fs}/loopN` образа модулей (loop‑устройства APEX остаются видимыми) |
| Процессы | запущенный root-менеджер или root-утилита не отвечает на `getpriority()`, когда другое приложение спрашивает про его UID: приложение, которое не видит пакет, не находит и его живой UID (`cfg_hide_tool_uids`, вкл.; встроенный список root-менеджеров и утилит плюс приложения, которые HMA‑OSS сам счёл root-утилитами, плюс `custom_uid_filter.txt`). Лаунчер и медиа отвечают как на стоковом телефоне. Фильтр для всех приложений (`cfg_uid_filter`) остаётся выключенным: если его включить, он заменяет этот |
| Гигиена | удаление `..5.u.S` и папок менеджеров KSU с `/sdcard` (чистота поддерживается через inotify) |
| Свойства | спуф verified boot и патча безопасности, *передаётся KRINTEGRITY, если он установлен* |

Свои списки `add_sus_path` / `add_sus_map` / `kernel umount` лежат в `/data/adb/krisusfs` и редактируются из WebUI. Список kernel umount действует только на приложения, у которых в root-менеджере включено «Размонтировать модули», и на изолированные процессы. Там же ещё два списка: `custom_uid_filter.txt` (дополнительные пакеты для фильтра `getpriority()`) и `custom_keep_visible.txt` (исключения из автоматического скрытия в `/data/local/tmp` и на `/sdcard`: полный путь, можно `*` и `?`, по умолчанию пуст; всё, что там указано, видят и детекторы, а WebUI предупреждает о шаблоне, который кончается на `/*`).

<a id="umount-modules"></a>
### Кому нужно «Размонтировать модули»

Переключатель находится в профиле приложения в root-менеджере. Большую часть скрытия SUSFS выполняет только в процессах, которые ядро для этого пометило: это приложения с включённым переключателем (кроме самого менеджера и приложений, которым выдан root) и изолированные процессы, запущенные основным Zygote. Метка не зависит от переключателя kernel umount. Проверено по исходникам SUSFS 2.x и KernelSU:

| Что | На кого действует |
|------|---------|
| `add_sus_path`, `add_sus_path_loop`, `add_sus_map`, обычный режим `open_redirect` | только помеченные приложения |
| sus‑маунты (`hide_sus_mnts_for_non_su_procs`) | строки в `/proc/…/mounts`, `mountinfo`, `mountstats`: все процессы без root. Файлы под таким маунтом, `statfs` и id в `fdinfo`: только помеченные, остальные приложения по‑прежнему открывают файл модуля |
| `add_sus_kstat`, фильтр `getpriority()`, `selinux_hide` | все приложения |
| uname, bootconfig / cmdline | все процессы |
| kernel umount (функция и список) | приложения с включённым переключателем и изолированные процессы, дети основного Zygote; список один на всех |

- **Включить** приложениям, которые ищут root: банки, оплата, защищённые игры, детекторы. При выключенном они видят скрытые пути и карты.
- **Выключить** приложениям, которым нужны файлы модуля: лаунчер и System UI, приложения, которые модуль изменяет, и те, где должна остаться тема, шрифт или звуковой мод.
- **Цена:** при запуске такого приложения маунты модулей у него убираются, и вместо файлов модулей оно видит стоковые. У остальных приложений всё остаётся.
- У маунта чужого модуля бывает обычный id. «Скрыть sus-маунты» его не касается: строку видят все приложения, и убирает её только запись в kernel umount, с той же ценой.

## 🔁 Поставил и забыл

Всё перечисленное включено с первой загрузки. Не нужны списки, кнопки и перезагрузка после обновления другого модуля:

- **Находит сам, а не по настройке.** Библиотеки Zygisk, монтирования и loop модулей, следы рекавери и кастомной ROM ищутся на устройстве при каждой загрузке; чего нет, то ничего не стоит.
- **Чистота по событиям.** Когда `/sdcard` смонтирован, за ним следит inotify: маркер и папки менеджеров исчезают сразу, как появились. До первой разблокировки модуль не проверяет `/sdcard` по таймеру, а спит на системном свойстве разблокировки (`resetprop -w sys.user.0.ce_available`). Проверка раз в 2 секунды остаётся только там, где `resetprop` менеджера не умеет `-w`. Это ожидание начинается уже после того, как `/data/adb` и остальное скрыто.
- **Стабильная идентичность.** Поддельный `uname` совпадает с KMI ядра и кешируется, поэтому не меняется от загрузки к загрузке.
- **Не спорит со стеком.** Свойства (включая `ro.oem_unlock_supported`) у KRINTEGRITY, а bootconfig следует его переключателю boot-state; переключатель kernel umount у модуля, который его объявил, лимит фантомных процессов у AutoSystemBoost.
- **Ничего разрушительного.** Пользовательские данные на `/sdcard` (бэкапы рекавери, папки приложений) скрываются, а не удаляются; удаляются только маркер самопроверки SUSFS и папки менеджеров KernelSU. Встроенный CLI SUSFS никогда не заменяется скачанным.

### Сравнение с другими модулями SUSFS

По исходникам на 2026‑12‑29: [susfs4ksu‑module](https://github.com/sidex15/susfs4ksu-module) v1.5.2‑R28 и [BRENE](https://github.com/rrr333nnn333/BRENE) v0.0.79. Оба проекта сильные; в таблице только то, чем отличаются настройки по умолчанию.

| | KriSUSFS | susfs4ksu‑module | BRENE |
|:--|:--|:--|:--|
| Скрытие включено сразу | да, всё перечисленное | в основном по выбору (cmdline, uname, ROM, loop выключены) | да |
| Очистка bootconfig / cmdline | вкл., только признаки разблокировки | выкл. | выкл. |
| `uname` между перезагрузками | стабильный, по KMI | строки вручную | новая случайная часть на каждой загрузке |
| Ожидания при загрузке | событие свойства разблокировки (проверка раз в 2 с только без `resetprop -w`), потом inotify | несколько `sleep` на этап, фиксированный `sleep 15` | проверка `/sdcard`, потом inotify |
| Свойства отдаются модулю аттестации | да (KRINTEGRITY) | нет, переписывает всегда | нет, переписывает всегда |
| CLI SUSFS | встроенный, без даунгрейда | скачивается при установке, если есть сеть | встроенный |

## 📋 Проверено на

Только записанные прогоны; ничего, что не наблюдалось, не заявлено.

| Устройство | Прошивка | Root | SUSFS | Дата | Результат |
| :--- | :--- | :--- | :--- | :---: | :--- |
| OnePlus (ColorOS) | Android 17, GKI android16‑6.12 | KernelSU‑Next 3.4.2 | v2.4.0 (GKI) | 2026‑12‑26 | проверено скрытие sus‑path / sus‑map / uname / AVC; проверка шла с выключенным «Размонтировать модули» в KernelSU, модули работали (это запись о той проверке, а не совет). Полное скрытие **строк** монтирований требует, чтобы CLI susfs на устройстве умел `add_sus_mount`; без него `cfg_hide_module_mounts` безопасно ничего не делает и строка монтирования модуля остаётся видимой (это вопрос CLI ядра, см. [CHANGELOG](CHANGELOG.md)). |

Отчёт с другого телефона приветствуется в [Issues](https://github.com/krilikd-factory/KriSUSFS/issues/new/choose).

## 🚀 Установка

1. Прошейте **KriSUSFS‑V3.zip** (или новее) в KernelSU (или форке) и перезагрузитесь.
2. Откройте WebUI KriSUSFS, чтобы посмотреть статус или что‑то поменять. Всё.

Переходите с **KriSUFS** (имя до v0.1.3)? Установите KriSUSFS поверх и перезагрузитесь: настройки и списки перенесутся, а старый модуль удалится.

Нужны **arm64 KernelSU и ядро с SUSFS** (ядра KRILIKD его содержат). Для полного стека ставьте KriSUSFS **до** KRINTEGRITY, чтобы владелец свойств применился последним, см. [план экосистемы](https://github.com/krilikd-factory/KRILIKD-KERNEL).

## 🙏 Благодарности

Основано на **SUSFS** (simonpunk) и **KernelSU** (tiann). Упаковка **krilikd**: только упаковка, WebUI и оформление, без претензий на авторство SUSFS или KernelSU. Подробнее в [CREDITS.md](CREDITS.md), [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) и [NOTICE](NOTICE).

## ⭐ Поддержать проект

**Если KriSUSFS прячет root на вашем устройстве, поддержите его разработку.** Добровольные взносы помогают оплачивать время разработки, тесты на устройствах, отладку, документацию и выпуск релизов. Ценен любой вклад, независимо от суммы.

KriSUSFS остаётся бесплатным и открытым. Пожертвования не открывают функций и не гарантируют приоритетную поддержку. Если не можете помочь деньгами, тестирование, конструктивные отзывы и рассказ о проекте ценны не меньше.

Разовый взнос можно сделать через PayPal или Revolut ниже; варианты в криптовалюте в раскрывающемся блоке.

- 💬 [Telegram](https://t.me/KRILIKD)
- 🐛 [Сообщить о проблеме на GitHub](https://github.com/krilikd-factory/KriSUSFS/issues)
- ⭐ Поставьте звезду репозиторию

<p align="center">
  <a href="https://paypal.me/lugaru46"><img src="https://img.shields.io/badge/PayPal-Support-00457C?style=for-the-badge&logo=paypal&logoColor=white" alt="PayPal"></a>
  <a href="https://revolut.me/dmytroa6f7"><img src="https://img.shields.io/badge/Revolut-Support-191C1F?style=for-the-badge&logo=revolut&logoColor=white" alt="Revolut"></a>
</p>

<details>
<summary><b>🪙 Криптовалюта</b> — BTC · ETH · USDT · USDC · SOL · GRAM</summary>

| Актив | Сеть | Адрес |
|:--|:--|:--|
| <img src="https://img.shields.io/badge/BTC-F7931A?style=flat-square&logo=bitcoin&logoColor=white" alt="BTC"> | Bitcoin | `3FFogzCGvtJJN4dpxE9QVh1LXJmfFW76ij` |
| <img src="https://img.shields.io/badge/ETH-627EEA?style=flat-square&logo=ethereum&logoColor=white" alt="ETH"> | Ethereum | `0x7ecB66B9F29919D05f602Ba849AB7fAacbe8787e` |
| <img src="https://img.shields.io/badge/USDT-26A17B?style=flat-square&logo=tether&logoColor=white" alt="USDT"> | TRON · TRC-20 | `TWfAxWvU5MRjm87Qsy8uXep7Z3AFAiATuo` |
| <img src="https://img.shields.io/badge/USDC-2775CA?style=flat-square&logo=circle&logoColor=white" alt="USDC"> | Solana | `Epvu3PZR3AVqKYpJeHzQm1WUnn22uM2bEkgmqePMX6tN` |
| <img src="https://img.shields.io/badge/SOL-9945FF?style=flat-square&logo=solana&logoColor=white" alt="SOL"> | Solana | `Epvu3PZR3AVqKYpJeHzQm1WUnn22uM2bEkgmqePMX6tN` |
| <img src="https://img.shields.io/badge/GRAM-0098EA?style=flat-square&logo=ton&logoColor=white" alt="GRAM"> | TON | `UQBj9WmZLqZA7kVU3prBM9gxrbr8d569RrrFD7qLe6FblONc` |

<sub>Отправляйте только указанный актив в указанной сети: перевод в другой сети не дойдёт.</sub>
</details>

## 📜 Лицензия

Собственный код KriSUSFS (скрипты, WebUI, упаковка) распространяется под **GPL‑3.0** ([LICENSE](LICENSE)). Встроенный CLI SUSFS (`tools/susfs`) распространяется без изменений под **GPL‑2.0** и остаётся под своей лицензией. См. [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

<p align="center"><sub>KRILIKD FACTORY · один стек: Kernel · KriSUSFS · KriZygisk · KRINTEGRITY · ASB</sub></p>
