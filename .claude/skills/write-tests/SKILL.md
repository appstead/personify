---
name: write-tests
description: >-
  Write the tests the current branch is missing: find what the branch changed, decide which changes have
  behaviour worth pinning, agree a plan with the user, then write the tests following the project's
  conventions and run them with the gates. Use when the user says `wt`, or asks to "write the missing
  tests" or "cover the branch with tests".
---

# `wt` — write the missing tests

Invoking this skill **is** the explicit request for tests that the testing policy asks for
(`ai-rules.md` → Testing policy). It covers only what the branch changed — never backfill tests for
untouched code.

## 1. Find what changed

- Base: `--base <ref>` if given, otherwise the merge base with the default branch from
  `CLAUDE.md` → Workflow settings: `git merge-base HEAD <remote>/<default>`.
- Changed files: `git diff --name-status <base>...HEAD`, plus uncommitted changes.

The candidate list is not a verdict. For each changed source file read `git diff <base>...HEAD -- <file>`
and skip it when there is no behaviour to pin: rename or move, pure wiring, type-only edits, configuration,
generated code, formatting. When a test exists but did not change, check whether it still describes the
new behaviour — often it does, and nothing is needed.

## 2. Learn the conventions

- `node:test` with `node:assert/strict`, run on the build. `test/<module>.test.ts` covers `src/core/<module>.ts`;
  the neighbouring tests, their fakes (`FakeConfig`, a map of files) and style are the template.
- Nothing here imports `vscode`. Logic that sits in `src/panel.ts` or `media/` moves to `src/core/` first, as
  its own `refactor` commit.
- The rules in `.claude/rules/testing.md` are binding.

## 3. Plan, then wait

Show the user, before writing anything:

| Source | Test file (new / extend) | Behaviours the tests will pin |
|--------|--------------------------|-------------------------------|

plus the skipped files with a one-line reason each. Write after the user agrees.

## 4. Write

- Test through the public contract; fake the interfaces the repository owns (`Config`, `FileSystem`,
  `ThemeFiles`). Never mock the unit under test.
- Each test's name states the rule it protects; deterministic, isolated, no real files.
- What needs a real window is reported as checked by hand, or not checked.

## 5. Run

- The new or changed test files first, alone; then the gates.
- A new test that fails because the code under test is wrong is a finding: report it — do not bend the
  test to match the bug, and fix the code only if that is in scope.
- If something could not be run, say exactly what — never report it green.

## 6. Hand back

Tests added or changed per file, items skipped and why, what ran and the result, and any bugs found. Do
not commit or push unless asked.
