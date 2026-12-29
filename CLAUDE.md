# personify

Personify: a VS Code extension with one panel to customize hotkeys, sidebar / editor / terminal / window colors and fonts, and syntax colors for eight languages. One package with one runtime dependency (`jsonc-parser`); a webview panel, five commands and a status bar button. What the user sees is described in `README.md`: keep it in step with the panel and the catalog.

It moved here from the `github.com/yurii-bondar/vs-code-extensions` monorepo with its history and release tags.

| Path | What |
|---|---|
| `extension.ts` | only wires `activate()`: commands, the status bar button, disposables |
| `src/panel.ts` | `PersonifyPanel`: the one panel of the window, its HTML and CSP, the handler of its messages, import / export, snapshots |
| `src/protocol.ts` | what the panel and the host send each other, and `parseClientMessage` |
| `src/settings.ts` | VS Code settings behind the `Config` interface of `src/core/customizations.ts` |
| `src/backups.ts`, `src/switchSetup.ts` | `Backups`: snapshots and saved setups, and switching to one with its theme; the Switch Setup command |
| `src/keybindings.ts` | `KeybindingStore`: the user's `keybindings.json`, the default shortcuts and the command titles |
| `src/themes.ts` | the active and the installed themes; `ThemeReader` finds a theme's file and caches its colors |
| `src/catalog/` | plain data: what can be edited. `appearance.ts` (colors and settings), `syntax-*.ts` (a language's tokens, their scopes and the code sample), `tokenKinds.ts` (which tokens mean the same across languages), `contrast.ts` (which background each text color is read on) |
| `src/core/` | pure logic with no `vscode` import. What the page also imports (`keys`, `style`, `conflicts`, `search`, `color`, `palette`, `projectColor`, `takeTheme`, `sequence`, `fonts`) imports only other such modules, with `.js`. The rest: `customizations.ts` (what is written to settings), `activeTheme.ts` (which setting names the active theme), `keybindings.ts` and `keybindingsFile.ts` (rows, edits, the file on disk), `profile.ts`, `parseCustomization.ts` (which values of a profile or a setup are taken), `snapshots.ts`, `themeSyntax.ts`, `json.ts` (narrowing helpers), `types.ts` |
| `media/` | the panel page, as ES modules: `main.ts` (the shell and the messages from the host), `state.ts` (state and messages to it), `appearance.ts` with `appearancePreview.ts`, `syntax.ts` with `tokenPopover.ts`, `customScopes.ts` and `tokenStyle.ts`, `rows.ts` and `counts.ts` (what the pages share), a module per other page, dialog or control; `globals.d.ts` brings it the types of `src/` |
| `test/` | `node --test` on `src/core/` and `src/protocol.ts` |
| `docs/images/`, `docs/brand/` | the pictures of `README.md`, the social preview, and what they and the icon are made with |
| `scripts/release.mjs` | builds, versions and tags a release (`rules/git.md`) |

**What Personify may write.** Only the color and setting keys of the catalog, semantic selectors of the catalog, and TextMate rules named `personify:…`; the panel and an imported profile are both held to that (`src/core/customizations.ts`). Two keys have a narrow method of their own: `workbench.colorTheme`, only when a setup is applied or a snapshot that holds a theme is restored, and `personify.keybindingsPath`, when a VS Code profile is chosen. Whatever is outside the catalog is never touched. Reset, Replace, a setup and clearing a theme's colors remove the catalog's keys also when the user wrote them by hand: always after a snapshot, and Reset and Import list them first. A new color, setting or token is one entry in `src/catalog/`; the panel draws it from there.

**`keybindings.json`** is edited as text with `jsonc-parser`, so comments and formatting survive. `KeybindingsFile` runs its writes one after another, writes a temporary file and renames it, follows a symlink, and saves a `.personify-backup` before the first write of a session. A file that could not be read or parsed is never overwritten. Edits by index check the command there again, in case the file changed meanwhile.

**Undo.** Every edit runs inside `edits.run` (`src/core/edits.ts`), which records what it changed in the settings and in `keybindings.json` as one step. A write outside it cannot be undone. Many changes from the page go as one `batch` message.

**Snapshots and setups.** What changes a lot (Import, Reset, Revert session, Restore, a setup, copying or clearing a theme's colors) takes a snapshot first (`takeSnapshot`). They live in `globalState`: `personify.snapshots` (the last ten, and the ones the user named), `personify.setups` and `personify.prefs`. Values saved by older versions must keep loading (`parseSnapshots`, `parseSetups`, `parsePrefs`). A setup is saved from and applied to the user settings, whatever Save to says; a project color always goes to the workspace.

**The panel** builds HTML from strings: everything that comes from the user, an extension or a file goes through `esc()`. The CSP allows only the extension's own styles and the script with the nonce: no inline styles or handlers. A page is rendered once, and a new state syncs values in place. Its colors come from the theme's `--vscode-*` variables. `extensionKind` is `ui`: in a remote window it runs on the local machine, where `keybindings.json` is.

## Commands

Node 22.14 or newer. `npm ci` once after cloning (it also activates the git hook), then F5 to run the extension in a development window (build first).

**Gates**: "run the gates" in a rule or a skill means exactly this list, in this order. CI (`ci.yml`) and releases (`release.yml`) are paused (`workflow_dispatch` only), so they run locally.

| Gate | Command |
|---|---|
| typecheck | `npm run typecheck` |
| lint | `npm run lint` |
| build and test | `npm test` · one file: `npm run build && node --test dist/test/<name>.test.js` |

TypeScript is strict (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`), compiled by `tsc` to `dist/` (git-ignored, `main` is `./dist/extension.js`) in two passes: `tsconfig.json` for the host and tests, `tsconfig.webview.json` for the panel, as ES modules (`dist/webview/media/main.js`).

There is no bundler: `jsonc-parser` ships in the `.vsix` as `node_modules/jsonc-parser`. A new file in the root ends up in the `.vsix` unless `.vscodeignore` lists it.

## Workflow settings

The rules and skills read these values. Change them here, never inside a skill.

| Setting | Value |
|---|---|
| Default branch, remote | `main`, `origin` |
| Protected branches | `main` |
| Branch names | `feat/<short-name>`, `fix/<short-name>` |
| Commit format | Conventional Commits, `type(scope): summary` (`rules/git.md`) |
| AI attribution in commits and PRs | none |
| Issue tracker | none; planned work is in `ROADMAP.md` |
| Testing policy | `with-change`: a change of logic ships with a test |
| Test placement | `test/<module>.test.ts` |
| Coverage checker | none |
| Versioning | by commit types, written by the release script, never by hand (`rules/versioning.md`) |
| Reports and plans | `docs/audits/`, `docs/plans/` |
| Human language | English for code, comments, UI text, commits and PRs |

## Rules

Claude Code loads `.claude/rules/*.md` by itself; a rule with `paths:` loads only while matching files are in play. Other agents: read the matching files before a task.

| Rule | Loaded | Covers |
|---|---|---|
| `ai-rules.md` | always | rule priority, how to work, facts over guesses, scope, safety, honest reporting |
| `principles.md` | always | SOLID/KISS/DRY/YAGNI applied to the extension: thin `extension.ts`, injectable edges, disposables |
| `typescript.md` | always | strict tsconfig, no `any`, the boundaries of this repo, branded IDs |
| `refactoring.md` | always | refactor and feature apart |
| `git.md` | always | commits, GitHub account, semantic-release behaviour, no AI attribution |
| `comments.md` | source files | why-only comments, their length and form |
| `errors.md` | source files | expected and unexpected failures, writes in a row |
| `security.md` | source files, `package.json`, CI | what is untrusted, what may be written, the panel's HTML and CSP |
| `testing.md` | `test/` | what is tested and what a good test is |
| `versioning.md` | version files | which change is a patch, a minor or a major |

Personal, machine-only preferences (git-ignored, optional; see `AI_PERSONAL_RULES.local.example.md`):
@AI_PERSONAL_RULES.local.md

## Skills

`.claude/skills/<name>/SKILL.md`. A shorthand typed by the user runs its skill.

| Shorthand | Skill | Does |
|---|---|---|
| `sbc` | `switch-branch-commit` | uncommitted work onto a new branch, in logical commits; no push |
| `rmc` | `resolve-merge-conflicts` | resolves conflicts by intent, then runs the gates |
| `dmmb` | `delete-merged-branches` | finds merged branches, deletes them after confirmation |
| `ca [path]` | `code-audit` | read-only audit, as cards in `docs/audits/` |
| `wt` | `write-tests` | the tests the current branch is missing, plan first |
| `tp <task>`, `tpmd <task>` | `task-plan` | an implementation plan, in the chat or in `docs/plans/` |
| `fix <bug>` | `bug-fix` | reproduce, failing test, root cause, minimal fix, report |
| — | `large-refactoring` | a refactor in several steps with a safety checklist |
| — | `ts-performance` | extension-host hot paths: activation, no `*Sync`, bursts of settings changes, the keybindings list, panel messaging |

`ts-performance` is loaded only for the hot paths listed in its description; readability wins elsewhere.

The only git hook is husky's `commit-msg` (`.husky/commit-msg`), which strips AI-attribution trailers. Verify PR titles by hand.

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
