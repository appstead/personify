---
name: code-audit
description: >-
  Read-only audit of this extension or a part of it (directory, module) for security holes,
  correctness risks, architecture violations, performance bottlenecks and technical debt, written as a
  Markdown report of tracker-ready cards grouped Critical / High / Medium / Low. Use when the user says
  `ca [path]`, or asks for a code audit, tech-debt review, architecture review or performance review.
---

# `ca [path]` — code audit

**Read-only.** Do not change code, configuration, dependencies or lockfiles. Read-only tools are fine:
linters, the type checker, the test suite, a dependency audit in report mode. Ask before anything that
writes, installs, or reaches a service other than the package registry.

## 1. Scope and contracts

- Argument: one or more paths. None → the whole repository.
- Report: `<reports dir>/<scope>-audit-<YYYY-MM-DD>.md` — reports dir from `CLAUDE.md` → Workflow settings
  (default `docs/audits/`), `<scope>` a short slug of the path (`core`, `panel`, `media`), date in UTC.
- Card id prefix: a 2–4 letter upper-case tag of the scope (`CORE`, `HOST`, `UI`).
- **Read the contracts first** — they are what the audit checks against: `CLAUDE.md` (architecture
  invariants, workflow settings), every rule in `.claude/rules/` that applies to the scope, and the
  scope's own README or docs.
- Map the scope before judging it: entry points, what it reads and writes, hot paths.

## 2. What to check

| Area | Look for |
|------|----------|
| Security | a key written to settings outside the catalog, text in HTML without `esc()`, a weaker CSP or wider `localResourceRoots`, shortcuts added without the user seeing them, a path from a file that leaves its folder, vulnerable dependencies |
| User data | what the user wrote by hand removed or reordered, a file overwritten after a failed read, two quick edits losing one, a change that cannot be undone, values of older versions that no longer load |
| Correctness | the wrong level (user / workspace) or `[Theme]` block, an index that moved, chords and modifier order, platform differences, a stale state echo overwriting a local edit |
| Architecture | every invariant in `CLAUDE.md`; `vscode` imported in `src/core/`; logic in `extension.ts` or `media/` that belongs in `src/core/`; a boundary narrowed twice or not at all |
| Performance | the hot paths of the `ts-performance` skill: activation, bursts of settings changes, the keybindings list, message size |
| Reliability | listeners, watchers and timers without an owner, a result posted after the panel closed, an error the user never sees |
| Catalog | color ids, settings and TextMate scopes that the current VS Code does not have, duplicate keys or ids, sample tokens without an item |
| Maintainability | SOLID / KISS / DRY / YAGNI breaches (`principles.md`), dead code, `any` and unchecked casts |
| Tests | logic in `src/core/` without a test, assertion-free tests, tests tied to private details |

Skip what the formatter or linter already enforces automatically — it is noise in an audit.

## 3. Evidence bar

- Every finding cites `path:line` that you have actually read. No findings from file names or guesses.
- State the failure concretely: input or situation → wrong outcome or cost.
- Prefer tool evidence where it exists (linter, type checker, `npm audit`, profiler) and
  name the command.
- Unsure → mark **Confidence: low** with what would confirm it, or leave it out.

## 4. Report format

Markdown only, written so each card can be pasted into the tracker by hand. Nothing is created in a
tracker unless the user asks.

The report opens with:

1. **Summary table** — id, title, priority, type, estimate — so it reads as a backlog at a glance.
2. **Scope and method** — what was read, which tools ran (and which could not), what was not covered.

Then priority sections in this order, each omitted when empty:

| Priority | Meaning |
|----------|---------|
| **Critical** | Security hole, or the user's settings or shortcuts lost or corrupted — fix before the next release |
| **High** | Breaks an architecture invariant, or a real bottleneck on a hot path |
| **Medium** | Tech debt or a performance issue with bounded impact; design-principle breaches |
| **Low** | Cleanup, consistency, naming, minor typing gaps |

**One card = one tracker task = one root cause.** The same pattern repeated across files, or several
symptoms of one flaw, is one card listing every location, at the priority of its worst instance.
Unrelated findings in the same file stay separate cards.

```markdown
#### [CORE-C1] <Imperative summary that fits a tracker title>

- **Type:** Bug | Security | Performance | Tech debt
- **Priority:** Critical | High | Medium | Low
- **Labels:** `audit`, `<scope>`, `<area>`
- **Estimate:** S | M | L
- **Confidence:** high | low (only when low)
- **Depends on:** `CORE-H2` (only when it does)

**Problem** — what is wrong and why it matters: impact, who or what breaks.

**Locations**
- `path/to/file.ext:42` — what happens here
- `path/to/other.ext:17` — the same pattern

**Suggested fix** — the concrete change, in steps if more than one.

**Acceptance criteria**
- [ ] verifiable outcome
- [ ] the gate, test or measurement that proves it
```

Card ids: prefix + priority letter (`C` / `H` / `M` / `L`) + sequence number, stable within the report.

## 5. Hand back

In the chat: the report path, the count per priority, the three cards that matter most, and anything that
could not be checked.
