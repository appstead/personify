---
paths:
  - "test/**"
---

# Tests

`node --test` on the build, through `npm test`. One file: `npm run build && node --test dist/test/<name>.test.js`. A test file sits in `test/` and carries the name of the module it covers.

## What is tested

- `src/core/`, `src/protocol.ts` and `src/catalog/`: everything that needs no `vscode`. Logic worth a test that sits in `src/panel.ts` or `media/` moves to `src/core/` first.
- What needs a real window (the panel, writing settings, the theme switch) is checked by hand in a development window with its own `--user-data-dir`, and the report says so.

## Quality bar

- The name states the rule it protects: "a wrong index never edits another entry", not "returns null".
- Through the public contract of the module, not its private helpers.
- Precise outcomes: the value, the text of the file, what was written, not just "no exception".
- Assert that something threw, or its kind; not the full wording of the message.

## Cases worth a test here

Values of the wrong type from a file; a value saved by an older version; a key outside the catalog; what the user wrote by hand staying untouched; both levels of settings and the `[Theme]` block; an index that moved; an empty list or file; keys with the modifiers in another order; a chord.

## Determinism and doubles

- Time and ids are arguments. No sleeps, no real file system, no network, no order between tests.
- Fake the interfaces the repository owns (`Config`, `FileSystem`, `ThemeFiles`) with a small class or a map that keeps the real contract: `undefined` removes a setting, a missing file throws `ENOENT`.

## Failing tests

Never delete, skip or loosen one to get green. A red test that shows a real bug is a finding: report it, and fix the code when it is in scope.
