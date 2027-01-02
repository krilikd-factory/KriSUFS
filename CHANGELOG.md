# KriSUSFS — Changelog

## V5

### Диагностика
- **VFS-probe теперь индексирует OEM-разделы ColorOS/OxygenOS:** `my_product`, `my_stock`,
  `my_region`, `my_carrier`, `my_company`, `my_engineering`, `my_heytap` и `my_manifest`.
  Находки вроде `/my_product/etc/…` можно связать с модулем, который подкладывает файл,
  вместо потери этой улики перед точечным исправлением.
- Итог отчёта явно напоминает: `!` относится к модулю в квадратных скобках и не является
  автоматически ошибкой KriSUSFS. Глобальное размонтирование чужого overlay не добавляется.
- Изменения только read-only: mount/VFS/kstat-политика, boot-пути и событийная модель не менялись.
  `tests/vfs_probe_partitions.sh` закрепляет OEM-покрытие и отсутствие новых операций записи.

- WebUI: карточка KRILIKD FACTORY показывает состояние всего стека (KriZygisk, KRINTEGRITY, ASB, ядро);
  чтение общее для всех модулей (`krilikd_stack.sh`), без соседей модуль работает как раньше.
- **WebUI, «Защита»: возле каждой настройки метка, когда она сработает.** Зелёная молния — сразу,
  жёлтый знак питания — после перезагрузки; изменённая и ещё не применённая настройка закрашена,
  вверху страницы их счёт. Сразу применяются SU-совместимость, kernel umount (если им не управляет
  KriZygisk), скрытие SELinux, sus-маунты, спуф AVC и отладочный лог — раньше и они ждали
  перезагрузки. Если ядро отказалось принять настройку, она честно остаётся ждать перезагрузки.
- **WebUI: общий вид с KriZygisk и KRINTEGRITY.** Один фон, одни цвета, карточки, переключатели,
  окна и анимации на весь стек; всевидящее око, печать и ложа остались. Liquid Glass теперь не
  третья тема, а отдельный переключатель (капля) поверх тёмной или светлой: видов стало четыре.
  Сохранённый выбор не теряется, а пока он не сделан, тема следует за системной.
- WebUI: шапка одинакова в KriZygisk, KriSUSFS и KRINTEGRITY: размер и место названия и подписи совпадают.
- **WebUI работает быстрее, переход на «Защиту» без рывков.** Стекло больше не размывает и не
  маскирует экран при каждом кадре: те же блики и кромка нарисованы фоном. Длинные страницы рисуют
  только видимые строки. Команды root не держат страницу там, где менеджер умеет `ksu.spawn`.
  Отрисовка «Защиты» со стеклом в замере на хосте: 170 мс было, около 25 мс стало.
  `tests/webui_bridge.js`.
- WebUI: карточки, шапка и нижняя панель стоят на одной ширине, края совпадают на любом экране.
  Печать за оком видна и в светлой теме, мелкий текст стал контрастнее, на узких экранах
  подпись под названием больше не заходит под кнопки.
- **WebUI: «Статус» и «Проверка» помещаются на один экран без прокрутки** на любой высоте, языке и
  размере шрифта; отчёт проверки прокручивается внутри своей рамки. Карточка KRILIKD FACTORY
  перенесена на «Проверку».
- **Запущенные root-менеджер и root-утилиты не отвечают на `getpriority()`** другим приложениям
  (`cfg_hide_tool_uids`, вкл.): скрытый пакет больше не выдаёт себя живым UID без пакета. Фильтр
  точечный — встроенный список менеджеров и утилит плюс свой `custom_uid_filter.txt` (поле на
  «Списках»); лаунчер и медиа отвечают как на стоке. Фильтр всех приложений (`cfg_uid_filter`)
  остаётся выключенным и, если его включить, заменяет точечный: ядро держит один список. Снимает
  один сигнал рантайма, а не вердикт о скрытых пакетах. `tests/tool_uids.sh`.
- **К ним добавлены приложения, которые HMA-OSS сам определил как root-утилиты, модули Xposed и
  Shizuku.** HMA прячет их пакет, но живой UID раньше отвечал, и детектор находил «UID без пакета».
  Вписывать их в «Списки» вручную больше не нужно. Детекторы и обычные приложения не затрагиваются.
- **«Оставить видимыми» (`custom_keep_visible.txt`, по умолчанию пуст):** исключения из
  автоматического скрытия в `/data/local/tmp` и на `/sdcard`, и при загрузке, и для новых файлов.
  `/sdcard/…` понимается так же, как `/storage/emulated/0/…`, строки с CRLF работают; `/data/adb`
  и свои списки не затрагиваются. WebUI предупреждает о шаблоне, который кончается на `/*`.
  `tests/keep_visible.sh`.
- **Проверка: раздел [G] — живые маунты, сделанные root, с владельцем** (AutoSystemBoost, модуль,
  KriSUSFS) и итог. Только чтение; файлы, подменённые без маунта, туда не
  попадают. `tests/root_mounts.sh`.
- **Проверка заканчивается личными рекомендациями для страницы «Списки»** (раздел [H],
  `diagnostics/list_advice.sh`): какую строку внести, в какое поле и почему, по тому, что найдено именно
  на этом телефоне. Это следы root-утилит на `/sdcard`, в `/data/local` и файлы с точкой в
  `/data/local/tmp`, root-утилиты не из встроенного списка, файлы модулей в картах приложений, живые
  маунты чужих модулей. Если вместо строки нужен выключенный переключатель на «Защите», назван он.
  Ещё отчёт находит лишнее в самих списках: повторы, пропавшие пути, строку не в том поле, скрытый
  файл прошивки, слишком широкое исключение. Не больше 12 советов, сильные первыми; нечего вносить —
  так и сказано. Раздел только читает.
- **WebUI: после проверки открыт блок «Рекомендации», полный отчёт рядом.** Кнопка ставит строку в её
  поле и открывает «Списки» на этом поле, второй раз строка не добавится; «Внести всё» берёт
  бесспорное. Записывается это по-прежнему только кнопкой «Сохранить списки». Тексты на 15 языках.
  `tests/list_advice.sh`, `tests/webui_recs.js`.
- **Исправлено: дата патча безопасности 1-4 августа и сентября** получалась вида `2027--01`:
  ash читал месяц `08`/`09` как восьмеричное число. Касается только работы без KRINTEGRITY.
  `tests/patch_date.sh`.
- WebUI и README: список kernel umount действует только на приложения с включённым
  «Размонтировать модули» и на изолированные процессы.
- **Проверка: маунты одного модуля больше не занимают весь раздел [G].** Они собраны по владельцу и
  каталогу: счёт и до трёх примеров, виден каждый владелец. Владелец папки `/data/adb/<папка>` находится,
  если её называют скрипты ровно одного включённого модуля. `tests/root_mounts.sh`.
- **Оверлей другого модуля с обычным id — метка `?`, а не `!`:** это не сбой KriSUSFS. Совет осторожный
  и с ценой: строка в kernel umount уберёт и файлы модуля во всех приложениях с «Размонтировать модули»;
  темы и ресурсы лучше не трогать, и отдельные бинды в папке `overlay` тоже. В «Внести всё» он не входит. Итог отчёта и счёт в WebUI совпадают.
  `tests/probe_marks.sh`.
- Если вносить нечего, показано, что уже скрыто и на какие приложения это действует.
- Исправлено: ответ `ksud feature get kernel_umount` читается в настоящем формате KernelSU,
  KernelSU-Next и SukiSU, включая «is not supported by kernel»; незнакомый ответ ничего не меняет.
  В `krilikd_ab.sh` значение всегда выходило «1».
- Исправлено: строка «Оставить видимыми» с именем, которое модуль сам не скрывает, не считается ошибкой.
- **Исправлено в WebUI, «Списки»:** обновление и смена языка больше не стирают несохранённые строки,
  изменённые поля и вкладка помечены, есть «Отменить изменения»; сохранение оставляет комментарии `#`
  и сообщает, если записать не удалось: прежний файл при этом остаётся целым. `tests/webui_lists.js`.
- WebUI: переведены все надписи «Проверки» и остальные пропуски в 13 языках.
- **README, config.sh и отчёт `krilikd_ab.sh`: «Размонтировать модули» больше не советуем держать выключенным для всех.** По
  исходникам SUSFS пути и карты скрываются только там, где оно включено. Таблица «что на кого
  действует», кому включать и чего это стоит, есть в README.
- На телефоне эти изменения ещё не проверялись; тесты выполнены на хосте.

### English
- WebUI: a KRILIKD FACTORY card with the state of the whole stack; alone, the module works as before.
- WebUI: every setting of the Ward page carries a mark, at once or after a reboot; changed ones that
  still wait are filled in and counted. Six settings the kernel can take live are now applied at once.
- WebUI: one look with KriZygisk and KRINTEGRITY: the same canvas, colours, cards, switches and
  motion, with the eye, the seal and the lodge kept. Liquid Glass is now a switch of its own (the
  drop) over the dark or the light theme, so there are four looks. A stored choice is kept; without
  one the page follows the system theme.
- WebUI: faster, without jerks on the way to the Ward page. Liquid Glass is painted instead of being
  blurred and masked on every frame, long pages paint only the rows in sight, and root commands no
  longer hold the page where the manager has `ksu.spawn`.
- WebUI: header, cards and the tab bar share both side edges on every screen; small text has more
  contrast, and on narrow screens the line under the name no longer runs under the buttons.
- WebUI: Status and Diagnostics fit one screen without scrolling; the KRILIKD FACTORY card moved to
  Diagnostics, and the report scrolls inside its own box.
- The read-only VFS probe now covers ColorOS/OxygenOS OEM partitions, including `my_product`,
  so third-party overlay findings can be attributed to their owning module. No mount, VFS or
  kstat policy is changed, and no global unmount is added.
- A running root manager or root tool no longer answers `getpriority()` asked by other apps for its
  UID (`cfg_hide_tool_uids`, on): a built-in list plus `custom_uid_filter.txt`. The all-apps filter
  stays off and replaces this one when turned on.
- `custom_keep_visible.txt` (empty by default): exceptions from the automatic `/data/local/tmp` and
  `/sdcard` hiding, at boot and for new files; the WebUI warns about a pattern ending in `/*`.
- Diagnostics: section [G] lists live mounts made by root with their owner.
- **The check ends with recommendations for the Lists page of this phone** (section [H],
  `diagnostics/list_advice.sh`): the line, its field and the reason, from what was found there: traces of
  root tools on `/sdcard`, in `/data/local` and dot-files in `/data/local/tmp`, root tools the built-in
  list does not know, module files in the maps of apps, live mounts of other modules. Where a switch of
  the Ward page is off and is the right answer, it is named instead. Needless lines in the lists are
  reported too: repeated, gone, in the wrong field, a hidden system file, too wide an exception. At most
  12, the strongest first; nothing to add is said plainly. The section only reads.
- WebUI: the check opens on "Recommendations", with the full report beside it. A button puts the line
  into its field once and opens the Lists page there; "Add all" takes what needs no decision. Only "Save
  lists" writes, as before. 15 languages.
- Fixed: a malformed security patch date on the 1st-4th of August and September under ash.
- WebUI and README: the kernel umount list acts only on apps with "Umount modules" on and on
  isolated processes.
- Diagnostics [G]: mounts of one owner are grouped by directory with a count and up to three examples;
  every owner is shown. A folder under `/data/adb` is given to the only enabled module whose scripts name it.
- Diagnostics: an overlay of another module with an ordinary mount id is marked `?`, your choice, not `!`.
  The advice states the price: a kernel umount line takes the files of the module away in every app with
  "Umount modules" on; themes and resources are best left alone, single binds in an `overlay` folder too. The report and the WebUI count the same.
- Nothing to enter: the check now shows what is hidden already and for which apps.
- Fixed: the answer of `ksud feature get kernel_umount` is read as KernelSU, KernelSU-Next and SukiSU
  print it, "not supported by kernel" included; `krilikd_ab.sh` always showed 1.
- Fixed: a keep-visible line for a name the module does not hide by itself is no longer called a mistake.
- Fixed in the WebUI lists: a reload or another language no longer drops unsaved lines, changed fields and
  the tab are marked, "Discard changes" is there; saving keeps `#` comments and reports a failed write, which
  leaves the old file whole.
- WebUI: the missing strings of 13 languages, the whole Diagnostics page among them.
- README, config.sh and the `krilikd_ab.sh` report no longer advise "Umount modules" OFF for everything: by the SUSFS sources paths
  and maps are hidden only where it is on. The README has a table of what acts on whom and the price.
- Not yet tested on a phone; the tests ran on a host.

## V4

### Исправлено
- **Постороннее событие inotify больше не запускает полную очистку `/sdcard`.** Обработчик
  `remove_markers.sh` теперь сначала проверяет имя созданного объекта и реагирует только на
  SUSFS-маркер и каталоги поддерживаемых KernelSU-менеджеров. Прямой вызов при загрузке по-прежнему
  выполняет полный ограниченный sweep всех известных мест.
- Новых фоновых workers и периодического опроса нет: сохранена событийная модель. Численный
  прирост производительности или времени работы от батареи не заявляется без замеров на телефоне.
- `tests/remove_markers_events.sh` проверяет unrelated/manager/marker/boot-сценарии, все целевые
  имена и невозможность выхода удаления за пределы временного каталога.

### Добавлено
- На вкладке «Статус» появилась карточка «KRILIKD FACTORY»: какие части стека установлены, их версии,
  состояние и конфликты. Соседние модули не обязательны.

### English
- The Status tab shows the KRILIKD FACTORY stack: installed parts, versions, states and conflicts.
- Unrelated inotify events no longer trigger a full marker sweep. Boot behaviour and every
  supported manager/marker target are preserved, with no polling worker added.

## V3

### Новое
- **Стоковый `/data/local/tmp`** (`cfg_stock_tmp`, включено). Папку, которую пересоздал модуль или
  чистильщик, выдают высокий inode, чужой владелец и чужие права: детекторы читают всё это одним
  `lstat`. Владелец `shell` и права `0771` возвращаются по-настоящему, а вместо inode выше 10000
  приложения видят через SUSFS `sus_kstat` первый свободный номер после `/data/local`. Номер у
  каждого телефона свой и не меняется между загрузками. Если папка и так стоковая, ничего не
  делается. Саму папку модуль не прячет: на стоке она есть, её пропажа — тоже примета.
- **Следы root-утилит** (`cfg_hide_tool_traces`, включено): Stryker, MIO, luckys, DNA, NoActive,
  Freezer, AppRetention, конфиги swap и GPU в `/data`. Скрывается только то, что есть; ничего не
  удаляется.
- **Наблюдение за `/data/local`** по событиям: пересозданная папка `tmp` и новый след утилиты
  обрабатываются сразу, без перезагрузки.

### Исправлено
- **Файл, перемещённый в `/data/local/tmp`, не скрывался до перезагрузки.** Наблюдение ждало событие
  «унесли из папки» (`m` в busybox) вместо «принесли» (`y`); созданные в папке файлы скрывались и раньше.

### Проверка (WebUI)
- **Новый раздел [F]**: владелец, права и inode `/data/local/tmp`, в том числе глазами приложения.

### English
- **Stock `/data/local/tmp`**: owner and mode are put back, and a high inode of a recreated folder is
  shown to apps as a free low one next to `/data/local`, different on every phone and stable.
- **Leftovers of other root tools** under `/data` are hidden, never deleted.
- **Files moved into `/data/local/tmp`** are hidden at once, not after a reboot.
- `/data/local` is watched by events; the check has a new section [F].

## V2

### Исправлено
- **Netflix вылетал при запуске.** Правила `sepolicy.rule` из v0.1.18 разрешали приложениям
  открывать и читать `/sys/fs/selinux/*`, но без права `map`. `libead8.so` из Netflix открывал
  `status`, получал отказ на `mmap` и падал. В стоковой политике Android у приложений на
  `selinuxfs` есть только `getattr`: описание этих правил как «стоковых» было неверным.
  Правила убраны, тест `tests/selinuxfs_apps.sh` не даёт им вернуться.

### Проверка (WebUI)
- **Меньше ложных меток.** Файл, у которого в каталоге нет чистых соседей для сравнения, помечается
  `·`, а не `!`: это не ошибка, сравнить не с чем.
- **Быстрее.** Файлы проверяются пачками, а не по одному: на стенде со 126 файлами 0,7 с вместо
  31 с, 478 процессов вместо 18 748. На телефоне время не измерялось.
- **Анимация вместо замершей кнопки.** Проверка идёт в фоне, страница спрашивает её ход: семь рядов
  пирамиды — семь этапов, в конце открывается Око. Раньше мост менеджера держал страницу до конца.
- **Отчёт не зовёт чинить исправное.** Выровненное отмечено `·` или `ok`, `!` — только то, что стоит
  внимания; над отчётом итог. Родной файл раздела erofs больше не показан как «??».
  Точка монтирования берётся по `mnt_id`, а не первая с тем же устройством.
- **Новый раздел [E]**: модули, чьи правила SELinux открывают приложениям `selinuxfs`.

### English
- **Netflix crashed on start**: our SELinux rules let apps open `/sys/fs/selinux/status` but not map
  it. Stock Android gives apps `getattr` only; the rules are gone.
- The check runs in the background with an animated progress, works in batches (0.7 s against 31 s
  on a 126-file bench) and marks only what is worth attention with `!`.

## V1 — первый релиз / first release

> Первый публичный релиз KriSUSFS. Номера v0.1.x были тестовыми сборками и как
> релизы не публикуются; их история сохранена ниже.

### Что умеет V1
- **Скрытие root на уровне ядра через SUSFS, с первой загрузки и без настройки:**
  `/data/adb`, `/data/local/tmp` (новые записи по inotify), нестандартные
  `/sdcard/Android/*`, сокет adb, Zygisk-библиотеки стека в `/proc/self/maps`,
  idmap'ы framework-RRO, loop-устройства образа модулей, следы рекавери и
  кастомной ROM.
- **`/proc/bootconfig` и `/proc/cmdline` без признаков разблокировки**: меняются
  только `verifiedbootstate`, `device_state`, `warranty_bit`, `flash.locked`,
  строки ошибок верификации убираются; на заблокированном телефоне ничего не ставится.
- **Стабильный `uname`**, согласованный с KMI ядра и закэшированный.
- **Один владелец на поверхность**: свойства и `ro.oem_unlock_supported` у
  KRINTEGRITY, bootconfig следует его переключателю boot-state, kernel umount у
  модуля, который его объявил.
- **Ничего не удаляется из данных пользователя**: папки на `/sdcard` скрываются, а
  не стираются. Встроенный CLI SUSFS не заменяется скачанным.
- **WebUI на 15 языках** и VFS-проба «Проверка» без оценок, только факты.

### Новое в V1
- **Ожидание `/sdcard` по событию.** До первой разблокировки модуль спит на
  свойстве `sys.user.0.ce_available` через `resetprop -w`, без проверок по
  таймеру. `-w` вызывается только пока свойство не задано, поэтому обе формы
  `-w` (ждать появления, ждать изменения) срабатывают на одном событии. Если
  `resetprop` не умеет `-w`, остаётся прежняя проверка раз в 2 секунды. Тест
  `tests/sdcard_wait.sh` (dash, bash, mksh).
- **Лог покрытия Zygisk-карт**: число скрытых библиотек и модули, у которых есть
  каталог `zygisk/`, но нет `.so`, — чтобы пропуск был виден в логе.
- **Пост в Telegram** берётся из `docs/TELEGRAM_POST.html`, release notes — из
  `docs/RELEASE_NOTES.md`.

### English
- First public release; v0.1.x were test builds. Kernel-level root hiding through
  SUSFS from the first boot with no setup, bootconfig/cmdline cleaned of the unlock
  tells only, a stable KMI-matched `uname`, one owner per surface in the KRILIKD
  stack, nothing deleted from user data, a 15-language WebUI.
- New: the `/sdcard` wait sleeps on the unlock property (`resetprop -w
  sys.user.0.ce_available`) with the 2 s check only as a fallback; the zygisk-map
  coverage is logged.

---

## Предрелизная история (тестовые сборки v0.1.x)

## v0.1.19

### Added
- **Параметры загрузки без признаков разблокировки** (`cfg_spoof_cmdline`, вкл.). Приложения
  читают `/proc/bootconfig` (GKI) и `/proc/cmdline` напрямую, без свойств. KriSUSFS отдаёт через
  SUSFS `set_cmdline_or_bootconfig` копию, где изменены только `verifiedbootstate`
  (orange/yellow/red → green), `vbmeta.device_state` (unlocked → locked), `warranty_bit`,
  `flash.locked`, а строки `verifiedbooterror`/`verifyerrorpart` убраны. Остальные байты не
  меняются. Если признаков нет (заблокированный загрузчик), ничего не ставится. Делается в
  post-fs-data, до старта zygote. Это не свойство, поэтому работает и рядом с KRINTEGRITY, но
  рассказывает ту же историю, что его свойства: если в KRINTEGRITY выключен обработчик свойств
  (`toggle_prop_handler`) или шаг boot-state (`toggle_boot_state_props`), свойства показывают
  настоящее состояние, и `/proc/bootconfig` тоже остаётся настоящим.
- **Скрытие следов рекавери** (`cfg_hide_recovery`, вкл.): папки TWRP, Fox, OrangeFox, PBRP в
  корне `/sdcard` скрываются `sus_path_loop` и не удаляются, это данные пользователя.
- **Скрытие следов кастомной ROM** (`cfg_hide_rom_traces`, вкл.): `/system/addon.d` и
  init-скрипты lineage/crdroid в `/system` и `/system_ext`. init и рекавери читают их как root,
  а от root SUSFS не скрывает, поэтому ничего не ломается. На стоковой прошивке их нет, и шаг
  ничего не делает.
- **Скрытие loop-устройств образа модулей** (`cfg_hide_module_loops`, вкл.):
  `/proc/fs/{ext4,jbd2,f2fs}/loopN` только для loop, чей файл лежит в `/data/adb`. Loop APEX —
  стоковые и остаются видимыми.
- Новые переключатели в WebUI на 15 языках; тест `tests/auto_hiding.sh` проверяет все три
  функции на поддельном дереве `/proc` и `/sys` (dash, bash, mksh).
- **`ro.oem_unlock_supported` — у KRINTEGRITY.** Это свойство ставит и его `adb_disabler`;
  теперь `cfg_hide_oem_unlock` работает только без KRINTEGRITY (или specter/playintegrityfork),
  как спуф свойств, а WebUI пишет, что настройка у него. Тест `tests/stack_owners.sh` это
  проверяет.
- **`/data/local/tmp` под наблюдением.** Записи, которые появляются после загрузки (отчёты,
  импорт keybox, логи других модулей), скрываются сразу через inotify (`hide_new_tmp.sh`), а не
  ждут перезагрузки. Имена с точкой — временные файлы других модулей, которые живут доли
  секунды, — пропускаются; каждое имя попадает в ядро один раз за загрузку.
- **Отказы SUSFS в логе.** Обёртки `sus_path`/`sus_path_loop`/`sus_map`/`sus_mount` пишут в
  отладочный лог и отказ ядра (`[sus_map !] путь rc=N`), чтобы отличать «файла не было» от
  «ядро не приняло».
- **Проба VFS читается и не врёт.** Указывает модуль-владельца каждой находки; одинаковые
  находки одного модуля в одном каталоге сворачивает в одну строку с числом файлов и примерами
  (лог с сотней одинаковых оверлеев темы стал на 4 строки); эталоном берёт соседа, которого не
  подкладывает ни один модуль (раньше им мог оказаться другой файл того же оверлея); пропускает
  отключённые модули; показывает точку монтирования. Проверка C (`mnt_id` через fdinfo) не
  работала под `/system/bin/sh`: mksh ставит close-on-exec на fd, открытые через `exec`, и `awk`
  их не наследовал, поэтому в логе всегда было `mnt_id=?`. Теперь fdinfo читает тот же shell.
- На странице «Проверка» убрана надпись «Tier 4».
- **README на русском** (`README.ru.md`) и раздел «Поставил и забыл» со сравнением с
  susfs4ksu-module и BRENE по их исходникам.

## v0.1.18

### Added (experimental)
- **Чтение `selinuxfs` как на стоке.** В `sepolicy.rule` добавлены разрешения для
  `untrusted_app`, `isolated_app` и `ephemeral_app`: на стоковом AOSP приложение может прочитать
  `/sys/fs/selinux/enforce`, а узел, который есть, но не читается, детекторы называют
  «SELinux paradox». Правила возвращают стоковую семантику политики, поэтому помогают, только
  когда запрет идёт из политики. Если чтение режет `ksud selinux_hide` (`cfg_selinux_hide`, по
  умолчанию включён) или хук ядра, рычаг — этот переключатель или исправление в KRILIKD-KERNEL;
  правила тогда безвредно дублируют стоковые.

### Changed
- **Видимость пакетов — дело KRINTEGRITY.** KriSUSFS не прячет APK через путь SUSFS: он только
  передаёт Duck Detector (`com.eltavine.duckdetector`) в цели HMA-OSS у KRINTEGRITY
  (`hma_targets.txt`) и один раз просит её обновиться, если цель действительно добавлена.
  Root-менеджеры, LSPosed и опасные приложения покрывают пресеты владельца
  (root_apps/xposed/sus_apps).

## v0.1.17

### Added
- **Переключение вкладок свайпом.** Горизонтальный свайп влево/вправо листает между
  «Статус», «Защита», «Списки» и «Проверка» (как в AutoSystemBoost). Учитываются только
  уверенные горизонтальные жесты, поэтому вертикальная прокрутка не страдает; свайпы,
  начатые на поле ввода, слайдере или меню языка, остаются этим элементам.

## v0.1.16

### Changed
- **Честный статус на карточке модуля после обновления.** Раньше установщик всегда ставил
  «Waiting for reboot ⏱️», даже когда это обновление поверх уже работающего модуля — то есть
  защита на самом деле активна (старая версия остаётся смонтированной и армлена до перезагрузки).
  Теперь установщик различает случаи: при обновлении активного модуля карточка показывает
  «Active ✅ · reboot applies the update» и сообщение «защита активна, перезагрузись когда удобно,
  спешки нет», а «reboot to arm» остаётся только для реально свежей установки (модуль ещё не
  армлен до первого boot). Надпись на карточке больше не противоречит установщику.

## v0.1.15

### Changed
- **Главная «Статус» центрируется по вертикали.** Короткое содержимое страницы теперь стоит
  по середине между шапкой и нижним баром (как «Обзор» у KRINTEGRITY), а не липнет к верху;
  зазоры сверху и снизу равные. Остальные вкладки по-прежнему выравниваются по верху и
  скроллятся. На узких экранах центрирование безопасно откатывается к верхнему краю, так что
  верстка без прокрутки не обрезается.

## v0.1.14

### Changed
- **Пропорции верхнего бара выровнены под KRINTEGRITY.** Короткое название «KriSUSFS» раньше
  раздувалось и выглядело крупнее длинного «KRINTEGRITY»; теперь размер названия ограничен, а
  логотип-глаз получил такие же поля вокруг, как ключ у KRINTEGRITY — бары стека читаются как
  одна семья.
- **Главная «Статус» помещается без прокрутки при любом DPI.** Плотнее свёрстаны hero, девиз и
  карточки; добавлены адаптивные уровни по высоте экрана, так что всё содержимое влезает без
  скролла на экранах примерно от 700px и выше.
- **У каждой карточки свой уникальный значок.** «Состояние», «Фичи ядра», «Основное скрытие»,
  «Загрузчик и свойства», «Расширенное», «Свои пути», «О модуле» и «Диагностика» получили восемь
  разных иконок без повторов.

## v0.1.13

### Added
- **Диагностика в WebUI (таб «Проверка»).** Новая вкладка запускает read-only VFS-пробу прямо на
  устройстве и показывает отчёт: backend модифицированных системных файлов (overlay/tmpfs вместо
  erofs), рассинхрон `st_dev` с соседями, утечка `mnt_id` через `/proc/self/fdinfo` и UID-разрыв
  скрытых приложений. Отчёт можно скопировать или сохранить в `Download`. Проба только читает —
  ничего не меняет.
- **Проба теперь в составе модуля.** `diagnostics/vfs_probe.sh` кладётся в
  `/data/adb/modules/krisusfs/diagnostics/` (раньше исключалась из zip), поэтому её можно запустить
  из WebUI или из шелла (`sh /data/adb/modules/krisusfs/diagnostics/vfs_probe.sh`).

### Changed
- **Верхний бар в один стиль с KRINTEGRITY.** Логотип слева теперь — настоящая иконка модуля
  (та же, что на GitHub), оформленная значком с золотым внутренним кантом и изумрудным свечением и
  подобранным масштабом; пропорции иконки и текста выровнены по KRINTEGRITY, чтобы бары стека
  читались как одна семья.

## v0.1.12

### Added
- **VFS-probe диагностика (`diagnostics/vfs_probe.sh`).** Read-only сбор улик по VFS/метаданным для
  Tier-4/5 находок детекторов: backend модифицированных системных файлов (overlay/tmpfs вместо erofs),
  рассинхрон `st_dev` с соседями (проверка ASB `add/update_sus_kstat`), утечка `mnt_id` через
  `/proc/self/fdinfo` и UID-разрыв скрытых приложений. Ничего не меняет — только собирает реальные
  значения с устройства, чтобы правка метаданных делалась по данным, а не вслепую.

### Changed
- **Liquid-glass WebUI.** Reworked the dark/light/glass palettes to neutral AMOLED surfaces, with the
  emerald kept for accents only, and gave the glass theme a proper translucent liquid-glass treatment
  (diagonal wash, light top edge, soft drop) with an opaque fallback where the WebView drops
  `backdrop-filter`. Redrew the theme (moon / sun / glass) and refresh icons to match.
- **Honest handling of the OnePlus `oplusex` "Inconsistent Mount".** Native Detector lists the stock
  ColorOS `/system_ext/**/oplusex/com.oplus.*` overlays as an inconsistent mount. This is a *stock*
  false positive — the same overlays appear on **non-rooted** OnePlus — and it cannot be
  line-suppressed on the new-ABI SUSFS CLI (which no longer exposes `add_sus_mount`), while unmounting
  the live overlays would break ColorOS. KriSUSFS now says so plainly instead of pretending: the
  off-by-default `cfg_hide_oplusex_overlays` logs a clear note rather than a silent no-op, the code
  documents the parent-orphan mechanism behind "Inconsistent Mount" (hiding a parent makes its
  children look inconsistent, so KriSUSFS only ever hides its *own* mounts, never a stock parent), and
  the A/B diagnostics report now explains the detect and that it is the detector's own false positive
  (the kernel's `mnt_id`-based mount hiding does not orphan these overlays, so there is nothing safe or
  useful to do about it on-device).
- **New installer header: the all-seeing eye.** The flashable installer now opens with a framed
  block-art eye and the `KRILIKD FACTORY` byline, in the same spirit as the KRINTEGRITY installer's key,
  replacing the small `.-"""-.` sketch.
- **WebUI header icon = the module logo.** The top-left brand icon now renders the actual `icon.svg`
  crest (hexagon badge, gold triangle, all-seeing eye) instead of a separate simplified eye glyph, so
  the header icon is identical to the module's logo/favicon.
- **Framework-RRO idmap hiding is now on by default** (`cfg_hide_overlay_idmap=1`). These genuine
  `…FrameworkOverlay….apk@idmap` maps are the most common source of a Native Detector's "Found
  Injection" verdict; the hide is view-only (the mapping keeps working), so there is no functional
  cost. Safe no-op where the CLI lacks `add_sus_map`.
- **/sdcard-root tool-trace sweep.** When `cfg_hide_sdcard=1`, KriSUSFS now also `sus_path`s
  well-known analysis-tool folders that live at the storage root (e.g. MT Manager's `/sdcard/MT2`),
  which the existing `/sdcard/Android/*` sweep could not reach. Extend the set via
  `custom_sus_path.txt` (WebUI → "Свои пути").

### Fixed
- **No more stray `/data/adb/susfs4ksu`.** KriSUSFS keeps all of its own data in `/data/adb/krisusfs`
  and never owned `/data/adb/susfs4ksu` — that folder is a leftover of the old `susfs4ksu` module, which
  the installer only *disabled*. It is now removed on install and on each boot, but only when the
  `susfs4ksu` module is gone or disabled, so an intentionally active one is never touched.

## v0.1.11

### Fixed
- **Top-bar subtitle no longer spills under the controls.** The brand title and the `Всевидящий страж`
  sub-line are now fitted to the header slot *independently*, so the shorter name can grow large while
  the longer sub-line is sized to stay fully inside the bar instead of running under the theme switch.

## v0.1.10

Bigger, self-fitting brand title and a presentable list of the kernel's SUSFS features.

### Changed
- **The top brand title now fits itself to the room beside it.** `KRISUSFS · Всевидящий страж` is
  sized to the available width: large on a wide screen (Pixel Fold / tablet) where the bar had a lot
  of empty space, and the whole word always fits on a narrow phone (no clipped letters). It re-fits on
  rotation / fold.

### Added
- **Kernel-features card on the Status page.** Instead of only a count (`Фичи ядра: 10`), the main
  page now lists the concrete enabled SUSFS features as a chip grid, with the count as a badge. The
  names are read live from `susfs show enabled_features` and shown as-is (the `CONFIG_KSU_SUSFS_`
  prefix stripped for readability) — nothing is invented; whatever the kernel reports is what is shown.

## v0.1.9

Unified top bar, in the house style of KriZygisk / KRINTEGRITY.

### Changed
- **Top bar rebuilt to the shared design.** A segmented theme switch (dark / light / glass with a
  sliding thumb) replaces the single cycling button, the language button shows the current code
  (RU / EN …), and the Telegram button moved into the bar with the ASB emerald accent. The bar now
  shares one `--app-bg` surface with the body in every theme, so there is no seam between the bar
  and the frame.

## v0.1.8

Optional dex/odex map hiding for the stack's own payloads (defensive, off by default).

### Added
- **`cfg_hide_dex_maps`** (off). Generalises the zygisk-`.so` map hiding to the stack's own
  `dex/odex/oat/vdex/art/jar` payloads under the modules dir, so a Native Detector that reads its
  OWN `/proc/self/maps` (`checkArtDexMaps`) stops flagging a foreign dex VMA. Keys on dev+inode;
  needs `add_sus_map` (safe no-op otherwise). **Honest scope:** no confirmed app-visible dex leak
  from this stack was found — this is defensive hardening of unproven value, and it cannot hide dex
  mapped via memfd/anon or loaded by an in-memory ClassLoader (a KriZygisk loader concern). WebUI
  toggle under **Advanced**.

## v0.1.7

WebUI: a one-tap link to the KRILIKD Telegram group.

### Added
- **Telegram button** in the WebUI header (`@KRILIKD`) — opens `tg://resolve?domain=KRILIKD`
  with an `https://t.me/KRILIKD` fallback, the same group link AutoSystemBoost uses.

## v0.1.6

Native Detector: fire the oplusex overlay matcher correctly, and add idmap "injection" hiding.

### Fixed
- The "hide oplusex overlays" toggle now catches the per-component overlay mounts. On real
  ColorOS/OxygenOS each `/system_ext/{framework,lib64}/oplusex/com.oplus.*` is its own overlay mount
  whose mount-table fs-type token is the generic `overlay` — the old match keyed on `oplus_overlay`
  (only the kernel module name) and so matched nothing. It now matches by mount-point path containing
  `/oplusex/` (both framework and lib64), unioned with the old fs-type match as a fallback.
  NB: this line-suppression needs a susfs CLI with `add_sus_mount`, which the new ABI (KernelSU-Next)
  does not ship — so on such kernels the oplusex branch is a documented no-op; the matcher is simply
  correct the day a capable CLI is present.

### Added
- `cfg_hide_overlay_idmap` (OFF by default): `sus_map` the genuine framework-RRO idmaps
  (`…FrameworkOverlay….apk@idmap` in `/data/resource-cache`, e.g. GooglePermissionControllerFrameworkOverlay)
  and their backing overlay `.apk`, so Native Detector stops reporting "Found Injection". A
  framework-targeting RRO is mmapped into every app process, so the detector sees its idmap in its own
  `/proc/self/maps`; `add_sus_map` hides those VMAs (and `add_sus_map` *is* present on the new-ABI CLI,
  unlike `add_sus_mount`). These are genuine stock Google/vendor components (a false positive), so it is
  cosmetic and off by default.

## v0.1.5

### Changed
- The masonic devise now sits below the first card (the hero) instead of between the header and the
  hero, so the header meets the hero directly and the faint seam under the top bar is gone (parity
  with KRINTEGRITY's layout).

## v0.1.4

The rename takeover, now released, plus a solid language menu and fourteen more languages.

### Changed
- **KriSUFS is now KriSUSFS**, after the kernel feature it drives. The module id is `krisusfs` and the
  data directory `/data/adb/krisusfs`. Installing it over KriSUFS takes your settings, lists, language
  and theme over, and the old module is removed at the reboot. The repository moved to
  `krilikd-factory/KriSUSFS`; old links lead there. If the settings cannot be copied, nothing old is
  deleted and the next install tries again. KriSUFS flashed next to KriSUSFS is switched off at boot.
- The language menu is a solid, opaque two-column grid (KriZygisk style). It no longer lets the hero
  and brand bleed through on the glass theme, where the WebView drops `backdrop-filter`, and taps lose
  their delay (`touch-action: manipulation`).

### Added
- The module's icon in KsuWebUI, WebUI X and similar apps.
- Fourteen more interface languages (the KriZygisk set): the WebUI now speaks Russian, English,
  Ukrainian, German, Spanish, French, Italian, Portuguese, Turkish, Indonesian, Vietnamese, Japanese,
  Korean, Simplified and Traditional Chinese.

### Fixed
- The name in the WebUI header fits on narrow screens.

## v0.1.3

WebUI redesign in the KRILIKD house style, plus a system status-bar fix.

### Added
- Masonic creed on the status page — an all-seeing eye in a radiant triangle beside the motto
  «Око Великого Архитектора бдит — KriSUSFS наблюдает» (RU/EN), with a live animated eye.

### Changed
- Bottom navigation reworked in the AutoSystemBoost style: a sliding pill indicator and
  duotone icons that fill on the active tab, keeping KriSUSFS's blur/translucency.
- Header brand mark redrawn as a finished eye seal (gradient iris, gold rim, masonic rays).
- `module.prop` in the house style (bold name with a leading dash, Dima_Krylov author,
  terse live-status description).

### Fixed
- The header no longer collides with the system status bar. Edge-to-edge is requested (so the
  bar takes the app background instead of a grey strip), and the top inset is floored
  (`max(env(safe-area-inset-top), 36px)`) so managers that report a zero inset still clear the
  status bar, while notch/punch-hole devices keep their real inset.

## v0.1.2

Boot-stage robustness pass. The late stage no longer couples the storage-independent
root-tell hiding to primary storage, and the `/sdcard` marker sweep now survives a
first unlock that lands later than the old 60 s window.

### Changed
- The kernel umount switch is left to the enabled module that declares it (KriZygisk), and the
  phantom-process limit to AutoSystemBoost; the WebUI names the owner.

### Fixed
- The late stage hides `/data/adb` and the other storage-independent traces **immediately** instead
  of behind the `/sdcard` wait: it is now split into part one (runs at once) and part two (the
  `/sdcard` sweep + watches). Before, a slow first unlock delayed `/data/adb` hiding by up to a minute.
- `/sdcard` cleaning survives a late unlock: on an FBE device primary storage mounts only after the
  first unlock, so the old 60 s wait gave up and the marker sweep + inotify watches never ran until
  the next reboot. Part two now waits generously for storage before that pass.
- The WebUI names the real size of the logcat switch: 256K, not 64K.
- `/sdcard` is kept clean after boot too: `remove_markers.sh` was installed without the execute bit, so the
  inotify watches could not run it and only the sweep at boot worked.

## v0.1.1

Tuning pass driven by a real OnePlus / ColorOS (Android 17, GKI android16-6.12,
KernelSU-Next 3.4.2, SUSFS v2.4.0) device probe. Tuned for the lightest
hiding posture: KernelSU **"Umount modules" OFF** + surgical SUSFS hiding
(no per-app umount storm; modules stay functional).

### Added
- **`cfg_hide_data_adb` (on):** hides `/data/adb` — the single most reliable
  app-visible root tell — via `add_sus_path_loop`. Costs nothing until probed.
- **`cfg_hide_zygisk_maps` (on):** auto `sus_map` for the stack's zygisk `.so`
  (KriZygisk et al.) so `/proc/self/maps` scanners don't see them.
- **`cfg_hide_module_mounts` (on, capability-aware):** `add_sus_mount` for the
  stack's own `/adb/…`-rooted bind mounts (incl. ASB binds on OEM `my_*`
  partitions) — pure `/proc/self/mountinfo` line-suppression, the mount stays
  live. Safe no-op if the installed susfs CLI lacks `add_sus_mount` (we never
  `sus_path` an OEM file — that breaks it and doesn't clear the line).
- **`cfg_hide_oplusex_overlays` (off):** optional cosmetic suppression of the
  ColorOS `oplusex` overlays that Native Detector lists as "inconsistent mount".
  They are a genuine **stock false positive**; off by default, and it too uses
  `add_sus_mount` (never a file-breaking `sus_path`).

### Changed
- **AVC spoof now drives the native KernelSU `avc_spoof` feature** (the lever
  that actually works on this kernel); the susfs `enable_avc_log_spoofing` call
  stays as a fallback for kernels that compile that feature instead.
- **uname spoof is now stable and KMI-consistent:** the spoofed `uname()` release
  keeps the real `android<rel>-<sublevel>` from `/proc/version` (a mismatched
  sublevel is itself a detector trigger) and is cached so it no longer drifts
  every boot — and no longer regenerates each boot on kernels whose
  `/proc/version` carries no `android<N>-<N>` token. Note: susfs `set_uname`
  patches only the `uname()` syscall, **not** `/proc/version` itself, so the
  kernel's localversion (e.g. `-KRILIKD`) stays there; it shares the full
  version + KMI, so KMI-level cross-checks pass, but clearing that last tell is a
  kernel `CONFIG_LOCALVERSION` matter, not KriSUSFS's.
- **Stack prop-deferral broadened:** props are deferred when KRINTEGRITY **or**
  its upstream property owners (`specter`, `playintegrityfork`) are present —
  but **not** `tricky_store` (keystore/TEE, not system properties).
- **Non-destructive susfs-CLI restore:** the CLI is restored only when missing,
  and upgraded in place only to gain `add_sus_mount` — never downgrading a
  richer manager-provided CLI.

## v0.1.0

First release — lean SUSFS root-hiding for KernelSU, in the KRILIKD house style.

### Added
- **Core SUSFS hiding, on by default:** sus-path / sus-path-loop / sus-map
  hiding, kernel umount of module mounts, `su_compat` / `selinux_hide` KernelSU
  features, uname spoofing (auto or custom), AVC-log spoofing, hiding sus mounts
  from non-root processes.
- **Hygiene, automatic:** removes the `..5.u.S` marker and KernelSU-manager
  package dirs from `/sdcard` and keeps them gone (inotify), hides
  `/data/local/tmp` and non-standard `/sdcard/Android` entries, hides the adb
  control socket, shrinks the logcat buffer.
- **Bootloader / property spoofing** (verified boot, `ro.debuggable`, tags/keys,
  security patch) — **deferred to KRINTEGRITY when it is installed**, so the
  stack never double-sets a property.
- **Masonic WebUI** (the all-seeing eye) in the AutoSystemBoost / KriZygisk /
  KRINTEGRITY visual language: three themes (dark / light / glass), RU + EN,
  a live status view, grouped toggles, and editors for custom sus-path /
  sus-map / kernel-umount lists.
- **Custom lists:** `custom_sus_path.txt`, `custom_sus_path_loop.txt`,
  `custom_sus_map.txt`, `custom_kernel_umount.txt` in `/data/adb/krisusfs`.

### Design
- **Install and forget:** sensible defaults; the WebUI is for tweaking only.
- **Light:** minimal background work (event-driven inotify, no polling).
- **Clean:** idempotent boot scripts, fresh logs each boot, tidy uninstall.
- **Part of the stack:** complements KRILIKD kernels, KriZygisk, ASB and
  KRINTEGRITY; disables competing SUSFS modules on install.

> 64-bit (arm64) KernelSU + a SUSFS-enabled kernel required.
