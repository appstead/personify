---
paths:
  - "**/*.{ts,mjs,cjs,js}"
  - "**/*.css"
  - ".husky/*"
---

# Code comments

A comment explains **why**: a constraint of VS Code, an order that matters, a race, a security reason, a unit. It never restates the code.

## Format

- At most 3 lines of text, each under ~120 characters. If it does not fit, cut it, or put the explanation in `CLAUDE.md`.
- `//` above the line for a reason inside a function; `/** … */` for what an exported or non-obvious function, field or type means.
- A file may open with one or two `//` lines that say what it is responsible for.

## What to write

- What VS Code does that the code relies on: "VS Code nests only color customizations under `[Theme]`".
- Units and ranges (`/** Epoch milliseconds. */`), and what `null` or `''` means in a field.
- Why an order matters, what races, what breaks if the line is removed.

## What not to write

- What the code or the name already says.
- History: "previously", "after the refactor", plan steps, ROADMAP item numbers. That belongs in the commit message.
- Commented-out code.
- New section banners. The `// ---------- name ----------` lines already in the long files stay; a new section big enough to need one belongs in its own module.

## Never touch

Tool directives (`eslint-disable`, `@ts-…`), license headers, and anything under `dist/`, which is generated.
