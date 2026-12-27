// Every change Personify makes runs through here: one at a time, and remembered so it can be undone.
import { UndoStack, mergeChanges } from './undo';
import type { FileChange, SettingChange, UndoStep } from './undo';

/** Settings that note what they write. */
export interface JournaledSettings {
  /** What was written since the last call. */
  takeChanges(): readonly SettingChange[];
  /** Throws when a value is no longer the one `changes` wrote. */
  checkUnchanged(changes: readonly SettingChange[]): void;
  /** Puts back what `changes` replaced; throws, writing nothing, when a value is no longer the one they wrote. */
  revert(changes: readonly SettingChange[]): Promise<void>;
}

/** A file that notes how it was rewritten. */
export interface JournaledFile {
  takeChange(): FileChange | null;
  /** Throws, writing nothing, when the file is no longer as `change` left it. */
  revert(change: FileChange): Promise<void>;
}

interface EditsArgs {
  settings: JournaledSettings;
  keybindings: JournaledFile;
  /** Epoch milliseconds. */
  now: () => number;
}

export interface EditInfo {
  readonly label: string;
  /** See `UndoStep.group`. */
  readonly group?: string;
}

export class Edits {
  private queue: Promise<unknown> = Promise.resolve();
  private readonly stack = new UndoStack();
  private lastId = 0;
  private readonly listeners = new Set<() => void>();

  constructor(private readonly args: EditsArgs) {}

  /** What Undo would undo; null when there is nothing. */
  get next(): UndoStep | null {
    return this.stack.top;
  }

  /** Calls `listener` whenever `next` may have changed; returns how to stop. */
  onChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Runs `task` after every earlier edit. What it wrote becomes one step, also when it failed half-way. */
  run({ label, group }: EditInfo, task: () => Promise<void>): Promise<void> {
    return this.enqueue(async () => {
      try {
        await task();
      } finally {
        this.remember(label, group ?? null);
      }
    });
  }

  /** Undoes the last step, or nothing when `id` names another one. Returns what was undone. */
  undo(id: number | null = null): Promise<UndoStep | null> {
    return this.enqueue(async () => {
      const step = this.stack.top;
      if (!step || (id !== null && step.id !== id)) return null;
      // Dropped first: a step that cannot be undone must not block the ones under it.
      this.stack.pop();
      try {
        // Either half may refuse: the settings are checked before the file is written, and the file goes first.
        this.args.settings.checkUnchanged(step.settings);
        if (step.file) await this.args.keybindings.revert(step.file);
        if (step.settings.length) await this.args.settings.revert(step.settings);
      } finally {
        // Undoing is not a step of its own.
        this.args.settings.takeChanges();
        this.args.keybindings.takeChange();
        this.changed();
      }
      return step;
    });
  }

  private remember(label: string, group: string | null): void {
    const settings = mergeChanges(this.args.settings.takeChanges());
    const file = this.args.keybindings.takeChange();
    if (!settings.length && !file) return;
    this.stack.push({ id: ++this.lastId, label, group, at: this.args.now(), settings, file });
    this.changed();
  }

  private changed(): void {
    for (const listener of this.listeners) listener();
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(task);
    this.queue = run.catch(() => undefined);
    return run;
  }
}
