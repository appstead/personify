# Refactoring

`ai-rules.md` says how much to change; this says how to refactor safely. A refactor too big for one commit follows the `large-refactoring` skill.

**Never mix a refactor and a feature in one commit.** Mixing hides bugs, and here the commit type also decides the release (`git.md`): a `refactor` publishes nothing.

- A feature that needs debt cleared first: the refactoring commit, then the feature.
- Refactor for a concrete reason (the task needs it, or it blocks the next change), never "while at it".
- Behaviour is pinned first: the tests in `test/`, or new ones when the code is risky and has none.
- Run the gates after each step. A red step is fixed before the next one starts.

## What is not refactoring

- A behaviour change, even a fix: that is a `fix`, in its own commit.
- New functionality presented as cleanup.
- A rename that does not make the code easier to read.
- Reformatting a file you are not otherwise changing.
