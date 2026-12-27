---
paths:
  - "**/*.{ts,mjs,js}"
  - "package.json"
  - ".github/workflows/*"
---

# Security

The extension runs with the user's rights and writes files that can run commands: a shortcut runs any command, and some settings hold paths to programs. When a requirement and a control conflict, ask; never weaken the control.

## What is untrusted

An imported profile, `keybindings.json`, `settings.json` (a workspace's comes with a cloned repository), theme files and `package.json` of other extensions, what `globalState` holds, and every message from the panel. Each is `unknown` and is narrowed once, at the edge (`typescript.md` → Boundaries).

## What may be written

- Only keys of the catalog, by allowlist (`COLOR_KEYS`, `SETTING_KEYS`, `SEMANTIC_SELECTORS`, rules named `personify:…`). A key from a profile or a message is never passed on to `config.write` unchecked: `git.path` in a profile must not end up in the settings.
- A new key that is not a color or a setting of the catalog needs its own narrow method, not a wider allowlist.
- Shortcuts from a file are added only after the user has seen them and chosen them.
- A path that comes from a file is resolved and checked to stay in the folder it belongs to.

## The panel

- Text from the user, an extension or a file reaches HTML only through `esc()`. Colors from settings are set through `style.setProperty` / `style.background`, never written into an HTML string.
- The CSP stays strict: `default-src 'none'`, scripts by nonce, styles and images from the extension only. No inline styles or handlers, no `unsafe-*`, nothing from the network.
- `localResourceRoots` lists only the folders the panel loads from.
- Nonces and ids come from `crypto`, not `Math.random`.

## Everything else

- No network calls and no telemetry. Adding either is a decision for the user.
- No `child_process`, no `eval`, no regular expression built from user text without escaping.
- Nothing from the user's settings is logged.
- A new runtime dependency needs a reason: it ships in the `.vsix`. Versions are pinned by `package-lock.json`.
- CI: pinned action versions, minimal token permissions.
