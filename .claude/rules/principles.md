# Engineering Principles

Design principles for this TypeScript/Node.js VS Code extension. Load this file when designing modules, reviewing abstractions, or when the task involves structural decisions.

---

## SOLID

### S — Single Responsibility
Every module, class, or function is responsible for one thing. If you struggle to name a type in one word — it does too much.

Here: `extension.ts` only wires `activate()` — commands, the status bar button, disposables. Logic that does not need the `vscode` API (what is written to settings, `keybindings.json`, profiles, snapshots, theme colors) lives in `src/core/`, which does not import `vscode`, so it runs under `node --test` against the build. The panel script renders and posts messages; it does not write settings or read files.

### O — Open/Closed
Code is open for extension via interfaces and composition, closed for modification. Add new types — do not break existing ones.

In TS: extend via `interface` merging or union variants, not by patching an existing class. A new message is a new union variant plus one `case`; a new color, setting or token is one more entry in `src/catalog/`.

### L — Liskov Substitution
Any implementation of an interface must be substitutable for any other. Implement an interface fully or do not implement it at all. A partial implementation is a hidden bug. A test fake must honour the same contract as the real implementation.

### I — Interface Segregation
Small, precise interfaces beat large ones. An interface with a single method is normal and desirable. Prefer many narrow contracts over one wide one.

```typescript
// bad — caller must depend on methods it doesn't use
interface VscodeApi {
  readSetting(key: string, scope: Scope): unknown;
  writeSetting(key: string, value: unknown, scope: Scope): Promise<void>;
  readFile(file: string): Promise<string>;
  rename(from: string, to: string): Promise<void>;
}

// good — split by consumer, as in src/core/
interface Config { read(key: string, scope: Scope): unknown; write(key: string, value: unknown, scope: Scope): Promise<void>; } // Customizations
interface FileSystem { readFile(file: string): Promise<string>; rename(from: string, to: string): Promise<void>; } // KeybindingsFile
interface ThemeFiles { read(file: string): Promise<string>; } // loadTheme
```

### D — Dependency Inversion
Depend on abstractions (interfaces/types), not concrete implementations. Inject dependencies via constructor parameters or function arguments.

The candidates in this repo are the edges: VS Code settings (`Config`), the file system (`FileSystem`, `ThemeFiles`), the clock, the `vscode` API. Core logic receives them as small interfaces or arguments, so tests pass a map instead of real settings and files.

```typescript
// bad — hardcoded dependency
class KeybindingsFile {
  read() { return fs.promises.readFile(this.file, 'utf8'); }
}

// good — injected abstraction; only src/keybindings.ts knows Node's fs
class KeybindingsFile {
  constructor(private readonly fs: FileSystem, private readonly location: () => string) {}
}
```

---

## KISS — Keep It Simple

- The simplest solution that solves the task is the correct solution.
- Do not anticipate future requirements. Write code for today's task.
- If a colleague won't understand the code in 30 seconds — simplify.
- Complexity in the name of "flexibility" without a concrete need is the enemy.
- Flat beats nested: early returns over deep `if` pyramids.
- Function with 3+ positional arguments → replace with an options object. Easier to read at the call site, impossible to mix up order, easy to add fields without breaking the signature:

```typescript
// bad
function buildRows(defaults: readonly Binding[], user: readonly unknown[], title: (id: string) => string) {}

// good
interface RowsArgs {
  defaults: readonly Binding[];
  user: readonly unknown[];
  title: (id: string) => string;
}
function buildRows({ defaults, user, title }: RowsArgs) {}
```

---

## DRY — Don't Repeat Yourself

- Every piece of logic exists in one place. Duplication is a source of bugs.
- But: do not abstract prematurely. Three similar lines do not always require a function — wait for the fourth.
- DRY applies to *knowledge and logic*, not syntax. Similar-looking code may express different things.

---

## YAGNI — You Aren't Gonna Need It

- Do not write code that "might be needed". Write what is needed now.
- No stubs, flags, or parameters "for the future" without a concrete use-case.
- Delete dead code immediately. It does not "might be needed" — it rots.

In `vscode` API terms: do not wrap `vscode.window` / `vscode.workspace` in an adapter "for flexibility". Introduce an interface only at a seam you actually test or swap today.

---

## OOP in TypeScript

### Encapsulation
- Private class fields via `#field` syntax (runtime-private).
- `private` modifier in TS for compile-time enforcement.
- In modules: export only what the consumer needs; keep the rest module-local.

```typescript
export function createSnapshotIndex() {
  const byId = new Map<SnapshotId, SnapshotRecord>(); // not exposed

  function add(snapshot: SnapshotRecord): void { /* ... */ }

  return { add, get: (id: SnapshotId) => byId.get(id) }; // narrow public surface
}
```

### Disposables
Anything that registers a listener, watcher or timer is pushed to `context.subscriptions` or returned as a `vscode.Disposable`. What lives as long as the panel is disposed with it (`PersonifyPanel.dispose`), and `activate` owns the panel (`PersonifyPanel.owner`). A resource with no owner leaks across window reloads.

### Illegal states
Make them impossible to write down: a union of the real cases (`DefaultRow | UserRow`, `ThemeProblem`) instead of flags that can contradict each other, matched exhaustively so a new case breaks the build.

### Inheritance
Composition is usually the better choice over deep class hierarchies. Inheritance 2+ levels deep is a signal to reconsider the design.

### Polymorphism
Use TypeScript `interface`/`type` for formal contracts. Duck typing is fine for internal helpers; for module boundaries (core ↔ extension, extension ↔ webview), explicit interfaces prevent silent breakage.

### Abstract classes
TypeScript supports `abstract class` natively. Use it when you need shared implementation + enforced override. For pure contracts with no shared implementation, prefer `interface`.
