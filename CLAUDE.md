# personify

Personify: a VS Code extension with one panel to customize hotkeys, sidebar / editor / terminal colors and fonts, and JS/TS and Go syntax colors. One package with one runtime dependency (`jsonc-parser`); a webview panel, four commands and a status bar button. What the user sees is described in `README.md`: keep it in step with the panel and the catalog.

It moved here from the `github.com/yurii-bondar/vs-code-extensions` monorepo with its history and release tags.

| Path | What |
|---|---|
| `extension.ts` | only wires `activate()`: commands, the status bar button, disposables |
| `src/panel.ts` | `PersonifyPanel`: the one panel of the window, its HTML and CSP, the handler of its messages, import / export, snapshots |
| `src/protocol.ts` | what the panel and the host send each other, and `parseClientMessage` |
| `src/settings.ts` | VS Code settings behind the `Config` interface of `src/core/customizations.ts` |
| `src/keybindings.ts` | `KeybindingStore`: the user's `keybindings.json`, the default shortcuts and the command titles |
| `src/themes.ts` | `ThemeReader`: finds the active theme's file and caches its syntax colors |
| `src/catalog/` | plain data: what can be edited. `appearance.ts` (colors and settings), `syntax-jsts.ts` and `syntax-go.ts` (tokens, their scopes and the code sample) |
| `src/core/` | pure logic with no `vscode` import: `customizations.ts` (what is written to settings), `keybindings.ts` and `keybindingsFile.ts` (rows, edits, the file on disk), `profile.ts`, `snapshots.ts`, `themeSyntax.ts`, `json.ts` (narrowing helpers), `types.ts` |
| `media/main.ts`, `media/main.css` | the panel page; `media/globals.d.ts` brings it the types of `src/` |
| `test/` | `node --test` on `src/core/` and `src/protocol.ts` |
| `scripts/release.mjs` | builds, versions and tags a release (`rules/git.md`) |

**What Personify may write.** Only the color and setting keys of the catalog, semantic selectors of the catalog, and TextMate rules named `personify:…`; the panel and an imported profile are both held to that (`src/core/customizations.ts`). What the user wrote by hand is never removed. A new color, setting or token is one entry in `src/catalog/`; the panel draws it from there.

**`keybindings.json`** is edited as text with `jsonc-parser`, so comments and formatting survive. `KeybindingsFile` runs its writes one after another, writes a temporary file and renames it, follows a symlink, and saves a `.personify-backup` before the first write of a session. A file that could not be read or parsed is never overwritten. Edits by index check the command there again, in case the file changed meanwhile.

**Snapshots.** Import, Reset, Revert session and Restore take one first (`takeSnapshot`), so each can be undone. They live in `globalState` under `personify.snapshots`, the last ten; the prefs are under `personify.prefs`. Values saved by older versions must keep loading (`parseSnapshots`, `parsePrefs`).

**The panel** builds HTML from strings: everything that comes from the user, an extension or a file goes through `esc()`. The CSP allows only the extension's own styles and the script with the nonce: no inline styles or handlers. A page is rendered once, and a new state syncs values in place. Its colors come from the theme's `--vscode-*` variables. `extensionKind` is `ui`: in a remote window it runs on the local machine, where `keybindings.json` is.

## Build

Node 22.14 or newer. `npm ci`, then `npm run build | typecheck | lint | test`. TypeScript is strict (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`), compiled by `tsc` to `dist/` (git-ignored, `main` is `./dist/extension.js`) in two passes: `tsconfig.json` for the host and tests, `tsconfig.webview.json` for the panel (`dist/media/main.js`). `npm test` builds, then runs `node --test dist/test/*.test.js`. F5 runs the extension in a development window (build first).

There is no bundler: `jsonc-parser` ships in the `.vsix` as `node_modules/jsonc-parser`. A new file in the root ends up in the `.vsix` unless `.vscodeignore` lists it.

## Rules and skills

| File | Covers |
|---|---|
| `.claude/rules/git.md` | commit format, GitHub account, semantic-release behaviour (no manual version/CHANGELOG edits), no AI attribution |
| `.claude/rules/typescript.md` | strict tsconfig, no `any`, the boundaries of this repo, branded IDs |
| `.claude/rules/principles.md` | SOLID/KISS/DRY/YAGNI applied to the extension: thin `extension.ts`, injectable edges, disposables |
| `.claude/skills/ts-performance` | extension-host hot paths: cheap activation, no `*Sync` in the host, bursts of settings changes, the keybindings list, panel messaging |

`principles.md` and `typescript.md` apply to every `.ts`. `ts-performance` is loaded only for the hot paths listed in its description, and readability wins elsewhere.

The only git hook is husky's `commit-msg` (`.husky/commit-msg`), which strips AI-attribution trailers from commit messages. `npm install` activates it through the `prepare` script, so run it once after cloning. CI (`ci.yml`) and releases (`release.yml`) are paused (`workflow_dispatch` only): run the checks locally and verify PR titles by hand.

## Writing code

Hold every change to `typescript.md` and `principles.md`:
- Match the surrounding style (naming, comment density).
- Data from outside arrives as `unknown` and is narrowed once, at the boundary: settings, `keybindings.json`, profiles, theme files, `globalState`, panel messages. Downstream code sees one shape.
- Panel messages are typed in `src/protocol.ts`: a `ClientMessage` / `HostMessage` union, `parseClientMessage` on the host side, an exhaustive `switch` with a `never` default on both sides.
- Functions with 3+ positional parameters take an options object.
- Pure logic goes in `src/core/` and does not import `vscode`, so it is tested with `node --test` against the build. Edges (settings, files, the clock) come in as small interfaces or arguments. Keep `extension.ts` thin.
- No `*Sync` I/O in the extension host (`ts-performance`).
- Add a test in `test/` for logic changes.
- Delete dead code. No flags or parameters "for the future".
