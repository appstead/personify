# Аудит Personify, 2026-12-27

Гілка `feat/roadmap`, коміт `3709d59`, увесь репозиторій. Код не змінювався.

## Підсумок

| Id | Що зробити | Пріоритет | Тип | Оцінка |
|---|---|---|---|---|
| PERS-C1 | Не відновлювати workspace-налаштування знімка в іншому проєкті | Critical | Bug | M |
| PERS-C2 | Не видаляти під час відновлення ключі, яких старий знімок не знав | Critical | Bug | M |
| PERS-H1 | Не брати `personify.keybindingsPath` з налаштувань workspace | High | Security | S |
| PERS-H2 | Перевіряти весь запис, а не лише команду, у правках `keybindings.json` за індексом | High | Bug | M |
| PERS-M1 | Повертати тему у Revert session після відновлення знімка з темою | Medium | Bug | S |
| PERS-M2 | Не лишати Undo виконаним наполовину | Medium | Bug | M |
| PERS-M3 | Привести Reset у відповідність до обіцянки не чіпати написане вручну | Medium | Bug | M |
| PERS-M4 | Перевіряти значення імпортованого профілю за типами каталогу | Medium | Security | M |
| PERS-M5 | Визначати активну тему в режимі високого контрасту ОС | Medium | Bug | S |
| PERS-M6 | Записувати хоткеї правильно на розкладках QWERTZ, AZERTY, Dvorak | Medium | Bug | M |
| PERS-M7 | Виправити токени каталогу, які нічого не фарбують | Medium | Bug | S |
| PERS-M8 | Відкидати повідомлення після закриття панелі | Medium | Bug | S |
| PERS-M9 | Оновити dev-залежності з відомими вразливостями | Medium | Security | S |
| PERS-L1 | Додати semantic highlighting до Reset, наборів і профілів | Low | Bug | S |
| PERS-L2 | Не читати всі налаштування для кожного блоку теми | Low | Performance | S |
| PERS-L3 | Розділити `media/main.ts` на модулі сторінок | Low | Tech debt | M |
| PERS-L4 | Перевести діалог хоткея на `openDialog` | Low | Tech debt | S |
| PERS-L5 | Зберігати права файлу і прибирати тимчасовий файл після збою | Low | Bug | S |
| PERS-L6 | Обмежити шляхи з файлів тем папкою розширення | Low | Security | S |
| PERS-L7 | Прибрати `img-src` з CSP | Low | Security | S |
| PERS-L8 | Показувати зрозумілу помилку для файлу, який не є JSON | Low | Bug | S |

Разом: 2 Critical, 2 High, 9 Medium, 8 Low.

## Стан після виправлень

Усі 21 картку виконано 2026-12-27 на гілці `feat/roadmap`. Описи карток нижче лишились такими, як під час аудиту. Відхилення від запропонованого:

- **H1:** `scope: machine` не додано. У віддаленому вікні таке налаштування жило б на віддаленій машині, а Personify працює на локальній. Код читає лише значення з налаштувань користувача.
- **M1:** лічильник перемикань теми переїхав у `Customizations`; окремого тесту на `Backups` немає, перевірено у вікні VS Code.
- **M4:** перевіряється тип значення, а не межі повзунка й не список варіантів. Інакше профіль чи набір губив би те, що VS Code приймає, а панель не показує (наприклад, розмір 120).
- **M6:** на справжній QWERTZ- чи AZERTY-клавіатурі не перевірено.
- **M7:** токен `console` прибрано: його фарбує «Built-in classes». Збережене старе правило лишається в налаштуваннях, доки його не прибере Reset.
- **M9:** лишилось 36 вразливостей (12 high, 24 moderate) у dev-залежностях; critical немає. Їх закриє оновлення `semantic-release` до нової мажорної версії.
- **L1:** Import із Replace прибирає semantic highlighting, якщо у файлі його немає, як і будь-яке інше налаштування. Діалог це показує.

## Обсяг і метод

**Прочитано:** `extension.ts`, увесь `src/`, усі модулі `media/*.ts`, `scripts/release.mjs`, конфіги, workflows, хук, правила, README. Тести прочитано частково: головно ті, що стосуються запису.

**Запущено:**

| Перевірка | Результат |
|---|---|
| `npm run typecheck`, `npm run lint` | без помилок |
| `npm test` | 112 з 112 |
| `npm audit --omit=dev` | 0 вразливостей: у `.vsix` нічого вразливого не потрапляє |
| `npm audit` | 44 у dev-залежностях (1 critical, 12 high, 31 moderate) |
| Відтворення на збірці з `FakeConfig` / `FakeFs` і заглушкою `vscode` | C1, C2, H2, M1, M2, M3, M4, L1, L2 |
| Звірка каталогу з кодом VS Code 1.149.0 | див. нижче |
| Токенізація прикладів справжніми граматиками VS Code 1.149.0 | M7 |

**Звірка каталогу.** 112 зі 134 кольорів знайдено прямим пошуком реєстрації. Решта 22 – це `gitDecoration.*` (їх оголошує розширення git) і `terminal.ansi*` (їхні назви складаються в коді), тому пошук їх не бачить; помилок серед них не виявлено, але й окремо вони не підтверджені.

**Не перевірено:**
- панель у живому вікні VS Code: вигляд, доступність, справжній запис налаштувань;
- Windows і Linux;
- розкладки, відмінні від US (M6 виведено з коду);
- `media/main.css` прочитано лише вибірково;
- вміст `.vsix`: пакет не збирався;
- реальний час `getConfiguration()` (L2).

**Що зроблено добре.** Текст із налаштувань, файлів і розширень іде в HTML через `esc()`; місць без нього не знайдено. Ключі поза каталогом справді не записуються. Файл, який не вдалося прочитати, не перезаписується. `src/core/` не імпортує `vscode`, `any` немає.

---

## Critical

#### [PERS-C1] Не відновлювати workspace-налаштування знімка в іншому проєкті

- **Type:** Bug
- **Priority:** Critical
- **Labels:** `audit`, `core`, `snapshots`
- **Estimate:** M

**Problem** – Знімки лежать у `globalState`, спільному для всіх вікон, і містять налаштування рівня workspace. Але знімок не пам'ятає, з якого він проєкту. Якщо зробити його в проєкті A і відновити в проєкті B, у `.vscode/settings.json` проєкту B запишуться значення A, а всі інші керовані ключі там зникнуть разом із написаним вручну. Знімок, зроблений без відкритої папки, просто стирає ці ключі в B.

Відтворено: у B були `titleBar.activeBackground: #0000bb`, `my.own: #123456` і `editor.fontSize: 18`. Після відновлення знімка з A лишився тільки `titleBar.activeBackground: #aa0000`.

Повернути можна через Undo або автоматичний знімок, але користувач може не помітити зміни, а файл часто лежить у git.

**Locations**
- `src/core/snapshots.ts:13` – `SnapshotRecord` не має поля про workspace
- `src/backups.ts:74` – знімок зберігається без нього
- `src/backups.ts:109` – `putBack` відновлює обидва рівні
- `src/core/customizations.ts:413` – перевіряється лише те, що якийсь workspace відкритий

**Suggested fix**
1. Додати в `SnapshotRecord` необов'язкове `workspace: string | null` (URI файлу workspace або першої папки, як у `src/keybindings.ts:189`).
2. Відновлювати рівень workspace, лише коли URI збігається. Інакше відновити решту й сказати про це.
3. Старі знімки без поля вважати знімками невідомого проєкту: рівень workspace не чіпати.

**Acceptance criteria**
- [ ] Знімок проєкту A не змінює workspace-налаштувань проєкту B
- [ ] Те саме для знімка без workspace і знімка версії 0.2.0
- [ ] У тому самому проєкті відновлюються обидва рівні
- [ ] Тести на ці випадки, гейти зелені

#### [PERS-C2] Не видаляти під час відновлення ключі, яких старий знімок не знав

- **Type:** Bug
- **Priority:** Critical
- **Labels:** `audit`, `core`, `snapshots`, `compatibility`
- **Estimate:** M

**Problem** – Відновлення проходить по ключах *поточного* каталогу. Якщо ключа в знімку немає, він вважається незаданим і видаляється. Так само виглядає ключ, який додали в каталог пізніше.

Після 0.2.0 у каталозі з'явилися `editor.guides.bracketPairs`, `editor.inlayHints.enabled`, `editor.renderWhitespace`, `editor.wordWrap` і `editor.stickyScroll.enabled`. Користувач оновиться, відновить знімок від 0.2.0 і втратить ці налаштування, хоча Personify їх ніколи не записував. **Це варто виправити до наступного релізу.**

Набори мають ту саму ваду: `applyLook` викликає `importState` з `replace: true`, і ключі, яких набір не знав, видаляються. Набори ще не випущені, тож їхній формат можна виправити без міграції.

**Locations**
- `src/core/customizations.ts:417` – `writeIfChanged(key, snap[scope][key], scope)` для кожного ключа каталогу
- `src/core/customizations.ts:409` – `undefined` зникає під час збереження в JSON
- `src/core/customizations.ts:377` – те саме в `importState` з `replace`
- `src/core/setups.ts:40` – застосування набору

**Suggested fix**
1. Зберігати у знімку й наборі список ключів, які вони охоплюють.
2. Відновлювати лише ці ключі.
3. Для знімків без списку взяти зафіксований перелік ключів версії 0.2.0.

**Acceptance criteria**
- [ ] Знімок без `editor.wordWrap` у списку ключів не змінює це налаштування
- [ ] Ключ, який був відомий і незаданий, під час відновлення видаляється, як і зараз
- [ ] Те саме для наборів
- [ ] Тест зі знімком у форматі 0.2.0, гейти зелені

---

## High

#### [PERS-H1] Не брати `personify.keybindingsPath` з налаштувань workspace

- **Type:** Security
- **Priority:** High
- **Labels:** `audit`, `host`, `keybindings`
- **Estimate:** S

**Problem** – Налаштування не має `scope`, тож його може задати `.vscode/settings.json` клонованого репозиторію, а код читає значення, яке діє. Тоді хоткеї користувача мовчки йдуть в інший файл і не працюють. Personify також створить за вказаним шляхом файл із папками або перезапише там будь-який JSON-масив.

Не Critical, бо розширення не оголошує підтримки Restricted Mode і в недовіреному workspace не запускається. Панель показує шлях, але без попередження.

**Locations**
- `package.json:91` – оголошення без `scope`
- `src/keybindings.ts:62` – `getConfiguration('personify').get('keybindingsPath')`

**Suggested fix** – Читати `inspect('keybindingsPath')?.globalValue`. Додатково оголосити `"scope": "machine"`, щоб VS Code сам не приймав значення з workspace. `application` не підходить: значення має бути своїм у кожного профілю VS Code. Перед зміною `scope` перевірити запис із `useProfile` у віддаленому вікні.

**Acceptance criteria**
- [ ] Значення з `.vscode/settings.json` не змінює файл, який редагується
- [ ] Вибір профілю на сторінці Hotkeys працює, у віддаленому вікні теж

#### [PERS-H2] Перевіряти весь запис, а не лише команду, у правках `keybindings.json` за індексом

- **Type:** Bug
- **Priority:** High
- **Labels:** `audit`, `core`, `keybindings`
- **Estimate:** M

**Problem** – `checkEntry` порівнює лише `command`. Якщо в команди кілька хоткеїв поспіль, зсунутий індекс вказує на інший хоткей тієї самої команди, і перевірка це пропускає.

Найпростіший шлях – подвійний клік на 🗑: рядок лишається на екрані, доки не прийде новий список, тож іде друге повідомлення з тим самим індексом. Відтворено: з `a → x`, `b → x`, `c → y` два видалення рядка `a` лишили тільки `c → y`. Те саме станеться, якщо файл змінили поза Personify, а список ще не оновився.

**Locations**
- `src/core/keybindings.ts:127` – `checkEntry`
- `src/core/keybindings.ts:156`, `:164`, `:174` – `update`, `remove`, `restore`
- `src/core/types.ts:167` – `KeybindingEdit` не несе старих `key` і `when`
- `media/hotkeys.ts:445`, `:449` – кнопка не блокується після кліку

**Suggested fix** – Передавати в `update`, `remove` і `restore` ключ і `when`, які бачив користувач, і звіряти їх у `checkEntry`. Для записів, що відрізняються лише `args`, звіряти й `args`. У панелі блокувати кнопки рядка до наступного `keybindings`.

**Acceptance criteria**
- [ ] Два однакові `remove` поспіль видаляють один запис, другий дає помилку
- [ ] `update` і `restore` за зсунутим індексом нічого не змінюють
- [ ] Тест із двома хоткеями однієї команди, гейти зелені

---

## Medium

#### [PERS-M1] Повертати тему у Revert session після відновлення знімка з темою

- **Type:** Bug
- **Priority:** Medium
- **Labels:** `audit`, `host`, `snapshots`
- **Estimate:** S

**Problem** – Revert session повертає тему, лише якщо змінився лічильник `themeSwitches`. Його збільшує тільки `applySetup`, а відновлення знімка з темою – ні. Відтворено: на старті тема B, відновлення знімка ввімкнуло A, після Revert session лишилася A.

**Locations**
- `src/backups.ts:110` – `putBack` змінює тему без лічильника
- `src/backups.ts:133` – єдине місце, де він росте
- `src/backups.ts:102` – рішення за лічильником

**Suggested fix** – Збільшувати лічильник там, де тема справді записується. `Backups` тягне `vscode`, тому тестів не має; логіку відновлення варто винести в `src/core/`.

**Acceptance criteria**
- [ ] Після відновлення знімка з темою Revert session повертає початкову тему
- [ ] Тема, яку користувач змінив сам, не чіпається
- [ ] Тест на обидва випадки

#### [PERS-M2] Не лишати Undo виконаним наполовину

- **Type:** Bug
- **Priority:** Medium
- **Labels:** `audit`, `core`, `undo`
- **Estimate:** M

**Problem** – Крок з налаштуваннями і хоткеями (імпорт, відновлення) скасовується по черзі: спершу налаштування, потім файл. Якщо `keybindings.json` змінили зовні, налаштування вже відкочені, а панель каже «this step cannot be undone». Крок при цьому видалено, повторити не можна. Відтворено.

**Locations**
- `src/core/edits.ts:68` – крок знімається до спроби
- `src/core/edits.ts:70` – налаштування відкочуються до перевірки файлу
- `src/core/keybindingsFile.ts:86` – перевірка файлу

**Suggested fix** – Перед записом перевірити обидві частини. Для цього додати до `JournaledSettings` і `JournaledFile` перевірку, що нічого не змінилося зовні.

**Acceptance criteria**
- [ ] Якщо файл змінили зовні, налаштування лишаються як були
- [ ] Кроки під ним досі можна скасувати
- [ ] Тест на змішаний крок зі зміненим файлом

#### [PERS-M3] Привести Reset у відповідність до обіцянки не чіпати написане вручну

- **Type:** Bug
- **Priority:** Medium
- **Labels:** `audit`, `core`, `ux`
- **Estimate:** M

**Problem** – `CLAUDE.md` каже, що написане вручну ніколи не видаляється, а картка Reset – що видаляється лише записане Personify. Насправді Reset прибирає всі ключі каталогу. `editor.fontSize`, який користувач роками тримав у `settings.json`, теж зникає (відтворено). README формулює м'якше: «the keys it manages».

Те саме роблять Reset на сторінках, Import із Replace і перемикання набору. Undo і знімок це повертають.

**Locations**
- `src/core/customizations.ts:373`, `:377`, `:392` – видалення за ключем каталогу
- `media/profiles.ts:49`, `:203` – текст про «Personify wrote»
- `test/customizations.test.ts:83` – тест із назвою «resetAll keeps hand-written settings» перевіряє лише ключ поза каталогом

**Suggested fix** – Рекомендую чесний текст: «Removes every color, font and syntax setting on these pages, including ones you wrote by hand», плюс список того, що зникне, як у діалозі імпорту. Стежити за походженням кожного значення складніше й ненадійно. `CLAUDE.md` і назву тесту уточнити.

**Acceptance criteria**
- [ ] Діалог Reset показує, що саме буде видалено
- [ ] Тексти панелі, README і `CLAUDE.md` кажуть одне й те саме

#### [PERS-M4] Перевіряти значення імпортованого профілю за типами каталогу

- **Type:** Security
- **Priority:** Medium
- **Labels:** `audit`, `core`, `import`
- **Estimate:** M

**Problem** – Ключі профілю фільтруються, а значення майже ні. З файлу записалося: `editor.fontSize: "huge"`, `editor.cursorStyle: 42`, `editor.minimap.enabled: "yes"`, колір `"not a color"` і правило `personify:x` зі `scope: 5` та сторонніми полями. Каталог знає тип, межі й варіанти кожного налаштування, але їх ніхто не звіряє.

Чужі ключі так не пройдуть, шкода обмежена зіпсованими значеннями. Проте це порушує правило звужувати недовірені дані на межі.

**Locations**
- `src/core/profile.ts:110` – `parseCustomization`
- `src/core/json.ts:13` – `settingValue` приймає будь-який примітив
- `src/core/customizations.ts:387` – правило з файлу пишеться цілим об'єктом

**Suggested fix** – Додати в `src/core/` перевірку значення за елементом каталогу (число в межах, варіант зі списку, рядок, булеве). Колір перевіряти як hex. Правила збирати заново з `name`, `scope`, `foreground`, `fontStyle`. Зважити, що набори теж проходять через `parseCustomization`, а користувач міг вручну задати число поза межами повзунка.

**Acceptance criteria**
- [ ] Наведені вище значення відкидаються
- [ ] Профілі й набори з правильними значеннями імпортуються без змін
- [ ] Тести на кожен тип налаштування

#### [PERS-M5] Визначати активну тему в режимі високого контрасту ОС

- **Type:** Bug
- **Priority:** Medium
- **Labels:** `audit`, `host`, `themes`
- **Estimate:** S

**Problem** – Коли в ОС увімкнено високий контраст, VS Code бере тему з `workbench.preferredHighContrastColorTheme` або `…HighContrastLightColorTheme`. Відповідне налаштування `window.autoDetectHighContrast` увімкнене за замовчуванням. `activeTheme()` про це не знає і повертає `workbench.colorTheme`. З «Current theme» кольори пишуться в блок неактивної теми й нічого не змінюють.

Поведінку VS Code звірено з кодом 1.149.0 (`getColorThemeSettingId`), у живому вікні не перевірено.

**Locations**
- `src/themes.ts:22` – `activeTheme`
- `src/themes.ts:19` – `THEME_NAME_KEYS` без цих ключів
- `src/backups.ts:147` – попередження набору про системну тему

**Suggested fix** – Врахувати обидва ключі. API не каже, чи високий контраст увімкнено саме в ОС, тому, коли `kind` – високий контраст, а `workbench.colorTheme` вказує на звичайну тему, брати preferred-ключ. Вибір винести в чисту функцію.

**Acceptance criteria**
- [ ] У високому контрасті ОС панель показує справжню назву теми
- [ ] Вручну вибрана контрастна тема визначається, як і раніше
- [ ] Тест на чисту функцію

#### [PERS-M6] Записувати хоткеї правильно на розкладках QWERTZ, AZERTY, Dvorak

- **Type:** Bug
- **Priority:** Medium
- **Labels:** `audit`, `ui`, `keybindings`
- **Estimate:** M
- **Confidence:** low – треба натиснути Ctrl+Z на німецькій розкладці й порівняти з «Record Keys» у VS Code

**Problem** – Клавіша береться з `e.code`, тобто за місцем на US-клавіатурі. VS Code читає літеру в `keybindings.json` за поточною розкладкою. На QWERTZ клавіша Z має код `KeyY`, тож запишеться `ctrl+y`, а спрацює це від іншої клавіші. На українській розкладці поточний підхід правильний, його треба зберегти.

**Locations**
- `media/keyLabels.ts:18`, `:20` – клавіша з `e.code`

**Suggested fix** – Брати `e.key`, коли це латинська літера, інакше `e.code`. З Alt на macOS `e.key` стає символом (`œ`), тож там теж потрібен запасний варіант. Знаки на кшталт `;` перевірити окремо: для них у VS Code є форма `[Semicolon]`. Логіку винести в `src/core/keys.ts`.

**Acceptance criteria**
- [ ] QWERTZ, AZERTY й українська розкладка дають той самий хоткей, що й VS Code
- [ ] Alt-комбінації на macOS записуються, як зараз
- [ ] Тести з парами `code` / `key`

#### [PERS-M7] Виправити токени каталогу, які нічого не фарбують

- **Type:** Bug
- **Priority:** Medium
- **Labels:** `audit`, `catalog`, `syntax`
- **Estimate:** S

**Problem** – Приклади каталогу прогнано через граматики VS Code 1.149.0:

- **JS/TS `console`**: scope-ів `support.class.console` і `support.function.console` у граматиках немає, семантичного селектора теж. Колір зберігається, панель його показує, а в редакторі нічого не змінюється. Насправді `console` – це `variable.other.object`.
- **Go «Function calls»**: шукає `support.function`, а граматика дає `entity.name.function.support.go`. Без семантичних токенів gopls колір не діє. До того ж виклики фарбує «Function declarations», бо його `entity.name.function` підходить і їм.

Ще кілька scope-ів у граматиках не знайдено (наприклад, `support.variable.object.process` і `support.function.node` в JS/TS, `keyword.import` у Go), але їхні токени мають інші робочі scope-и.

**Locations**
- `src/catalog/syntax-jsts.ts:82` – `node.console`
- `src/catalog/syntax-go.ts:40`, `:41` – `fn.decl`, `fn.call`

**Suggested fix** – Для Go додати у `fn.call` scope `entity.name.function.support`: він специфічніший за `fn.decl` і переможе. `node.console` прибрати або чесно написати в підказці, що старі граматики його мають. Прибирання має лишити читабельними збережені правила `personify:jsts/node.console`.

**Acceptance criteria**
- [ ] Колір «Function calls» у Go змінює `fmt.Printf` без gopls, а декларації лишаються своїми
- [ ] Кожен токен прикладу або знаходить scope у граматиці, або має семантичний селектор

#### [PERS-M8] Відкидати повідомлення після закриття панелі

- **Type:** Bug
- **Priority:** Medium
- **Labels:** `audit`, `host`, `reliability`
- **Estimate:** S

**Problem** – Після закриття панелі доступ до `panel.webview` кидає «Webview is disposed» (перевірено в коді VS Code 1.149.0). `post` цього не враховує. Якщо закрити панель, поки вантажаться хоткеї чи тема, `post` кидає, `catch` викликає `toast`, той кидає знову, і виходить необроблений reject. Правило `errors.md` вимагає такі результати відкидати.

Гірше, коли справжня помилка запису стається після закриття: користувач про неї не дізнається.

**Locations**
- `src/panel.ts:158` – `post` без перевірки
- `src/panel.ts:235` – `toast` усередині `catch`
- `src/panel.ts:102`, `:105`, `:145` – `void` перед промісами, які можуть упасти

**Suggested fix** – Завести прапорець `disposed`, ставити його в `dispose()`, у `post` повертатися одразу. Помилку запису після закриття показувати через `vscode.window.showErrorMessage`.

**Acceptance criteria**
- [ ] Закриття панелі під час завантаження не лишає помилок у журналі extension host
- [ ] Помилка запису після закриття видима користувачу

#### [PERS-M9] Оновити dev-залежності з відомими вразливостями

- **Type:** Security
- **Priority:** Medium
- **Labels:** `audit`, `dependencies`
- **Estimate:** S

**Problem** – `npm audit` знаходить 44 вразливості в інструментах розробки: critical у `cross-spawn`, high у `tar`, `cheerio`, `parse5` та інших. Користувачам вони не потрапляють, але працюють на машині, де збирається реліз.

**Locations**
- `package.json:102` – `devDependencies`
- `package-lock.json` – зафіксовані версії

**Suggested fix** – Запустити `npm audit fix` без `--force`: за даними npm, це закриває `cross-spawn`, `cheerio`, `parse5` і попередження `typescript-eslint`. Не запускати `--force`: він відкотить `semantic-release` з 25 до 21. Решта (`tar` усередині `npm`) чекає оновлення `semantic-release`.

**Acceptance criteria**
- [ ] `npm audit` не показує critical
- [ ] Гейти й `npm run release:build -- --dry-run` проходять

---

## Low

#### [PERS-L1] Додати semantic highlighting до Reset, наборів і профілів

- **Type:** Bug
- **Priority:** Low
- **Labels:** `audit`, `core`
- **Estimate:** S

**Problem** – Панель записує `editor.semanticHighlighting.enabled`, але Reset його лишає (відтворено), а набори й експорт не зберігають. Після перемикання набору кольори коду можуть відрізнятися від збережених. Знімки ключ містять.

**Locations**
- `src/core/customizations.ts:352` – `exportState` без ключа
- `src/core/customizations.ts:399` – `resetAll`

**Suggested fix** – Додати необов'язкове поле в `Customization` і врахувати його в `exportState`, `importState` та `diffProfile`. Старі файли без поля значення не змінюють.

**Acceptance criteria**
- [ ] Reset прибирає значення, набір і профіль його переносять
- [ ] Старий профіль без поля не змінює налаштування

#### [PERS-L2] Не читати всі налаштування для кожного блоку теми

- **Type:** Performance
- **Priority:** Low
- **Labels:** `audit`, `core`, `performance`
- **Estimate:** S
- **Confidence:** low – час із реальним `getConfiguration()` не виміряно

**Problem** – Один `pushState` робить 405 читань налаштувань, із 5 блоками тем 870, із 20 блоками 2265. Кожне читання викликає `getConfiguration()` наново, і це повторюється, поки тягнуть колір (раз на 150 мс). Причина росту: `colorCount` бере повний `exportState` з усіма налаштуваннями, а потрібні лише кольори й правила.

**Locations**
- `src/core/customizations.ts:320` – `colorCount`
- `src/core/customizations.ts:294` – `overrides` вдруге рахує `appearanceState`
- `src/settings.ts:6` – `getConfiguration()` на кожне читання

**Suggested fix** – Спершу виміряти `pushState` у вікні розробки. Рахувати кольори прямо з блоку без `appearanceState`.

**Acceptance criteria**
- [ ] Кількість читань не росте на 90 із кожним блоком теми
- [ ] Час `pushState` до і після наведено в PR

#### [PERS-L3] Розділити `media/main.ts` на модулі сторінок

- **Type:** Tech debt
- **Priority:** Low
- **Labels:** `audit`, `ui`
- **Estimate:** M

**Problem** – 1322 рядки: каркас, Appearance, Syntax, спливне вікно токена, Custom scopes і обробка повідомлень. `wireSyntax` займає близько 140 рядків. Інші сторінки вже мають свої модулі.

**Locations**
- `media/main.ts:286` – Appearance
- `media/main.ts:699` – Syntax
- `media/main.ts:1085` – `wireSyntax`

**Suggested fix** – Окремими комітами `refactor` винести `appearance.ts`, `syntax.ts`, `tokenPopover.ts` і `customScopes.ts`. У `main.ts` лишити каркас і `switch` повідомлень.

**Acceptance criteria**
- [ ] Поведінка не змінилася, гейти зелені після кожного кроку
- [ ] `CLAUDE.md` описує нові модулі

#### [PERS-L4] Перевести діалог хоткея на `openDialog`

- **Type:** Tech debt
- **Priority:** Low
- **Labels:** `audit`, `ui`
- **Estimate:** S

**Problem** – `openRecorder` має власні фон, Esc, клік поза вікном і закриття, хоча це робить `openDialog`. Правки однієї версії не доходять до іншої: наприклад, у цього діалогу немає `aria-label`.

**Locations**
- `media/hotkeys.ts:471` – `openRecorder`
- `media/dialog.ts:13` – `openDialog`

**Suggested fix** – Використати `openDialog`, повертаючи `false` з `onAction`, коли ввід неповний. Врахувати, що Esc у полі запису зупиняє запис, а не закриває вікно.

**Acceptance criteria**
- [ ] Логіка фону й Esc існує в одному місці
- [ ] Esc під час запису не закриває діалог

#### [PERS-L5] Зберігати права файлу і прибирати тимчасовий файл після збою

- **Type:** Bug
- **Priority:** Low
- **Labels:** `audit`, `core`, `keybindings`
- **Estimate:** S

**Problem** – `keybindings.json` замінюється новим файлом, тож права на кшталт `0600` стають стандартними. Якщо `rename` не вдався, поруч лишається `keybindings.json.personify-tmp`.

**Locations**
- `src/core/keybindingsFile.ts:116` – запис і перейменування
- `src/keybindings.ts:40` – `writeFile` без `mode`

**Suggested fix** – Перенести права з наявного файлу на тимчасовий, а після помилки видалити його. Для цього розширити `FileSystem` на потрібні операції.

**Acceptance criteria**
- [ ] Права `0600` лишаються після правки
- [ ] Після збою `rename` тимчасового файлу немає, оригінал цілий

#### [PERS-L6] Обмежити шляхи з файлів тем папкою розширення

- **Type:** Security
- **Priority:** Low
- **Labels:** `audit`, `core`, `themes`
- **Estimate:** S

**Problem** – `include`, `tokenColors` і `contributes.themes[].path` можуть містити `../../…`, і Personify прочитає файл поза папкою розширення. `security.md` вимагає перевіряти такі шляхи. Реальна шкода мала: вміст нікуди не надсилається, з нього беруться лише кольори.

**Locations**
- `src/core/themeSyntax.ts:83`, `:84` – `include` і `tokenColors`
- `src/themes.ts:45` – шлях із `package.json`

**Suggested fix** – Передавати в `loadTheme` корінь розширення й відхиляти шляхи поза ним із `problem: 'unreadable'`.

**Acceptance criteria**
- [ ] `include` за межі розширення не читається
- [ ] Вбудовані теми з `./dark_modern.json` працюють

#### [PERS-L7] Прибрати `img-src` з CSP

- **Type:** Security
- **Priority:** Low
- **Labels:** `audit`, `panel`
- **Estimate:** S

**Problem** – CSP дозволяє зображення з розширення і `data:`, але сторінка їх не використовує: ні `<img>`, ні `url(…)` у `media/` немає. Правила дозволяють зображення лише з розширення.

**Locations**
- `src/panel.ts:501` – `img-src ${webview.cspSource} data:`

**Suggested fix** – Прибрати `img-src`: діятиме `default-src 'none'`.

**Acceptance criteria**
- [ ] У консолі webview немає порушень CSP на жодній сторінці

#### [PERS-L8] Показувати зрозумілу помилку для файлу, який не є JSON

- **Type:** Bug
- **Priority:** Low
- **Labels:** `audit`, `panel`, `import`
- **Estimate:** S

**Problem** – Для зіпсованого файлу імпорт показує сире повідомлення `JSON.parse`, а не «This file is not a Personify profile.».

**Locations**
- `src/panel.ts:419` – `JSON.parse` без обробки

**Suggested fix** – Помилку розбору перетворювати на те саме повідомлення з порадою експортувати профіль ще раз.

**Acceptance criteria**
- [ ] Не-JSON і JSON іншого формату дають зрозуміле повідомлення

---

## Порядок робіт

1. До наступного релізу: C2, C1, H2, H1. C1 і C2 змінюють той самий формат знімка, їх краще робити разом.
2. Далі невеликі виправлення: M1, M7, M8, M9.
3. L3 – перед наступними великими змінами панелі.
