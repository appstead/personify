// The shortcuts of an imported profile, each with what adding it would do, for the user to choose from.
import { conflictsOf } from './conflicts';
import { isRecord, str } from './json';
import { sameEntryId } from './keybindings';
import { translateKey } from './keys';
import type { JsonObject } from './json';
import type { KeySystem } from './keys';
import type { ImportShortcut, KeybindingRow } from './types';

interface ImportArgs {
  /** The file's entries, each with a key and a command. */
  entries: readonly JsonObject[];
  /** The system to rewrite the keys for; null keeps them as they are. */
  convertTo: KeySystem | null;
  /** The entries of keybindings.json. */
  user: readonly unknown[];
  /** Every shortcut there is, from the lowest priority to the highest. */
  rows: readonly KeybindingRow[];
  title: (command: string) => string;
}

/** The entry as it would be written. */
export function importedEntry(entry: JsonObject, convertTo: KeySystem | null): JsonObject {
  return convertTo ? { ...entry, key: translateKey(str(entry.key) ?? '', convertTo).key } : entry;
}

export function importShortcuts({ entries, convertTo, user, rows, title }: ImportArgs): ImportShortcut[] {
  const present = new Set(user.flatMap((u) => (isRecord(u) ? [sameEntryId(u)] : [])));
  const active = rows.filter((r) => r.removalIndex === null);
  const next = entries.map((e) => importedEntry(e, convertTo));
  // Two shortcuts of the file that differ only by Cmd and Ctrl become the same keys.
  const originals = new Map<string, Set<string>>();
  next.forEach((e, i) => {
    const key = str(e.key) ?? '';
    originals.set(key, (originals.get(key) ?? new Set()).add(str(entries[i]?.key)?.toLowerCase().trim() ?? ''));
  });

  return next.map((e, index): ImportShortcut => {
    const key = str(e.key) ?? '';
    const id = str(e.command) ?? '';
    const off = id.startsWith('-');
    const command = off ? id.slice(1) : id;
    const when = str(e.when) ?? '';
    const base = { index, key, command, title: title(command), when, off, args: e.args === undefined ? null : JSON.stringify(e.args) };
    if (present.has(sameEntryId(e))) return { ...base, status: 'present', by: null, suggested: false };
    const guess = convertTo !== null && translateKey(str(entries[index]?.key) ?? '', convertTo).unclear;
    if (guess || (originals.get(key)?.size ?? 0) > 1) return { ...base, status: 'unclear', by: null, suggested: false };
    const found = off ? [] : conflictsOf<{ key: string; command: string; when: string; title: string; source: KeybindingRow['source'] }>({ key, command, when, title: '', source: 'user' }, { below: active, above: [] });
    // Winning over a default is what a user's shortcut is for; taking over one of their own is not.
    const mine = found.find((c) => c.other.source === 'user');
    const other = mine ?? found[0];
    return other ? { ...base, status: 'taken', by: other.other.title, suggested: !mine } : { ...base, status: 'new', by: null, suggested: true };
  });
}
