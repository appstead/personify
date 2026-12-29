# Personify

![The word Personify spelled with keycaps; the O is a violet key with a mustache and a red beret. Make VS Code yours.](docs/images/hero.jpg)

One panel to make VS Code yours: hotkeys, sidebar / editor / terminal look, and syntax colors for JS/TS/Node.js, Go, Python, HTML, CSS, JSON, YAML and Markdown.

Open it with **Personify: Open** (Command Palette) or the **🎨 Personify** button in the status bar.

## Pages

The rail on the left lists every page with how much you changed there; the top bar holds **Find anything**, which searches every setting, token and command, **Undo** for your last change (Cmd/Ctrl+Z works too), **Save to** and **Apply to**. The panel takes its colors from your theme, light and high contrast included, and collapses the rail to icons when it is narrow.

- **Hotkeys**: search by command, key or `when`, or press keys to search by shortcut. Filters: changed by me, conflicts, removed, commands without a shortcut. Click a shortcut to record a new one right in its row (chords too); edit or remove defaults, restore them, reset a command. Each shortcut that shares keys with another says which one runs, chords included. **Args…** changes the arguments of a shortcut, or makes it run several commands one after another. With VS Code profiles, choose whose `keybindings.json` to edit.

  ![The Hotkeys page: the shortcuts changed by the user, one of them saying which command it runs instead of](docs/images/hotkeys.png)

- **Appearance**: Sidebar, Editor, Terminal and Window (title bar, status bar, buttons, fields, notifications) with colors (with alpha), font family / size / weight, line height, letter spacing, cursor, ANSI palette and more. A live preview drawn with your theme and your changes shows where each setting lands (hover a setting, or click the preview to find one), and **Changed in …** lists every change with a reset button. A value that is overridden elsewhere says where, and text that is hard to read on its background gets a **Fix**. The font list marks the fonts you do not have. **Color of this project** paints the bars of one workspace, so its window is easy to spot.

  ![The Appearance page: editor fonts and colors next to a live preview and the list of changes](docs/images/appearance.png)

- **Syntax colors**: JS/TS (including Node.js globals and JSX), Go, Python, HTML, CSS, JSON, YAML and Markdown, about 180 token kinds. Click a token in the sample to style it on the spot: color presets, hex, bold / italic / underline / strikethrough, then **Use in all languages** if you like. **Take from a theme…** copies the syntax colors of another installed theme and leaves yours as it is; the Terminal page does the same for the 16 ANSI colors. **Custom scopes** styles any TextMate scope, with suggestions and the rule shown as chips; **⌖ Inspect token** opens VS Code's scope inspector.

  ![The Syntax colors page: a function name clicked in the sample, with presets, a color and font styles to choose from](docs/images/syntax.png)

- **My palette**: every color you have picked and where it is used. Change one and it changes everywhere.

  ![My palette: each color with the places it is used in](docs/images/palette.png)

- **Profiles & backup**: **Setups** save your colors, fonts and the VS Code theme under a name; switch with one click or with **Personify: Switch Setup**. **Colors per theme** copies, moves or clears what you keep for one theme. Export a JSON profile; import one after seeing what Merge or Replace would add, change and remove, with shortcuts from another system converted between Cmd and Ctrl. What changes a lot takes a snapshot first (the last ten are kept, and the ones you name), so it can be undone from the **Snapshots** list.

  ![Profiles & backup in a light setup: saved setups, colors per theme and snapshots](docs/images/profiles.png)


## Where settings go

Everything is written to the regular VS Code JSON files, nothing hidden:

| What | File | Key |
| --- | --- | --- |
| UI colors | `settings.json` | `workbench.colorCustomizations` |
| Syntax colors | `settings.json` | `editor.tokenColorCustomizations.textMateRules` (rules named `personify:…`) + `editor.semanticTokenColorCustomizations.rules` |
| Fonts etc. | `settings.json` | `editor.fontSize`, `terminal.integrated.fontFamily`, … |
| Hotkeys | `keybindings.json` | standard entries; removing a default adds a `-command` entry |
| Theme | user `settings.json` | `workbench.colorTheme`, only when you apply a setup or restore a snapshot that has a theme |

- **Save to** chooses user settings or the workspace's `.vscode/settings.json`.
- A snapshot puts workspace settings back only in the project it was taken in. One from version 0.2.0 does not say which that was, so it restores your user settings and shortcuts only.
- Setups always use your user settings, and a project's color always goes to the workspace.
- **Apply to → Current theme** nests values under `"[Theme name]"`.
- `keybindings.json` is edited in place with comments kept; a copy `keybindings.json.personify-backup` is saved before the first change of each session.
- Personify only touches its own rules and the colors, settings and token kinds listed on its pages. **Reset**, importing with **Replace** and switching a setup clear those even when you wrote them by hand; the first two list what goes away, and all take a snapshot first. Everything else in your files stays as it is.

## Known limits

- VS Code has no separate font family/size for the sidebar; only the window zoom level (offered in the Sidebar section).
- Go token scopes follow VS Code's built-in Go grammar. Semantic colors for Go need `"gopls": { "ui.semanticTokens": true }`.
- Python scopes follow the built-in grammar too; semantic colors need an extension that provides them, such as Pylance.
- With a non-default VS Code profile, choose it on the Hotkeys page, or set `personify.keybindingsPath` to its `keybindings.json`.
- A setup cannot switch the theme while VS Code takes it from the system (`window.autoDetectColorScheme`, or high contrast with `window.autoDetectHighContrast`); Personify says so and offers to apply the rest.
- VS Code does not tell extensions the TextMate scopes of a token, so the scope inspector is VS Code's own window, and Custom scopes cannot count matches in your files.
- Code in the previews is colored like the editor: your theme's token colors (read from the installed theme file), your own `editor.tokenColorCustomizations`, then Personify's. Two approximations: semantic colors are applied by token kind, not by analysing code, and themes that still ship a `.tmTheme` file are not read (their tokens are dimmed instead).

## Develop

Open this folder in VS Code and press F5. Package: `npx @vscode/vsce package`, then install the `.vsix`.
