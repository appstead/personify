---
name: ts-performance
description: Use when writing or reviewing performance-sensitive TypeScript/Node.js code in this VS Code extension — activation, what runs on every settings change (the state and theme colors sent to the panel), loading and saving keybindings, reading theme files, the keybindings.json watcher, panel messaging and rendering. For always-on type-safety rules (any/unknown, strict tsconfig, never-exhaustiveness), see `.claude/rules/typescript.md` — not repeated here.
---

# TypeScript Performance — VS Code Extension Hot-Paths

An extension runs inside the **extension host**, a Node process shared with every other extension in the window. A slow or blocking extension freezes the whole window, not one request. The bottlenecks here are:

- **Activation** — `onStartupFinished`, for the status bar button; everything in `activate()` runs in every window (`extension.ts`)
- **A settings change** — with the panel open, each one may rebuild the state and the theme's syntax colors (`pushState`, `pushThemeSyntax` in `src/panel.ts`). Dragging a color makes many in a row
- **Keybindings** — every command, every default shortcut and the `package.json` of every extension make thousands of rows in one message (`KeybindingStore.state` in `src/keybindings.ts`)
- **The panel** — a keystroke in the search redraws the rows (`renderKbRows` in `media/main.ts`)

Apply the patterns below only in these contexts. For ordinary command handlers and form code, readability trumps micro-optimisation. Measure before optimising.

---

## Keep Activation Cheap

`activate()` creates the store, registers the commands and the button, then returns. No file reads, no walk over `vscode.extensions.all`, no list of commands: those start when the panel opens.

---

## Never Block the Extension Host

No `*Sync` I/O anywhere in the extension: every path is a command, a message or a watcher.

```typescript
// bad — blocks every extension in the window
const text = fs.readFileSync(keybindingsPath, 'utf8');

// good — through the injected FileSystem, one write after another
const { text, list } = await this.disk.read();
```

---

## Coalesce Bursts

- Settings events go through `schedule(name, fn)` in `src/panel.ts`: a trailing debounce of 150 ms for each kind of update. A new listener uses it too.
- The page debounces what it sends while a color is dragged or a field is typed in, and keeps the key pending so that a late `state` does not overwrite the edit (`queueSend` in `media/main.ts`).
- One edit of several colors or settings is one message and one write of the setting, not one for each key.

---

## Skip What Did Not Change

- `pushThemeSyntax` compares what it is about to send with what it sent last.
- The watcher also sees Personify's own writes: `showsCurrentFile` keeps them from loading the whole list again.
- `KeybindingsFile.update` writes nothing when the text is the same.

---

## Cache Until Extensions Change

Default shortcuts, command titles (`KeybindingStore`) and theme files (`ThemeReader`) are read once and dropped on `vscode.extensions.onDidChange`. Something new that is read from `vscode.extensions.all` or from an extension's folder gets the same treatment. The refresh button in the panel (`kbRefresh`) loads shortcuts and commands again.

---

## The Watcher

`keybindings.json` is polled with `fs.watchFile` once a second, because the file may not exist yet. It runs only while the panel is open, and `dispose` stops it. Do not add another poll, and do not start one in `activate()`.

---

## Panel Messaging and Rendering

- `state` is sent whole on every change: it holds the colors, settings and rules of one target, which is small. `keybindings` is the big one: send it only when the file, the extensions or the path changed.
- `retainContextWhenHidden` keeps the page alive in a hidden tab, so it gets every message as well. Do not add timers or polling to the page.
- The structure of a page is rendered once; a new state only syncs values in place, so typing and dragging never lose focus. Do not redraw a page on `state`.
- Hotkeys draws a slice of the rows and a *Show more* button. Do not draw the whole list.
- Messages are a discriminated union (see `typescript.md`), so a new message cannot be forgotten in the handler.

---

## Loops and Lookups

The rows of `buildRows` are the only bulk data here, a few thousand of them. Look entries up in a `Map` or a `Set`, not with `find` inside the loop. Elsewhere `.map()` / `.filter()` read better and cost nothing.

---

## Not Relevant Here

These patterns do not pay off at this scale; do not add them:

- Streaming file reads — `keybindings.json`, profiles and themes are small and parsed whole
- Hidden-class tuning, typed arrays, pre-allocated arrays
- Compiled validation schemas — a hand-written guard at the boundary is enough
