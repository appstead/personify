// The steps Undo goes back through: what was written, where, and what was there before.
import type { Scope } from './types';

/** One setting written at one level. undefined: not set there. */
export interface SettingChange {
  readonly scope: Scope;
  readonly key: string;
  readonly before: unknown;
  readonly after: unknown;
}

/** A file rewritten as a whole. */
export interface FileChange {
  readonly file: string;
  readonly before: string;
  readonly after: string;
}

export interface UndoStep {
  readonly id: number;
  /** What was done, in words the panel shows, e.g. "Editor › Background". */
  readonly label: string;
  /** Quick edits of one group (dragging one color) become one step; null never joins. */
  readonly group: string | null;
  /** Epoch milliseconds of the last edit in the step. */
  readonly at: number;
  readonly settings: readonly SettingChange[];
  readonly file: FileChange | null;
}

const MAX_STEPS = 50;
/** Edits of one group closer than this are one step, in milliseconds. */
const JOIN_WITHIN = 1000;

export const sameValue = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** Changes in the order they were made, one per setting: its first `before` and its last `after`. */
export function mergeChanges(changes: readonly SettingChange[]): SettingChange[] {
  const byKey = new Map<string, SettingChange>();
  for (const c of changes) {
    const id = `${c.scope} ${c.key}`;
    const first = byKey.get(id);
    byKey.set(id, first ? { ...first, after: c.after } : c);
  }
  return [...byKey.values()].filter((c) => !sameValue(c.before, c.after));
}

/** Whether `next` starts exactly where `last` ended, so that nothing written by hand in between is lost. */
function continues(last: UndoStep, next: UndoStep): boolean {
  if (last.group === null || last.group !== next.group || next.at - last.at > JOIN_WITHIN || last.file || next.file) return false;
  return next.settings.every((n) => {
    const prev = last.settings.find((l) => l.scope === n.scope && l.key === n.key);
    return prev !== undefined && sameValue(prev.after, n.before);
  });
}

export class UndoStack {
  private steps: UndoStep[] = [];

  get top(): UndoStep | null {
    return this.steps[this.steps.length - 1] ?? null;
  }

  push(step: UndoStep): void {
    const last = this.top;
    if (!last || !continues(last, step)) {
      this.steps = [...this.steps, step].slice(-MAX_STEPS);
      return;
    }
    const settings = mergeChanges([...last.settings, ...step.settings]);
    this.steps.pop();
    if (settings.length) this.steps.push({ ...step, settings });
  }

  pop(): UndoStep | null {
    return this.steps.pop() ?? null;
  }
}
