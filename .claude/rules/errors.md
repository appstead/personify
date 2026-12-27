---
paths:
  - "**/*.{ts,mjs}"
---

# Error handling

## Never lose an error

- No empty `catch` without a comment that says why the failure does not matter, and no promise without a handler. `void promise` is for calls that report their own errors.
- Handle an error where something useful can be done; otherwise let it travel up. An added message says what was attempted: `throw new Error('…', { cause: e })`.
- No exceptions for normal control flow: an expected "no" is a value (`null`, a `ThemeProblem`).

## Expected and unexpected

| Kind | Examples | What happens |
|---|---|---|
| Expected, part of the contract | a theme file that is a `.tmTheme`, `keybindings.json` with syntax errors, a file that is not a profile, a value from an older version | a typed value or a message the panel shows; the rest of the panel keeps working |
| Unexpected | a write VS Code refuses, a bug | reaches `PersonifyPanel.onMessage`, which shows a toast and sends the real state again, so the panel does not show a change that was not made |

- `ENOENT` for `keybindings.json` means "no shortcuts yet". Any other read error stops the write: a file that could not be read is never overwritten.
- Messages for the user say what happened and what they can do, without a stack trace.

## Several writes in a row

- Settings and `keybindings.json` are changed through their queues (`Customizations`, `KeybindingsFile`), so a failed write does not block the next one and two quick edits do not lose one.
- What changes many values takes a snapshot first, so a failure half-way can be undone.
- `keybindings.json` is written to a temporary file and renamed.

## Resources

Listeners, watchers and timers are disposed with their owner (`principles.md` → Disposables). A result that arrives after the panel was closed is dropped.
