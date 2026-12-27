// Which shortcuts get in each other's way, and which of them runs. The panel page loads this module too.
import { normalizeKey } from './keys.js';

export interface Shortcut {
  readonly key: string;
  readonly command: string;
  /** Empty: always. */
  readonly when: string;
}

export interface Conflict<T> {
  readonly other: T;
  /** `depends`: which one runs changes with the context. */
  readonly outcome: 'wins' | 'loses' | 'depends';
  /** Whether one of the two is the first key of the other's chord, rather than both having the same keys. */
  readonly chord: boolean;
}

/** The conditions that must all hold; one opaque condition when the expression has more than `&&`. */
const conditions = (when: string): string[] => {
  const text = when.trim();
  if (!text) return [];
  return /[|()]/.test(text) ? [text] : text.split('&&').map((part) => part.trim());
};
/** Whether `when` holds everywhere `narrower` does, as far as the text shows. */
function covers(when: string, narrower: string): boolean {
  const all = conditions(narrower);
  return conditions(when).every((c) => all.includes(c));
}

interface Entry<T> {
  readonly item: T;
  readonly key: string;
}

const entryOf = <T extends Shortcut>(item: T): Entry<T> => ({ item, key: normalizeKey(item.key) });

/** VS Code looks from the last shortcut to the first and stops at the one whose context holds, also for the first key of a chord. */
function between<T extends Shortcut>(self: Entry<T>, other: Entry<T>, selfIsLater: boolean): Conflict<T> | null {
  if (self.item.command === other.item.command) return null;
  const chord = self.key !== other.key;
  if (chord && !self.key.startsWith(`${other.key} `) && !other.key.startsWith(`${self.key} `)) return null;
  const [later, earlier] = selfIsLater ? [self, other] : [other, self];
  if (covers(later.item.when, earlier.item.when)) return { other: other.item, outcome: selfIsLater ? 'wins' : 'loses', chord };
  // Contexts that only differ are usually apart, such as the editor and the terminal.
  return covers(earlier.item.when, later.item.when) ? { other: other.item, outcome: 'depends', chord } : null;
}

/** The conflicts of each shortcut. `shortcuts` go from the lowest priority to the highest: the defaults, then keybindings.json. */
export function findConflicts<T extends Shortcut>(shortcuts: readonly T[]): Map<T, Conflict<T>[]> {
  const byFirstKey = new Map<string, Entry<T>[]>();
  for (const item of shortcuts) {
    const entry = entryOf(item);
    const first = entry.key.split(' ')[0] ?? '';
    const group = byFirstKey.get(first);
    if (group) group.push(entry);
    else byFirstKey.set(first, [entry]);
  }
  const found = new Map<T, Conflict<T>[]>();
  for (const group of byFirstKey.values()) {
    group.forEach((self, i) => found.set(self.item, group.flatMap((other, j) => (i === j ? [] : (between(self, other, i > j) ?? [])))));
  }
  return found;
}

/** The conflicts `candidate` would have between the shortcuts below it in priority and those above. */
export function conflictsOf<T extends Shortcut>(candidate: T, { below, above }: { below: readonly T[]; above: readonly T[] }): Conflict<T>[] {
  const self = entryOf(candidate);
  if (!self.key) return [];
  return [...below.flatMap((o) => between(self, entryOf(o), true) ?? []), ...above.flatMap((o) => between(self, entryOf(o), false) ?? [])];
}
