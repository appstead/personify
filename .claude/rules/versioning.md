---
paths:
  - "package.json"
  - "CHANGELOG.md"
  - "release.config.cjs"
  - "scripts/release.mjs"
---

# Versioning

The version comes from the commit types, not from a person: `git.md` → Releases. `version` in `package.json`, `package-lock.json` and `CHANGELOG.md` are written by the release script only.

What the user of the extension notices decides the type:

| Bump | Commit | Here it means |
|---|---|---|
| patch | `fix` | a bug fixed, a wrong scope or color id corrected |
| minor | `feat` | a new page, command, setting, language or catalog entry; a new optional field in the profile file |
| major | `feat!` / `BREAKING CHANGE:` | a command id or a `personify.*` setting removed or renamed; a profile or saved data of an older version that no longer loads; a higher `engines.vscode` |
| none | `refactor`, `test`, `docs`, `chore` | nothing the user notices |

- Before 1.0 the same rules apply; `1.0.0` is for the first version whose profile format is promised to stay.
- A new field in the profile file or in `globalState` is optional when read, so older files keep loading.
- Raising `engines.vscode` goes together with `@types/vscode`.
